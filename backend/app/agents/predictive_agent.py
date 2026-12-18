from __future__ import annotations

from typing import Any, Dict

from app.agents.base import AgentEventBus, BaseAgent
from app.knowledge.rag_engine import rag_engine
from app.memory.episodic_memory import episodic_memory
from app.models import AnomalyReport, MachineTelemetry, PredictiveAssessment
from app.nvidia.nim_client import nim_client


class PredictiveIntelligenceAgent(BaseAgent):
    """Agent 2: Predictive Intelligence Agent

    Diagnoses equipment degradation patterns by combining:
      1. Anomaly telemetry signatures from Monitoring Agent
      2. Semantic RAG retrieval via NVIDIA Embedding Models (OEM manuals & FMEA tables)
      3. Contextual Episodic Memory (detecting recurring asset failures)
      4. NVIDIA NIM (Nemotron) diagnostic reasoning for RUL & root cause estimation
    """

    name = "Predictive Intelligence Agent"
    nvidia_component = "NVIDIA NIM + NeMo Retriever Embeddings (RAG)"

    def __init__(self, bus: AgentEventBus) -> None:
        super().__init__(bus)

    async def diagnose(
        self, anomaly: AnomalyReport, telemetry: MachineTelemetry
    ) -> PredictiveAssessment:
        # 1. Retrieve external industrial knowledge via RAG (NVIDIA Embeddings / local fallback)
        query = (
            f"{telemetry.name} {telemetry.machine_type} "
            f"{' '.join(anomaly.anomalous_metrics.keys())} "
            f"temperature {telemetry.temperature_c} vibration {telemetry.vibration_mms} "
            f"pressure {telemetry.pressure_bar} defect {telemetry.defect_rate_pct}"
        )
        citations, emb_provider = await rag_engine.retrieve(query, top_k=3)

        # 2. Build domain-grounded deterministic diagnostic baseline
        baseline = self._heuristic_diagnosis(anomaly, telemetry)

        # 3. Check contextual episodic memory for recurring failures on this asset
        prior_count = episodic_memory.count_similar_incidents(
            telemetry.machine_id, baseline["failure_mode"]
        )
        recurring = prior_count > 0
        if recurring:
            baseline["failure_probability"] = min(
                0.98, round(baseline["failure_probability"] + 0.08 * prior_count, 2)
            )
            baseline["estimated_rul_hours"] = max(
                0.5, round(baseline["estimated_rul_hours"] * 0.65, 1)
            )
            baseline["maintenance_recommendation"] += (
                f" [MEMORY ALERT: {prior_count} prior occurrence(s) on {telemetry.machine_id}; "
                "escalate to permanent mechanical overhaul.]"
            )

        # 4. Enhance diagnosis via NVIDIA NIM (Nemotron) when configured
        system_prompt = (
            "You are the Predictive Intelligence Agent for an NVIDIA Omniverse Smart Factory. "
            "Given anomaly telemetry, retrieved OEM SOP snippets, and episodic history, return "
            "a strict JSON object with keys: failure_mode, root_cause_hypothesis, "
            "maintenance_recommendation, failure_probability (0-1 float), estimated_rul_hours (float)."
        )
        rag_context = "\n".join(
            f"- [{c.doc_id}] {c.title}: {c.snippet}" for c in citations
        )
        user_prompt = (
            f"Asset: {telemetry.machine_id} ({telemetry.name}) at {telemetry.usd_prim_path}\n"
            f"Anomaly: {anomaly.summary}\n"
            f"Prior identical incidents in memory: {prior_count}\n"
            f"Retrieved SOPs:\n{rag_context}"
        )

        enriched, nim_provider = await nim_client.reason(
            system_prompt=system_prompt,
            user_prompt=user_prompt,
            fallback_response=baseline,
        )

        assessment = PredictiveAssessment(
            incident_id=anomaly.incident_id,
            machine_id=telemetry.machine_id,
            failure_mode=str(enriched["failure_mode"]),
            failure_probability=float(
                min(max(float(enriched["failure_probability"]), 0.05), 0.99)
            ),
            estimated_rul_hours=float(max(float(enriched["estimated_rul_hours"]), 0.2)),
            root_cause_hypothesis=str(enriched["root_cause_hypothesis"]),
            recurring_pattern_detected=recurring,
            historical_occurrences=prior_count,
            maintenance_recommendation=str(enriched["maintenance_recommendation"]),
            citations=citations,
            inference_provider=f"{nim_provider} | {emb_provider}",
        )

        await self.bus.publish(
            correlation_id=anomaly.incident_id,
            sender=self.name,
            recipient="Decision-Making Agent",
            event_type="PREDICTION_READY",
            summary=(
                f"Predicted '{assessment.failure_mode}' on {telemetry.machine_id} "
                f"(P={assessment.failure_probability:.0%}, RUL={assessment.estimated_rul_hours}h, "
                f"RAG={citations[0].doc_id if citations else 'N/A'})."
            ),
            nvidia_component=self.nvidia_component,
            payload={
                "failure_mode": assessment.failure_mode,
                "failure_probability": assessment.failure_probability,
                "estimated_rul_hours": assessment.estimated_rul_hours,
                "recurring_pattern_detected": recurring,
                "top_rag_doc": citations[0].doc_id if citations else None,
            },
            confidence=assessment.failure_probability,
        )
        return assessment

    @staticmethod
    def _heuristic_diagnosis(
        anomaly: AnomalyReport, telemetry: MachineTelemetry
    ) -> Dict[str, Any]:
        metrics = anomaly.anomalous_metrics
        mtype = telemetry.machine_type

        if mtype == "cnc_mill" or (
            "temperature_c" in metrics and "vibration_mms" in metrics and mtype != "robot_arm"
        ):
            return {
                "failure_mode": "Spindle Ceramic Bearing Micro-Spalling & Thermal Runaway",
                "failure_probability": 0.89,
                "estimated_rul_hours": 3.2,
                "root_cause_hypothesis": (
                    "Elevated spindle temperature paired with harmonic vibration (>6 mm/s) "
                    "strongly indicates inner-race bearing wear and coolant film breakdown."
                ),
                "maintenance_recommendation": (
                    "Derate spindle RPM by 35%, engage auxiliary glycol cooling bypass, "
                    "and schedule cartridge bearing swap within 4 operating hours."
                ),
            }

        if mtype == "robot_arm":
            return {
                "failure_mode": "Axis-3 Harmonic Drive Backlash & Servo Torque Overload",
                "failure_probability": 0.93,
                "estimated_rul_hours": 1.4,
                "root_cause_hypothesis": (
                    "Simultaneous servo current spike (>24 kW) and joint oscillation signal "
                    "gearbox tooth fatigue or servo amplifier thermal saturation."
                ),
                "maintenance_recommendation": (
                    "Execute ISO-10218 emergency stop, reroute Line A pallets to Line B buffer, "
                    "and perform harmonic reducer torque calibration."
                ),
            }

        if mtype == "aoi_scanner" or "defect_rate_pct" in metrics:
            return {
                "failure_mode": "Optical Ring-Light Illumination Drift & Focus Offset",
                "failure_probability": 0.82,
                "estimated_rul_hours": 18.0,
                "root_cause_hypothesis": (
                    "Sharp rise in false-positive defect flags without upstream mechanical "
                    "vibration points to LED illumination decay or camera lens thermal drift."
                ),
                "maintenance_recommendation": (
                    "Trigger autonomous golden-wafer optical recalibration routine (<2 min)."
                ),
            }

        if mtype == "thermal_oven":
            return {
                "failure_mode": "Exhaust Damper Stall & Coolant Manifold Starvation",
                "failure_probability": 0.87,
                "estimated_rul_hours": 2.5,
                "root_cause_hypothesis": (
                    "Chamber pressure drop below 4.0 bar with rising thermal load (>195°C) "
                    "indicates stuck intake/exhaust damper risking batch delamination."
                ),
                "maintenance_recommendation": (
                    "Engage secondary coolant bypass manifold and stabilize chamber pressure."
                ),
            }

        if mtype == "hydraulic_press":
            return {
                "failure_mode": "Hydraulic Accumulator Bladder & Seal Fatigue",
                "failure_probability": 0.79,
                "estimated_rul_hours": 9.5,
                "root_cause_hypothesis": (
                    "Ram pressure decay paired with stamping vibration points to proportional "
                    "valve spool stiction or accumulator seal wear."
                ),
                "maintenance_recommendation": (
                    "Engage backup accumulator loop and schedule preventive seal kit replacement."
                ),
            }

        return {
            "failure_mode": "Conveyor VFD Drive Belt Slip & Bearing Overcurrent",
            "failure_probability": 0.76,
            "estimated_rul_hours": 11.0,
            "root_cause_hypothesis": (
                "Elevated motor temperature and belt vibration indicate pulley misalignment."
            ),
            "maintenance_recommendation": (
                "Throttle conveyor line speed by 25% and dispatch technician for belt tensioning."
            ),
        }
