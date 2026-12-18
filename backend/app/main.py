from __future__ import annotations

import asyncio
from contextlib import asynccontextmanager
from typing import Any, Dict, List, Set

from fastapi import FastAPI, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, PlainTextResponse
from fastapi.staticfiles import StaticFiles

from app.agents.base import AgentEventBus
from app.agents.orchestration_agent import ExecutionOrchestrationAgent
from app.config import ROOT_DIR, settings
from app.knowledge.rag_engine import rag_engine
from app.memory.episodic_memory import episodic_memory
from app.models import ApprovalDecisionRequest, FaultInjectionRequest
from app.nvidia.embeddings import embedding_client
from app.nvidia.nim_client import nim_client
from app.simulation.factory_sim import SCENARIO_CATALOG, factory_sim
from app.simulation.openusd_sync import openusd_sync

event_bus = AgentEventBus()
orchestrator = ExecutionOrchestrationAgent(
    bus=event_bus,
    simulator=factory_sim,
    usd_engine=openusd_sync,
)


class ConnectionManager:
    def __init__(self) -> None:
        self.active: Set[WebSocket] = set()

    async def connect(self, ws: WebSocket) -> None:
        await ws.accept()
        self.active.add(ws)

    def disconnect(self, ws: WebSocket) -> None:
        self.active.discard(ws)

    async def broadcast(self, message: Dict[str, Any]) -> None:
        stale: List[WebSocket] = []
        for ws in list(self.active):
            try:
                await ws.send_json(message)
            except Exception:
                stale.append(ws)
        for ws in stale:
            self.active.discard(ws)


ws_manager = ConnectionManager()
_sim_paused = False


def build_snapshot() -> Dict[str, Any]:
    machines = [m.model_dump() for m in factory_sim.get_all_telemetry()]
    healthy_count = sum(1 for m in machines if m["status"] == "HEALTHY")
    avg_health = (
        round(sum(m["health_score"] for m in machines) / len(machines), 1)
        if machines
        else 100.0
    )
    return {
        "type": "state_snapshot",
        "nvidia_status": {
            "nim_live": nim_client.is_live,
            "nemotron_model": settings.nvidia_nemotron_model,
            "embedding_live": embedding_client.is_live,
            "embedding_model": settings.nvidia_embedding_model,
            "mode": "NVIDIA NIM LIVE" if nim_client.is_live else "LOCAL DETERMINISTIC FALLBACK",
            "hitl_threshold": settings.hitl_risk_threshold,
        },
        "factory_kpis": {
            "oee_pct": round(min(99.2, max(42.0, avg_health * 0.94)), 1),
            "avg_health_score": avg_health,
            "healthy_assets": healthy_count,
            "total_assets": len(machines),
            "pending_approvals": len(orchestrator.get_pending_approvals()),
            "total_incidents": len(orchestrator.get_incidents(limit=100)),
            "usd_revision": openusd_sync.revision,
        },
        "sim_paused": _sim_paused,
        "machines": machines,
        "machine_histories": {
            m["machine_id"]: factory_sim.get_history(m["machine_id"])
            for m in machines
        },
        "incidents": [inc.model_dump() for inc in orchestrator.get_incidents(limit=25)],
        "pending_approvals": [
            p.model_dump() for p in orchestrator.get_pending_approvals()
        ],
        "agent_messages": [
            msg.model_dump() for msg in event_bus.recent_messages(limit=60)
        ],
        "memory": [mem.model_dump() for mem in episodic_memory.recent_global(limit=20)],
        "openusd_usda": openusd_sync.latest_usda,
        "scenarios": SCENARIO_CATALOG,
    }


async def broadcast_state() -> None:
    await ws_manager.broadcast(build_snapshot())


orchestrator.set_state_callback(broadcast_state)


async def simulation_loop() -> None:
    openusd_sync.sync(factory_sim.get_all_telemetry())
    while True:
        await asyncio.sleep(settings.simulation_tick_seconds)
        if not _sim_paused:
            telemetry = factory_sim.step()
            await orchestrator.process_tick(telemetry)
            await broadcast_state()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    openusd_sync.sync(factory_sim.get_all_telemetry())
    task = asyncio.create_task(simulation_loop())
    try:
        yield
    finally:
        task.cancel()
        try:
            await task
        except asyncio.CancelledError:
            pass


app = FastAPI(
    title="OmniForge AI — Smart Factory Agentic Orchestration System",
    description=(
        "Multi-agent orchestration prototype integrating NVIDIA NIM (Nemotron), "
        "NeMo Retriever Embeddings (RAG), NeMo Guardrails, Human-in-the-Loop governance, "
        "and real-time NVIDIA Omniverse OpenUSD Digital Twin synchronization."
    ),
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
async def health() -> Dict[str, Any]:
    return {
        "status": "ok",
        "nim_live": nim_client.is_live,
        "usd_revision": openusd_sync.revision,
        "agents": [
            orchestrator.monitoring_agent.name,
            orchestrator.predictive_agent.name,
            orchestrator.decision_agent.name,
            orchestrator.name,
        ],
    }


@app.get("/api/state")
async def get_state() -> Dict[str, Any]:
    if not openusd_sync.latest_usda:
        openusd_sync.sync(factory_sim.get_all_telemetry())
    return build_snapshot()


@app.post("/api/scenarios/inject")
async def inject_fault(req: FaultInjectionRequest) -> Dict[str, Any]:
    affected = factory_sim.inject_scenario(req.scenario, req.machine_id)
    incidents = await orchestrator.process_tick(affected)
    await broadcast_state()
    return {
        "injected_scenario": req.scenario,
        "affected_machines": [m.machine_id for m in affected],
        "incidents_triggered": [i.model_dump() for i in incidents],
    }


@app.post("/api/approvals/{proposal_id}")
async def decide_approval(
    proposal_id: str, req: ApprovalDecisionRequest
) -> Dict[str, Any]:
    try:
        incident = await orchestrator.handle_human_decision(
            proposal_id=proposal_id,
            approved=req.approved,
            operator_note=req.operator_note,
        )
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    return {"incident": incident.model_dump()}


@app.post("/api/machines/{machine_id}/restore")
async def restore_machine(machine_id: str) -> Dict[str, Any]:
    try:
        tel = factory_sim.restore_machine(machine_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=f"Unknown machine {machine_id}") from exc
    openusd_sync.sync(factory_sim.get_all_telemetry())
    await broadcast_state()
    return {"machine": tel.model_dump()}


@app.post("/api/simulation/toggle")
async def toggle_simulation() -> Dict[str, Any]:
    global _sim_paused
    _sim_paused = not _sim_paused
    await broadcast_state()
    return {"sim_paused": _sim_paused}


@app.post("/api/simulation/reset")
async def reset_simulation() -> Dict[str, Any]:
    factory_sim.reset()
    orchestrator.clear_state()
    openusd_sync.sync(factory_sim.get_all_telemetry())
    await broadcast_state()
    return {"status": "reset", "usd_revision": openusd_sync.revision}


@app.get("/api/openusd/live", response_class=PlainTextResponse)
async def get_openusd_live() -> str:
    if not openusd_sync.latest_usda:
        openusd_sync.sync(factory_sim.get_all_telemetry())
    return openusd_sync.latest_usda


@app.get("/api/knowledge/search")
async def search_knowledge(q: str) -> Dict[str, Any]:
    citations, provider = await rag_engine.retrieve(q, top_k=3)
    return {
        "query": q,
        "provider": provider,
        "citations": [c.model_dump() for c in citations],
    }


@app.websocket("/ws/live")
async def websocket_endpoint(ws: WebSocket) -> None:
    await ws_manager.connect(ws)
    try:
        await ws.send_json(build_snapshot())
        while True:
            # Keep connection alive and handle optional client pings
            await ws.receive_text()
    except WebSocketDisconnect:
        ws_manager.disconnect(ws)
    except Exception:
        ws_manager.disconnect(ws)


# Serve built React + Three.js frontend when deployed as a single container (e.g., Render / Docker)
FRONTEND_DIST = ROOT_DIR / "frontend" / "dist"
if (FRONTEND_DIST / "index.html").exists():
    assets_dir = FRONTEND_DIST / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

    @app.get("/", include_in_schema=False)
    async def serve_spa_root():
        return FileResponse(str(FRONTEND_DIST / "index.html"))

