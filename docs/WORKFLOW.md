# Multi-Agent Collaboration Workflow — OmniForge AI

> **Deliverable 2: Workflow Diagram (Agent Communication, Decision Flow & OpenUSD Sync)**

## 1. End-to-End Incident Sequence Diagram

The diagram below traces the exact sequence triggered when a simulated factory machine experiences an abnormal operating condition (e.g., **CNC-01 Spindle Overheating & Bearing Wear**):

```mermaid
sequenceDiagram
    autonumber
    participant SIM as Simulated Factory<br/>(CNC-01 / OpenUSD Prim)
    participant A1 as Agent 1:<br/>Monitoring Agent
    participant BUS as Agent Event Bus
    participant A2 as Agent 2:<br/>Predictive Intelligence
    participant RAG as RAG + Memory<br/>(NVIDIA Embeddings)
    participant A3 as Agent 3:<br/>Decision-Making Agent
    participant NIM as NVIDIA NIM<br/>(Nemotron + Guardrails)
    participant A4 as Agent 4:<br/>Execution & Orchestration
    participant HITL as Human Operator<br/>(HITL Gate)
    participant USD as NVIDIA Omniverse<br/>(OpenUSD + 3D Twin)

    SIM->>A1: Telemetry Spike (Temp=96.5C, Vib=6.9mm/s)
    A1->>A1: Compute Z-Scores & Threshold Breach (CRITICAL)
    A1->>BUS: Publish ANOMALY_DETECTED (INC-XXXXXX)
    BUS->>A2: Route AnomalyReport

    A2->>RAG: Retrieve OEM Manuals (SOP-CNC-401) & Episodic History
    RAG-->>A2: Top-3 Citations + Prior Incident Count
    A2->>NIM: Diagnose Failure Mode & Estimate RUL
    NIM-->>A2: Bearing Micro-Spalling (P=89%, RUL=3.2h)
    A2->>BUS: Publish PREDICTION_READY
    BUS->>A3: Route PredictiveAssessment

    A3->>A3: Evaluate Business Rules (BR-THM-101, BR-OEE-204)
    A3->>NIM: Synthesize Action & Run NeMo Guardrails Check
    NIM-->>A3: DERATE_AND_COOL (Allowed, HITL=REQUIRED)
    A3->>BUS: Publish DECISION_RECOMMENDED
    BUS->>A4: Route ActionProposal

    alt Severity >= HIGH or Safety-Critical Action
        A4->>USD: Sync OpenUSD Prim Status = CRITICAL (Red Pulse)
        A4->>HITL: Request Approval (HITL_APPROVAL_REQUESTED)
        HITL-->>A4: Operator Clicks Approve + Audit Note
    else Severity < HIGH and Non-Destructive (e.g., AOI Recalibration)
        A4->>A4: Auto-Approve via Guardrails Policy
    end

    A4->>SIM: Execute PLC Command (DERATE_AND_COOL)
    SIM-->>A4: Asset Stabilized (Status=DERATED, Temp=64C)
    A4->>RAG: Persist Outcome to Episodic Memory
    A4->>USD: Update live_state.usda (Cyan Derated State)
    A4->>BUS: Publish ACTION_EXECUTED_USD_SYNCED
```

---

## 2. Incident & Digital Twin State Machine

```mermaid
stateDiagram-v2
    [*] --> HEALTHY : Nominal Telemetry
    HEALTHY --> ANOMALY_DETECTED : Agent 1 detects z-score / limit breach
    ANOMALY_DETECTED --> DIAGNOSING : Agent 2 queries RAG + Episodic Memory
    DIAGNOSING --> EVALUATING : Agent 3 applies Business Rules + Nemotron + Guardrails

    EVALUATING --> AWAITING_HITL : Severity >= HIGH or Safety-Critical PLC
    EVALUATING --> EXECUTING_PLC : Severity <= MEDIUM and Non-Destructive

    AWAITING_HITL --> EXECUTING_PLC : Human Operator Approves
    AWAITING_HITL --> REJECTED_LOGGED : Human Operator Rejects

    EXECUTING_PLC --> USD_SYNCHRONIZED : PLC Stabilizes Machine + Write live_state.usda
    USD_SYNCHRONIZED --> MEMORY_UPDATED : Record Outcome in Episodic Memory
    REJECTED_LOGGED --> MEMORY_UPDATED : Record Rejection in Episodic Memory

    MEMORY_UPDATED --> HEALTHY : Asset Restored / Derated Nominal
```

---

## 3. Two Execution Paths Demonstrated in the Prototype

| Scenario Example | Severity | Guardrails Gate | Execution Path | Visual Effect in 3D Digital Twin & OpenUSD |
|---|---|---|---|---|
| **CNC Spindle Overheat (`CNC-01`)** | `CRITICAL` | **HITL Required** | Holds at operator approval card until approved; executes `DERATE_AND_COOL` | Pulses **Crimson Red** -> transitions to **Cyan (`DERATED`)** with slowed spindle |
| **Welding Robot Servo Spike (`ROB-01`)** | `CRITICAL` | **HITL Required** | ISO-10218 Emergency Stop & Line A Reroute (`EMERGENCY_STOP_AND_REROUTE`) | Pulses **Crimson Red** -> halts robotic arm & pauses Line A pallets (**Slate `STOPPED`**) |
| **AOI Defect Surge (`AOI-01`)** | `MEDIUM` | **Autonomous** | Auto-approved & executes `RECALIBRATE_OPTICS` in <2 min | Flashes **Amber Warning** -> auto-recovers to **Emerald Green (`HEALTHY`)** |
| **Line A Cascade (`CNC-01` + `ROB-01`)** | `CRITICAL` | **Multi-Incident HITL** | Orchestrator tracks independent correlation IDs concurrently across both assets | Both Line A machines alarm simultaneously; operator resolves each independently |
