from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.agents.base import AgentEventBus
from app.agents.orchestration_agent import ExecutionOrchestrationAgent
from app.main import app
from app.memory.episodic_memory import episodic_memory
from app.models import ApprovalStatus, MachineStatus
from app.simulation.factory_sim import SmartFactorySimulator
from app.simulation.openusd_sync import OpenUSDSyncEngine


@pytest.mark.asyncio
async def test_full_4_agent_hitl_workflow_and_openusd_sync(tmp_path):
    sim = SmartFactorySimulator()
    bus = AgentEventBus()
    usd = OpenUSDSyncEngine(output_path=tmp_path / "live_state.usda")
    orch = ExecutionOrchestrationAgent(bus=bus, simulator=sim, usd_engine=usd)
    episodic_memory.clear()

    # 1. Inject CNC spindle overheating anomaly
    affected = sim.inject_scenario("cnc_spindle_overheat")
    assert affected[0].machine_id == "CNC-01"
    assert affected[0].status == MachineStatus.CRITICAL

    # 2. Run 4-agent orchestration pipeline
    incidents = await orch.process_tick(affected)
    assert len(incidents) == 1
    inc = incidents[0]

    assert inc.anomaly is not None
    assert inc.prediction is not None
    assert inc.proposal is not None
    assert len(inc.prediction.citations) >= 1
    assert inc.proposal.requires_human_approval is True
    assert inc.status == "AWAITING_APPROVAL"

    # Verify all 4 agents communicated over the bus
    senders = {m.sender for m in bus.recent_messages()}
    assert "Monitoring Agent" in senders
    assert "Predictive Intelligence Agent" in senders
    assert "Decision-Making Agent" in senders
    assert "Execution & Orchestration Agent" in senders

    # Verify OpenUSD layer reflects CRITICAL status
    assert 'custom string factory:status = "CRITICAL"' in usd.latest_usda
    assert 'over "CNC_Mill_01"' in usd.latest_usda

    # 3. Approve via Human-in-the-Loop gate
    resolved = await orch.handle_human_decision(
        proposal_id=inc.proposal.proposal_id,
        approved=True,
        operator_note="Verified thermal camera, approve derating",
    )
    assert resolved.status == "RESOLVED"
    assert resolved.proposal.approval_status == ApprovalStatus.EXECUTED
    assert sim.get_telemetry("CNC-01").status == MachineStatus.DERATED
    assert 'custom string factory:status = "DERATED"' in usd.latest_usda

    # 4. Verify episodic memory recorded the incident
    memories = episodic_memory.recall_for_machine("CNC-01")
    assert len(memories) == 1
    assert memories[0].action_taken == "DERATE_AND_COOL"


@pytest.mark.asyncio
async def test_autonomous_medium_severity_recalibration(tmp_path):
    sim = SmartFactorySimulator()
    bus = AgentEventBus()
    usd = OpenUSDSyncEngine(output_path=tmp_path / "live_state.usda")
    orch = ExecutionOrchestrationAgent(bus=bus, simulator=sim, usd_engine=usd)
    episodic_memory.clear()

    affected = sim.inject_scenario("aoi_defect_surge")
    incidents = await orch.process_tick(affected)
    assert len(incidents) == 1
    inc = incidents[0]

    # AOI optical drift is MEDIUM & non-destructive -> auto-approved and executed
    assert inc.proposal is not None
    assert inc.proposal.requires_human_approval is False
    assert inc.status == "RESOLVED"
    assert inc.proposal.action_code == "RECALIBRATE_OPTICS"
    assert sim.get_telemetry("AOI-01").status == MachineStatus.HEALTHY


def test_fastapi_endpoints():
    with TestClient(app) as client:
        r = client.get("/api/health")
        assert r.status_code == 200
        assert len(r.json()["agents"]) == 4

        r_reset = client.post("/api/simulation/reset")
        assert r_reset.status_code == 200

        r_inj = client.post(
            "/api/scenarios/inject", json={"scenario": "robot_servo_spike"}
        )
        assert r_inj.status_code == 200
        body = r_inj.json()
        assert body["affected_machines"] == ["ROB-01"]
        assert len(body["incidents_triggered"]) == 1

        proposal_id = body["incidents_triggered"][0]["proposal"]["proposal_id"]
        r_approve = client.post(
            f"/api/approvals/{proposal_id}",
            json={"approved": True, "operator_note": "Approved E-Stop"},
        )
        assert r_approve.status_code == 200
        assert r_approve.json()["incident"]["status"] == "RESOLVED"

        r_usd = client.get("/api/openusd/live")
        assert r_usd.status_code == 200
        assert "#usda 1.0" in r_usd.text
        assert "Welding_Robot_01" in r_usd.text
