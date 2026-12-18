# NVIDIA Technology Integration Mapping

> **Deliverable 3: Technology Mapping — Where, Why, and How Each NVIDIA Technology Fits**

OmniForge AI maps every component in the NVIDIA AI & Omniverse ecosystem to a concrete architectural responsibility, with working code paths and production deployment readiness.

---

## 1. Comprehensive NVIDIA Stack Mapping

| NVIDIA Technology | Expected Role | Architectural Placement in OmniForge AI | Implementation in This Prototype | Production Enterprise Scale-Out |
|---|---|---|---|---|
| **NVIDIA NIM** | Deploy and serve AI models | Unified OpenAI-compatible inference microservice serving reasoning LLMs and embedding models with TensorRT-LLM acceleration. | `backend/app/nvidia/nim_client.py` connects to `https://integrate.api.nvidia.com/v1` using `NVIDIA_API_KEY`, with automatic deterministic fallback when offline. | Self-hosted NIM containers on on-prem NVIDIA DGX / L40S factory edge servers for sub-100ms air-gapped latency. |
| **NVIDIA NeMo** | Agent development, orchestration & evaluation | Agent orchestration framework, safety guardrails (`NeMo Guardrails`), and offline agent evaluation metrics. | `backend/app/agents/` modular agent interfaces + `backend/app/nvidia/guardrails.py` implementing ISO-safe PLC command allowlisting and IEC-61508 HITL gating. | Full NeMo Agent Toolkit + Colang guardrail rails + NeMo Evaluator pipelines measuring groundedness and tool-call accuracy. |
| **NVIDIA Nemotron** | Reasoning and decision-making | Powers structured Chain-of-Thought root-cause diagnosis (Agent 2) and multi-objective operational trade-off reasoning (Agent 3). | Configured via `NVIDIA_NEMOTRON_MODEL=nvidia/llama-3.3-nemotron-super-49b-v1` inside `predictive_agent.py` and `decision_agent.py`. | Fine-tuned Nemotron-Nano/Super models adapted via LoRA on plant-specific FMEA and historical CMMS work-order logs. |
| **NVIDIA Embedding Models** | Knowledge retrieval and RAG | Semantic vectorization of OEM maintenance manuals, safety SOPs, and failure-mode tables (`NeMo Retriever`). | `backend/app/nvidia/embeddings.py` + `backend/app/knowledge/rag_engine.py` calling `nvidia/nv-embedqa-e5-v5` (with zero-config TF-IDF cosine fallback). | NVIDIA NeMo Retriever microservice paired with GPU-accelerated cuVS / Milvus vector store indexing 100k+ CAD/OEM manuals. |
| **NVIDIA Omniverse** | 3D digital twin environment | Real-time physically accurate 3D visualization, collaborative factory monitoring, and bi-directional operator control. | Installable Kit Extension (`omniverse/exts/omni.smartfactory.orchestrator/`) + browser-based Three.js 3D Digital Twin mirrored to the exact USD hierarchy. | Omniverse Nucleus server hosting live multi-user USD stages streamed via Omniverse Cloud / WebRTC to plant control rooms. |
| **OpenUSD** | Digital twin scene representation & interoperability | Universal, vendor-neutral 3D scene graph binding geometry, materials, custom telemetry attributes (`factory:*`), and live delta sublayers. | `omniverse/usd/smart_factory_base.usda` (base asset graph) + dynamically generated `omniverse/usd/live_state.usda` updated every tick via `openusd_sync.py`. | Layered USD composition (`base_cad.usd` + `iot_telemetry_delta.usd` + `ai_annotations.usd`) synced via Omniverse Nucleus live sessions. |
| **NVIDIA Isaac Sim** *(Optional)* | Robotics simulation & validation | Physics-accurate kinematic simulation of robotic cells (`ROB-01`) to validate safety stops and path rerouting before real-world PLC deployment. | `Welding_Robot_01` prim in `smart_factory_base.usda` carries `PhysicsArticulationRootAPI` and `isaac:safetyStandard = "ISO-10218-1"` annotations. | Hardware-in-the-loop (HIL) validation in Isaac Sim: Decision Agent simulates a proposed robot trajectory/reroute in PhysX before requesting HITL sign-off. |

---

## 2. Why This Combination Works Together

1. **Zero-Hallucination Industrial Safety**: Pairing **NVIDIA Nemotron** reasoning with **NeMo Guardrails** and **NeMo Retriever RAG** grounds every recommendation in verifiable OEM documentation (`SOP-CNC-401`, `SOP-ROB-219`, etc.) and restricts outputs strictly to validated PLC action codes.
2. **Interoperable Digital Twin via OpenUSD Layering**: Rather than mutating static 3D CAD meshes, the Execution Agent writes a lightweight **OpenUSD delta sublayer (`live_state.usda`)** containing only `over` prim opinions (`factory:status`, `factory:temperatureC`, `primvars:displayColor`). This means CAD engineers, Isaac Sim robotics teams, and AI agents collaborate on the same factory scene without file conflicts.
3. **Edge-to-Cloud Portability via NVIDIA NIM**: Because agents communicate over standardized NIM REST APIs, switching between NVIDIA Cloud API (`build.nvidia.com`), an on-premise DGX cluster, or the local deterministic simulator requires changing only a single environment variable (`NVIDIA_API_KEY` / `NVIDIA_NIM_BASE_URL`).
