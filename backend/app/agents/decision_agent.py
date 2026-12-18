from __future__ import annotations

import uuid
from typing import Any, Dict, List

from app.agents.base import AgentEventBus, BaseAgent
from app.models import (
    ActionProposal,
    AnomalyReport,
    ApprovalStatus,
    MachineTelemetry,
    PredictiveAssessment,
    RiskSeverity,
)
from app.nvidia.guardrails import guardrails
from app.nvidia.nim_client import nim_client


class DecisionMakingAgent(BaseAgent):
    """Agent 3: Decision-Making Agent

    Synthesizes Monitoring + Predictive Intelligence outputs against factory business rules,
    uses NVIDIA Nemotron for structured operational reasoning, and validates every proposed
    corrective action through NeMo Guardrails before forwarding to Execution & Orchestration.
    """

    name = "Decision-Making Agent"
    nvidia_component = "NVIDIA Nemotron Reasoning + NeMo Guardrails"

    def __init__(self, bus: AgentEventBus) -> None:
        super().__init__(bus)

    async def evaluate(
        self,
        anomaly: AnomalyReport,
        prediction: PredictiveAssessment,
        telemetry: MachineTelemetry,
    ) -> ActionProposal:
        # 1. Apply deterministic industrial Business Rules Engine
        plan = self._apply_business_rules(anomaly, prediction, telemetry)
        rules_triggered: List[str] = plan["rules"]

        # Escalate severity if episodic memory flagged recurring failure on the same asset
        effective_severity = anomaly.severity
        if prediction.recurring_pattern_detected and effective_severity != RiskSeverity.CRITICAL:
            effective_severity = RiskSeverity.CRITICAL
            rules_triggered.append(
                f"BR-MEM-009: Recurring fault escalation ({prediction.historical_occurrences} prior incident(s))"
            )

        # 2. Validate through NVIDIA NeMo Guardrails (allowlist + HITL risk policy)
        permitted, requires_hitl, guardrail_checks = guardrails.evaluate(
            action_code=plan["action_code"],
            severity=effective_severity,
            failure_probability=prediction.failure_probability,
        )
        if not permitted:
            plan["action_code"] = "SCHEDULE_PREVENTIVE_MAINTENANCE"
            requires_hitl = True

        # 3. Invoke NVIDIA Nemotron (via NIM) for executive reasoning synthesis
        system_prompt = (
            "You are the Decision-Making Agent for an Intelligent Smart Factory. "
            "Given the equipment anomaly, predictive failure diagnosis, and business rules, "
            "output a JSON object with a concise, high-signal 'reasoning' string (2-3 sentences) "
            "explaining why the selected corrective action balances safety, OEE, and cost."
        )
        user_prompt = (
            f"Asset: {telemetry.machine_id} ({telemetry.name})\n"
            f"Failure Mode: {prediction.failure_mode} (P={prediction.failure_probability:.0%}, "
            f"RUL={prediction.estimated_rul_hours}h)\n"
            f"Proposed Action: {plan['action_code']} ({plan['action_title']})\n"
            f"HITL Required: {requires_hitl}\n"
            f"Business Rules: {', '.join(rules_triggered)}"
        )

        enriched, provider = await nim_client.reason(
            system_prompt=system_prompt,
            user_prompt=user_prompt,
            fallback_response={"reasoning": plan["reasoning"]},
        )

        approval_status = (
            ApprovalStatus.PENDING_APPROVAL
            if requires_hitl
            else ApprovalStatus.AUTO_APPROVED
        )

        proposal = ActionProposal(
            proposal_id=f"ACT-{uuid.uuid4().hex[:8].upper()}",
            incident_id=anomaly.incident_id,
            machine_id=telemetry.machine_id,
            machine_name=telemetry.name,
            usd_prim_path=telemetry.usd_prim_path,
            action_code=plan["action_code"],
            action_title=plan["action_title"],
            description=plan["description"],
            severity=effective_severity,
            requires_human_approval=requires_hitl,
            approval_status=approval_status,
            business_rules_triggered=rules_triggered,
            guardrail_checks=guardrail_checks,
            estimated_downtime_min=plan["downtime_min"],
            estimated_cost_savings_usd=plan["savings_usd"],
            reasoning=str(enriched["reasoning"]),
            inference_provider=provider,
        )

        await self.bus.publish(
            correlation_id=anomaly.incident_id,
            sender=self.name,
            recipient="Execution & Orchestration Agent",
            event_type="DECISION_RECOMMENDED",
            summary=(
                f"Recommended '{proposal.action_title}' ({proposal.action_code}) for "
                f"{telemetry.machine_id} | HITL={'REQUIRED' if requires_hitl else 'AUTO-APPROVED'}."
            ),
            nvidia_component=self.nvidia_component,
            payload={
                "proposal_id": proposal.proposal_id,
                "action_code": proposal.action_code,
                "severity": effective_severity.value,
                "requires_human_approval": requires_hitl,
                "estimated_cost_savings_usd": proposal.estimated_cost_savings_usd,
            },
            confidence=0.95,
        )
        return proposal

    @staticmethod
    def _apply_business_rules(
        anomaly: AnomalyReport,
        prediction: PredictiveAssessment,
        telemetry: MachineTelemetry,
    ) -> Dict[str, Any]:
        mtype = telemetry.machine_type

        if mtype == "cnc_mill":
            return {
                "action_code": "DERATE_AND_COOL",
                "action_title": "Derate Spindle 35% & Engage Glycol Cooling Loop",
                "description": (
                    "Reduce CNC-01 spindle RPM to 65%, open auxiliary glycol heat-exchanger "
                    "valve, and auto-create priority CMMS work order for bearing cartridge swap."
                ),
                "downtime_min": 8.0,
                "savings_usd": 48000.0,
                "rules": [
                    "BR-THM-101: Thermal runaway >90°C mandates immediate load shedding",
                    "BR-OEE-204: Prefer controlled derating over hard shutdown when RUL > 2h",
                    "BR-HITL-001: High/Critical PLC speed modulation requires operator approval",
                ],
                "reasoning": (
                    "Derating spindle RPM by 35% while engaging auxiliary cooling prevents "
                    "catastrophic bearing seizure ($48K replacement cost) while preserving 65% "
                    "Line A throughput until the scheduled shift-change maintenance window."
                ),
            }

        if mtype == "robot_arm":
            return {
                "action_code": "EMERGENCY_STOP_AND_REROUTE",
                "action_title": "ISO-10218 Emergency Stop & Reroute Line A to Line B",
                "description": (
                    "Lock Axis-3 servo brakes safely on ROB-01, isolate robotic welding cell, "
                    "and dynamically reroute upstream workpieces to Line B buffer station."
                ),
                "downtime_min": 18.0,
                "savings_usd": 64000.0,
                "rules": [
                    "BR-SAF-001: ISO-10218 robotic torque overload mandates cell E-Stop",
                    "BR-FLW-302: Auto-reroute upstream pallets to protect SLA delivery",
                    "BR-HITL-001: Critical robotic cell halt requires human confirmation",
                ],
                "reasoning": (
                    "Because harmonic drive failure probability exceeds 90% with RUL under 2 hours, "
                    "an immediate controlled stop and pallet reroute protects operator safety and "
                    "avoids $64K in robotic wrist assembly damage."
                ),
            }

        if mtype == "aoi_scanner":
            return {
                "action_code": "RECALIBRATE_OPTICS",
                "action_title": "Autonomous Optical Reference Recalibration",
                "description": (
                    "Execute closed-loop ring-light intensity balancing and golden-wafer focus "
                    "alignment on AOI-01 without stopping upstream Line A machines."
                ),
                "downtime_min": 1.5,
                "savings_usd": 12500.0,
                "rules": [
                    "BR-QAL-112: False-reject surge >4.2% triggers non-destructive recalibration",
                    "BR-AUT-004: Medium-severity optical calibration eligible for autonomous execution",
                ],
                "reasoning": (
                    "Optical drift poses zero mechanical safety risk and can be resolved autonomously "
                    "in 90 seconds, eliminating false scrap rejects worth ~$12.5K per shift."
                ),
            }

        if mtype == "thermal_oven":
            return {
                "action_code": "ENGAGE_COOLANT_BYPASS",
                "action_title": "Engage Secondary Coolant & Pressure Bypass Manifold",
                "description": (
                    "Open redundant pressure equalization valve and secondary heat-exchanger "
                    "loop on OVN-01 to hold chamber profile at 165°C / 5.2 bar."
                ),
                "downtime_min": 5.0,
                "savings_usd": 36000.0,
                "rules": [
                    "BR-PRC-305: Chamber pressure <4.0 bar risks full composite batch spoilage",
                    "BR-HITL-001: Thermal valve override requires shift-supervisor sign-off",
                ],
                "reasoning": (
                    "Opening the bypass manifold stabilizes chamber pressure within 90 seconds, "
                    "saving an active $36K composite curing batch from delamination."
                ),
            }

        if mtype == "hydraulic_press":
            return {
                "action_code": "SCHEDULE_PREVENTIVE_MAINTENANCE",
                "action_title": "Engage Backup Accumulator & Schedule Seal Overhaul",
                "description": (
                    "Switch PRS-01 to redundant hydraulic accumulator bank and log priority "
                    "seal-kit replacement ticket for next changeover."
                ),
                "downtime_min": 10.0,
                "savings_usd": 22000.0,
                "rules": [
                    "BR-HYD-508: Pressure drop <145 bar triggers backup accumulator switch",
                ],
                "reasoning": (
                    "Redundant accumulator engagement restores stamping force immediately while "
                    "deferring physical seal replacement to planned maintenance."
                ),
            }

        return {
            "action_code": "THROTTLE_CONVEYOR_AND_INSPECT",
            "action_title": "Throttle Conveyor VFD 25% & Dispatch Inspection",
            "description": (
                "Reduce CNV-01 VFD drive speed by 25% to eliminate belt slip heating and "
                "dispatch line technician for tension adjustment."
            ),
            "downtime_min": 4.0,
            "savings_usd": 15000.0,
            "rules": [
                "BR-CNV-610: Belt slip thermal warning triggers 25% VFD throttling",
            ],
            "reasoning": (
                "Throttling conveyor velocity eliminates frictional heating and avoids a downstream "
                "pallet jam cascade across Line B."
            ),
        }
