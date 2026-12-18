# OmniForge AI — Agentic AI Orchestration System for NVIDIA Omniverse Smart Factory

[![Python 3.11+](https://img.shields.io/badge/Python-3.11%2B-3776AB?logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115%2B-009688?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![React + Three.js](https://img.shields.io/badge/React%20%2B%20Three.js-3D%20Digital%20Twin-76B900?logo=nvidia&logoColor=white)](https://threejs.org/)
[![OpenUSD](https://img.shields.io/badge/OpenUSD-1.0%20(.usda)-76B900)](https://openusd.org/)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-76B900?logo=github)](https://rambiharipatel.github.io/24-Media-Films-Private/)

> **Live Deployed Application**: [https://rambiharipatel.github.io/24-Media-Films-Private/](https://rambiharipatel.github.io/24-Media-Films-Private/) *(Also deployable as a single full-stack FastAPI + React container via [Dockerfile](Dockerfile) & [render.yaml](render.yaml))*

**OmniForge AI** is a conceptual and functional multi-agent AI orchestration prototype for an **Intelligent Smart Factory** operating through an **NVIDIA Omniverse OpenUSD Digital Twin**. Built for the **Internship Technical Challenge (24 Media Films Private)**, it demonstrates four collaborating specialized AI agents powered by **NVIDIA NIM (Nemotron)**, **NVIDIA NeMo Retriever Embeddings (RAG)**, **NeMo Guardrails**, **Contextual Episodic Memory**, **Human-in-the-Loop (HITL)** governance, and **real-time OpenUSD + 3D Digital Twin synchronization**.

---

## Key Capabilities

- **4 Specialized Collaborating AI Agents** communicating over an asynchronous typed `AgentEventBus`:
  1. **Monitoring Agent** — Real-time multi-sensor anomaly detection (z-scores + engineering limits across 6 industrial machines on 2 production lines).
  2. **Predictive Intelligence Agent** — Failure mode diagnosis, Remaining Useful Life (RUL) estimation, **RAG** over OEM manuals/SOPs (**NVIDIA Embeddings**), and **Episodic Memory** recall for recurring faults.
  3. **Decision-Making Agent** — Industrial Business Rules Engine + **NVIDIA Nemotron** reasoning + **NeMo Guardrails** PLC safety allowlisting and risk scoring.
  4. **Execution & Orchestration Agent** — End-to-end workflow coordination, **Human-in-the-Loop (HITL)** approval gate for `HIGH`/`CRITICAL` interventions, PLC execution, and live **OpenUSD** state sync.
- **Interactive 3D Smart Factory Digital Twin (Three.js + OpenUSD)**:
  - Live animated 3D factory floor (5-Axis CNC Mill, 6-Axis Welding Robot, Optical AOI Scanner, Hydraulic Stamping Press, Thermal Curing Oven, Conveyor Drive).
  - Real-time anomaly alert rings, status beacons, kinematic stops/derating, click-to-inspect telemetry charts, and live downloadable `omniverse/usd/live_state.usda` sublayer.
- **Installable NVIDIA Omniverse Kit Extension**:
  - `omniverse/exts/omni.smartfactory.orchestrator/` connects NVIDIA Omniverse USD Composer / Isaac Sim directly to the running FastAPI backend.
- **Zero-Config Out-of-the-Box Operation**:
  - Connects live to **NVIDIA NIM (`build.nvidia.com`)** when `NVIDIA_API_KEY` is set in `.env`, and automatically falls back to a domain-grounded local deterministic reasoning & vector-similarity engine when no API key is configured.

---

## System Architecture Overview

```mermaid
flowchart LR
    SIM["Smart Factory Twin<br/>(6 Assets · Line A & B)"] --> A1["1. Monitoring Agent<br/>(Anomaly Detection)"]
    A1 -->|ANOMALY_DETECTED| A2["2. Predictive Agent<br/>(RAG + Episodic Memory)"]
    A2 -->|PREDICTION_READY| A3["3. Decision Agent<br/>(Nemotron + Business Rules)"]
    A3 -->|DECISION_RECOMMENDED| A4["4. Execution & Orchestration<br/>(NeMo Guardrails + HITL)"]
    A4 -->|Critical Gate| OP["Human Operator<br/>(Approve / Reject)"]
    OP --> A4
    A4 -->|PLC Command| SIM
    A4 -->|Live Delta| USD["OpenUSD (.usda)<br/>& 3D Omniverse Twin"]
```

---

## Deliverables Index

| # | Challenge Deliverable | Location |
|---|---|---|
| 1 | **Architecture Diagram** | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) |
| 2 | **Workflow Diagram** | [docs/WORKFLOW.md](docs/WORKFLOW.md) |
| 3 | **NVIDIA Technology Mapping** | [docs/NVIDIA_TECHNOLOGY_MAPPING.md](docs/NVIDIA_TECHNOLOGY_MAPPING.md) |
| 4 | **Working Prototype (4 Agents + 3D Twin + OpenUSD)** | `backend/` & `frontend/` |
| 5 | **2–3 Minute Demo Video Script** | [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md) |
| 6 | **Optional Advanced Ecosystem Blueprint** | [docs/ADVANCED_ECOSYSTEM.md](docs/ADVANCED_ECOSYSTEM.md) |
| 7 | **OpenUSD Stage & Omniverse Kit Extension** | `omniverse/usd/` & `omniverse/exts/` |

---

## Quick Start (Local Development)

### Prerequisites
- **Python 3.11+**
- **Node.js 18+ & npm**
- *(Optional)* An `NVIDIA_API_KEY` from [build.nvidia.com](https://build.nvidia.com) for live NVIDIA NIM Nemotron & NV-EmbedQA inference.

### 1. Configure Environment (Optional for Live NVIDIA NIM)
```bash
cp .env.example .env
# Optional: set NVIDIA_API_KEY=nvapi-... inside .env
# Leaving it blank runs seamlessly in Local Deterministic Fallback mode.
```

### 2. Install & Start the FastAPI Multi-Agent Backend
```bash
cd backend
pip install -r requirements.txt
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```
Backend API docs will be live at `http://127.0.0.1:8000/docs`.

### 3. Install & Start the React + Three.js 3D Digital Twin Frontend
In a second terminal:
```bash
cd frontend
npm install
npm run dev
```
Open **`http://localhost:5173`** in your browser!

> **Windows One-Click Launcher**: After installing dependencies once, you can launch both servers together with `.\start.ps1`.

---

## How to Test the End-to-End Prototype

1. Open `http://localhost:5173` and observe all 6 machines running in `HEALTHY` (green) state.
2. Click **`CNC Overheat`** in the top *Inject Fault Scenario* bar:
   - `CNC-01` turns crimson red in the 3D Digital Twin and in `live_state.usda`.
   - Watch all 4 agents exchange structured messages in the **Multi-Agent Orchestration Bus**.
   - Review the retrieved **RAG SOP (`SOP-CNC-401`)**, Nemotron reasoning, and NeMo Guardrails checks in the **HITL Approval Gate**.
   - Click **`Approve & Execute PLC`** -> `CNC-01` transitions to cyan `DERATED`, temperatures stabilize, OpenUSD updates, and Episodic Memory records the outcome.
3. Click **`AOI Defect Surge`** to see an autonomous `MEDIUM`-severity recalibration that executes safely without requiring human sign-off.
4. Click **`Robot Servo Spike`** and approve the ISO-10218 E-Stop to watch the 3D robotic arm and Line A pallets physically halt.
5. Click **`CNC Overheat`** a *second* time to see **Contextual Episodic Memory** detect the recurring fault and escalate it via business rule `BR-MEM-009`!

---

## Running Automated Tests

```bash
cd backend
pytest -v
```

---

## Connecting to NVIDIA Omniverse USD Composer / Isaac Sim

1. Open `omniverse/usd/smart_factory_base.usda` in **NVIDIA Omniverse USD Composer** (it automatically sublayers `./live_state.usda`).
2. *(Live Streaming)* Open **Window -> Extensions -> Gear Icon -> Extension Search Paths** and add `<path-to-repo>/omniverse/exts`.
3. Enable **`omni.smartfactory.orchestrator`** — the USD stage will immediately mirror real-time telemetry, fault colors, and agent actions from the FastAPI backend.

---

## Repository Structure

```text
├── backend/
│   ├── requirements.txt
│   ├── app/
│   │   ├── main.py                     # FastAPI REST + WebSocket live state server
│   │   ├── config.py                   # NVIDIA NIM & simulation configuration
│   │   ├── models.py                   # Pydantic data contracts
│   │   ├── agents/                     # 4 specialized agents + EventBus
│   │   ├── nvidia/                     # NIM (Nemotron), Embeddings, NeMo Guardrails
│   │   ├── knowledge/                  # Industrial SOPs & Vector RAG engine
│   │   ├── memory/                     # Contextual Episodic Memory store
│   │   └── simulation/                 # 6-machine factory sim + OpenUSD (.usda) sync
│   └── tests/test_orchestration.py     # Pytest integration & API test suite
├── frontend/
│   └── src/components/
│       ├── Factory3DTwin.jsx           # Interactive Three.js 3D Digital Twin
│       ├── AgentPipelinePanel.jsx      # 4-Agent pipeline & live message bus
│       ├── HitlApprovalQueue.jsx       # Human-in-the-Loop approval gate
│       ├── MachineInspector.jsx        # Telemetry sparklines, RAG & Memory
│       ├── OpenUSDViewer.jsx           # Live OpenUSD (.usda) viewer & download
│       └── ControlBar.jsx              # Fault scenario injector & KPIs
├── omniverse/
│   ├── usd/smart_factory_base.usda     # Base OpenUSD scene (Isaac Sim ready)
│   └── exts/omni.smartfactory.orchestrator/  # Omniverse Kit Python extension
├── docs/                               # Architecture, Workflow, Tech Mapping, Demo Script
├── docker-compose.yml
├── start.ps1
└── .env.example
```
