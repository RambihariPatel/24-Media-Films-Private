# System Architecture — OmniForge AI Smart Factory Orchestrator

> **Deliverable 1: Architecture Diagram & Multi-Agent System Design**

## 1. High-Level Multi-Agent & NVIDIA Infrastructure Architecture

OmniForge AI is designed as a **modular, event-driven multi-agent orchestration system** rather than a monolithic LLM wrapper. Each specialized agent owns a bounded industrial responsibility, communicates through a typed asynchronous **Agent Event Bus**, queries shared **RAG Knowledge** and **Episodic Memory**, enforces **NeMo Guardrails** and **Human-in-the-Loop (HITL)** governance, and reflects live factory state directly onto an **NVIDIA Omniverse OpenUSD Digital Twin**.

```mermaid
flowchart TB
    subgraph DT["NVIDIA Omniverse & OpenUSD Digital Twin Layer"]
        SIM["Simulated Smart Factory<br/>(Line A: CNC-01, ROB-01, AOI-01<br/>Line B: PRS-01, OVN-01, CNV-01)"]
        USD["OpenUSD Scene Composition<br/>(smart_factory_base.usda + live_state.usda)"]
        KIT["Omniverse Kit Extension<br/>(omni.smartfactory.orchestrator)"]
        WEB3D["Interactive 3D Digital Twin UI<br/>(React + Three.js WebGL Stage)"]
        ISAAC["NVIDIA Isaac Sim (Optional)<br/>(PhysicsArticulationRootAPI Robotics)"]
    end

    subgraph AGENTS["Agentic AI Orchestration Layer (NVIDIA NeMo Pattern)"]
        BUS(("Typed Agent Event Bus<br/>(Pub/Sub Message Broker)"))
        A1["Agent 1: Monitoring Agent<br/>(Z-Score + Threshold Anomaly Detection)"]
        A2["Agent 2: Predictive Intelligence Agent<br/>(Failure Mode, RUL & Root-Cause Diagnosis)"]
        A3["Agent 3: Decision-Making Agent<br/>(Business Rules + Nemotron Synthesis)"]
        A4["Agent 4: Execution & Orchestration Agent<br/>(Workflow Coordinator + PLC & USD Executor)"]
    end

    subgraph NVIDIA["NVIDIA AI Infrastructure & Knowledge Layer"]
        NIM["NVIDIA NIM Inference Microservice<br/>(llama-3.3-nemotron-super-49b-v1)"]
        EMB["NVIDIA NeMo Retriever Embeddings<br/>(nvidia/nv-embedqa-e5-v5)"]
        GUARD["NVIDIA NeMo Guardrails<br/>(PLC Allowlist & IEC-61508 HITL Gate)"]
        RAG[("Industrial RAG Knowledge Base<br/>(OEM Manuals, FMEA, Safety SOPs)")]
        MEM[("Contextual Episodic Memory<br/>(Per-Asset Incident & Outcome Store)")]
    end

    subgraph HUMAN["Human-in-the-Loop Governance"]
        OP["Shift Supervisor / Plant Operator<br/>(Approve / Reject / Audit Notes)"]
    end

    SIM -- "Live Telemetry Stream" --> A1
    A1 -- "ANOMALY_DETECTED" --> BUS
    BUS --> A2
    A2 <--> EMB
    EMB <--> RAG
    A2 <--> MEM
    A2 <--> NIM
    A2 -- "PREDICTION_READY" --> BUS
    BUS --> A3
    A3 <--> NIM
    A3 <--> GUARD
    A3 -- "DECISION_RECOMMENDED" --> BUS
    BUS --> A4
    A4 -- "HIGH/CRITICAL Gate" --> OP
    OP -- "Approve / Reject" --> A4
    A4 -- "PLC Corrective Command" --> SIM
    A4 -- "Record Outcome" --> MEM
    A4 -- "Write OpenUSD Delta" --> USD
    USD --> KIT
    USD --> WEB3D
    ISAAC -. "Robotics Kinematics Sync" .-> USD
```

---

## 2. Architectural Design Principles

| Layer | Responsibility | Key Modules in Codebase |
|---|---|---|
| **Digital Twin & Simulation Layer** | Generates physics-informed multi-sensor telemetry for 6 machines across 2 production lines and executes PLC corrective commands. | `backend/app/simulation/factory_sim.py`, `backend/app/simulation/openusd_sync.py` |
| **Multi-Agent Orchestration Layer** | Four decoupled agents communicating via structured `AgentMessage` envelopes (`correlation_id`, `sender`, `recipient`, `event_type`, `confidence`). | `backend/app/agents/base.py`, `monitoring_agent.py`, `predictive_agent.py`, `decision_agent.py`, `orchestration_agent.py` |
| **NVIDIA AI Inference & Guardrails** | Serves Nemotron reasoning and NeMo Retriever embeddings via NVIDIA NIM REST APIs with automatic zero-config deterministic fallback, plus ISO-safe PLC allowlist validation. | `backend/app/nvidia/nim_client.py`, `embeddings.py`, `guardrails.py` |
| **Knowledge & Contextual Memory** | Hybrid vector RAG over OEM manuals/SOPs/FMEA tables paired with per-asset episodic memory that escalates recurring faults. | `backend/app/knowledge/rag_engine.py`, `documents.py`, `backend/app/memory/episodic_memory.py` |
| **Omniverse & 3D Visualization Layer** | Real-time OpenUSD `.usda` sublayer (`live_state.usda`), installable Omniverse Kit Extension, and live WebGL Three.js 3D Digital Twin over WebSockets. | `omniverse/usd/smart_factory_base.usda`, `omniverse/exts/.../extension.py`, `frontend/src/components/Factory3DTwin.jsx` |

---

## 3. Agent Contract Summary

1. **Agent 1 — Monitoring Agent (`MonitoringAgent`)**
   - Ingests real-time temperature, vibration, power draw, spindle RPM, pressure, and optical defect rate.
   - Computes baseline z-scores and multi-tier warning/critical thresholds.
   - Emits `ANOMALY_DETECTED` with exact anomalous sensor deltas and OpenUSD prim path.
2. **Agent 2 — Predictive Intelligence Agent (`PredictiveIntelligenceAgent`)**
   - Queries **RAG Engine** (NVIDIA Embeddings) for matching OEM maintenance manuals and FMEA failure tables.
   - Queries **Episodic Memory** to check if this machine has exhibited the same failure mode previously (automatically tightening RUL and escalating failure probability on repeat faults).
   - Uses **NVIDIA NIM (Nemotron)** to synthesize failure mode, failure probability, Remaining Useful Life (RUL), and maintenance recommendations.
3. **Agent 3 — Decision-Making Agent (`DecisionMakingAgent`)**
   - Evaluates the incident against predefined **Business Rules** (ISO-10218 safety stops, thermal load shedding, OEE preservation, batch spoilage prevention).
   - Runs **NeMo Guardrails** to validate the proposed PLC action against an ISO-safe command allowlist and determine whether Human-in-the-Loop (HITL) approval is mandatory.
   - Uses **NVIDIA Nemotron** to produce executive trade-off reasoning (downtime vs. cost savings).
4. **Agent 4 — Execution & Orchestration Agent (`ExecutionOrchestrationAgent`)**
   - Coordinates the end-to-end incident state machine (`OPEN -> AWAITING_APPROVAL -> RESOLVED / REJECTED`).
   - Auto-executes `LOW`/`MEDIUM` non-destructive calibrations (e.g., AOI optical recalibration).
   - Pauses `HIGH`/`CRITICAL` physical actions at the **HITL Gate** until an operator approves or rejects.
   - Dispatches approved commands to the Factory PLC API, updates the **OpenUSD `.usda` sublayer**, broadcasts WebSocket snapshots to the 3D Twin, and records outcomes in **Episodic Memory**.
