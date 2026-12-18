# 2–3 Minute Demonstration Video Script

> **Deliverable 5: Short Demonstration Video Guide**

Use this structured 2 minute 45 second walkthrough script while screen-recording the running OmniForge AI web dashboard (`http://localhost:5173`).

---

## Pre-Recording Checklist (30 seconds before recording)
1. Start the backend and frontend (`.\start.ps1`, or run `uvicorn` + `npm run dev`).
2. Open `http://localhost:5173` in a clean 1920×1080 browser window (zoom 90–100%).
3. Click **Reset** in the top-right bar so all 6 assets are green (`HEALTHY`) and the event bus is clean.
4. Optional: Have `docs/ARCHITECTURE.md` open in a second tab to briefly flash the architecture diagram.

---

## Shot-by-Shot Script (~2 min 45 sec)

### [0:00 – 0:25] Introduction & Architecture Overview
- **On screen**: Full OmniForge AI dashboard showing the 3D Smart Factory Digital Twin with Line A & Line B operating smoothly (moving pallets, spinning CNC spindle, sweeping welding robot).
- **Narration**:
  > "Hi! This is **OmniForge AI**, my prototype for an Agentic AI Orchestration System built around NVIDIA's AI infrastructure and Omniverse Digital Twin architecture.
  > Instead of connecting a single LLM to an API, this system orchestrates **four specialized autonomous agents**—Monitoring, Predictive Intelligence, Decision-Making, and Execution & Orchestration—collaborating over a typed message bus and synchronized live to an **OpenUSD 3D Digital Twin**."

### [0:25 – 0:55] Live 3D Digital Twin & OpenUSD Integration
- **Action**: Drag to orbit the 3D scene slightly, click **Line A** camera preset, click **CNC-01** in 3D, and point at the **Live OpenUSD (`live_state.usda`)** panel on the bottom-right.
- **Narration**:
  > "Here we see a two-line smart factory with six industrial assets mapped to real OpenUSD prim paths like `/World/SmartFactory/LineA/CNC_Mill_01`. Every telemetry update writes a live OpenUSD delta sublayer (`live_state.usda`), which can be loaded directly into NVIDIA Omniverse USD Composer or synced via our included Omniverse Kit Extension."

### [0:55 – 1:45] Critical Fault Injection -> 4-Agent Collaboration -> HITL Approval
- **Action**: Click **`CNC Overheat`** in the top Fault Scenario bar.
- **On screen**:
  - `CNC-01` immediately turns **crimson red** in 3D with a pulsing anomaly ring.
  - All 4 stages light up in the **Multi-Agent Orchestration Bus**.
  - A red **Human-in-the-Loop Approval Required** banner appears at the top.
- **Narration**:
  > "Let's inject a **CNC Spindle Overheating** fault. Watch the entire 4-agent pipeline execute in real time:
  > 1. **Monitoring Agent** detects the 96°C thermal spike and 6.9 mm/s vibration z-score anomaly.
  > 2. **Predictive Intelligence Agent** queries our RAG knowledge base—powered by **NVIDIA NeMo Retriever Embeddings**—retrieving OEM manual `SOP-CNC-401`, diagnosing ceramic bearing micro-spalling with 89% failure probability and 3.2 hours remaining useful life.
  > 3. **Decision-Making Agent** applies factory business rules and **NVIDIA Nemotron** reasoning to recommend derating the spindle by 35% and engaging auxiliary cooling, saving an estimated $48,000.
  > 4. Because this is a `CRITICAL` physical action, **NeMo Guardrails** holds execution at our **Human-in-the-Loop Gate**."
- **Action**: Type `"Verified thermal camera - approve"` in the operator note field and click **`Approve & Execute PLC`**.
- **On screen**: `CNC-01` shifts from red to **cyan (`DERATED`)**, temperature drops, OpenUSD `live_state.usda` updates to `"DERATED"`, and the **Contextual Episodic Memory** card logs the outcome.
- **Narration**:
  > "Once I approve, the **Execution & Orchestration Agent** fires the PLC command, `CNC-01` visually stabilizes to cyan `DERATED` in the 3D twin, `live_state.usda` updates immediately, and the incident is stored in **Episodic Memory** so repeat faults are escalated automatically."

### [1:45 – 2:20] Autonomous Medium-Severity Path & Multi-Machine Cascade
- **Action**: Click **`AOI Defect Surge`** and point out how `AOI-01` auto-calibrates without blocking on HITL.
- **Narration**:
  > "By contrast, when I inject an **AOI Optical Defect Surge**, the severity is `MEDIUM` and non-destructive. NeMo Guardrails approves autonomous execution, so the agents recalibrate optics automatically in seconds without bothering the operator."
- **Action**: Optionally click **`Robot Servo Spike`** to show `ROB-01` pulsing red -> approve ISO-10218 E-Stop -> watch the 3D robot arm and Line A pallets physically halt!

### [2:20 – 2:45] Closing Summary
- **Narration**:
  > "OmniForge AI connects live to **NVIDIA NIM** when an `NVIDIA_API_KEY` is provided and falls back seamlessly for zero-config evaluation. The GitHub repository includes the full backend, React + Three.js 3D Digital Twin, OpenUSD `.usda` scenes, Omniverse Kit extension, architecture/workflow diagrams, and automated pytest suite. Thank you for watching!"
