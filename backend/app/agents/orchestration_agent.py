from __future__ import annotations

import uuid
from collections import deque
from typing import Awaitable, Callable, Deque, Dict, List, Optional

from app.agents.base import AgentEventBus, BaseAgent
from app.agents.decision_agent import DecisionMakingAgent
from app.agents.monitoring_agent import MonitoringAgent
from app.agents.predictive_agent import PredictiveIntelligenceAgent
from app.memory.episodic_memory import episodic_memory
from app.models import (
    ActionProposal,
    ApprovalStatus,
    IncidentRecord,
    MachineTelemetry,
    utc_now,
)
from app.simulation.factory_sim import SmartFactorySimulator
from app.simulation.openusd_sync import OpenUSDSyncEngine

StateCallback = Callable[[], Awaitable[None]]


class ExecutionOrchestrationAgent(BaseAgent):
    """Agent 4: Execution & Orchestration Agent

    Coordinates the complete multi-agent lifecycle:
      1. Routes telemetry to Monitoring Agent
      2. Chains AnomalyReport -> Predictive Intelligence Agent -> Decision-Making Agent
      3. Enforces Human-in-the-Loop (HITL) approval gates for HIGH/CRITICAL actions
      4. Executes approved PLC actions against the Factory Control API
      5. Synchronizes updated operational state into the NVIDIA Omniverse OpenUSD (.usda) layer
      6. Persists outcomes into Episodic Memory for continuous cross-incident learning
    """

    name = "Execution & Orchestration Agent"
    nvidia_component = "NVIDIA NeMo Orchestrator + OpenUSD Omniverse Bridge"

    def __init__(
        self,
        bus: AgentEventBus,
        simulator: SmartFactorySimulator,
        usd_engine: OpenUSDSyncEngine,
    ) -> None:
        super().__init__(bus)
        self.simulator = simulator
        self.usd_engine = usd_engine

        self.monitoring_agent = MonitoringAgent(bus)
        self.predictive_agent = PredictiveIntelligenceAgent(bus)
        self.decision_agent = DecisionMakingAgent(bus)

        self._incidents: Dict[str, IncidentRecord] = {}
        self._incident_order: Deque[str] = deque(maxlen=60)
        self._active_by_machine: Dict[str, str] = {}
        self._pending_proposals: Dict[str, ActionProposal] = {}
        self._on_state_change: Optional[StateCallback] = None

    def set_state_callback(self, callback: StateCallback) -> None:
        self._on_state_change = callback

    async def process_tick(self, telemetry_list: List[MachineTelemetry]) -> List[IncidentRecord]:
        """Inspect latest factory telemetry across all machines and orchestrate responses."""
        created_or_updated: List[IncidentRecord] = []

        for tel in telemetry_list:
            # Skip if this machine already has an open/awaiting-approval incident
            if tel.machine_id in self._active_by_machine:
                continue

            profile = self.simulator.get_profile(tel.machine_id)
            candidate_incident_id = f"INC-{uuid.uuid4().hex[:6].upper()}"

            # Step 1: Agent 1 — Monitoring Agent
            anomaly = await self.monitoring_agent.analyze(
                telemetry=tel,
                profile=profile,
                incident_id=candidate_incident_id,
            )
            if anomaly is None:
                continue

            incident = IncidentRecord(
                incident_id=candidate_incident_id,
                machine_id=tel.machine_id,
                machine_name=tel.name,
                usd_prim_path=tel.usd_prim_path,
                status="OPEN",
                severity=anomaly.severity,
                anomaly=anomaly,
            )
            self._incidents[incident.incident_id] = incident
            self._incident_order.appendleft(incident.incident_id)
            self._active_by_machine[tel.machine_id] = incident.incident_id

            # Step 2: Agent 2 — Predictive Intelligence Agent (RAG + Episodic Memory + NIM)
            prediction = await self.predictive_agent.diagnose(anomaly, tel)
            incident.prediction = prediction

            # Step 3: Agent 3 — Decision-Making Agent (Business Rules + Nemotron + Guardrails)
            proposal = await self.decision_agent.evaluate(anomaly, prediction, tel)
            incident.proposal = proposal
            incident.severity = proposal.severity
            incident.updated_at = utc_now()

            # Step 4: Agent 4 — Coordinate HITL Gate or Autonomous Execution
            if proposal.requires_human_approval:
                incident.status = "AWAITING_APPROVAL"
                self._pending_proposals[proposal.proposal_id] = proposal
                await self.bus.publish(
                    correlation_id=incident.incident_id,
                    sender=self.name,
                    recipient="Human Operator (HITL Gate)",
                    event_type="HITL_APPROVAL_REQUESTED",
                    summary=(
                        f"Holding '{proposal.action_title}' on {tel.machine_id} pending "
                        f"operator approval ({proposal.severity.value} severity)."
                    ),
                    nvidia_component=self.nvidia_component,
                    payload={
                        "proposal_id": proposal.proposal_id,
                        "incident_id": incident.incident_id,
                        "machine_id": tel.machine_id,
                        "action_code": proposal.action_code,
                    },
                    confidence=0.98,
                )
            else:
                await self._execute_proposal(incident, proposal, operator_note="Autonomous execution (below HITL threshold)")

            created_or_updated.append(incident)

        # Always keep the OpenUSD Digital Twin sublayer synchronized
        self.usd_engine.sync(self.simulator.get_all_telemetry())
        if created_or_updated and self._on_state_change:
            await self._on_state_change()
        return created_or_updated

    async def handle_human_decision(
        self, proposal_id: str, approved: bool, operator_note: Optional[str] = None
    ) -> IncidentRecord:
        proposal = self._pending_proposals.pop(proposal_id, None)
        if proposal is None:
            raise KeyError(f"Proposal '{proposal_id}' not found or already resolved.")

        incident = self._incidents[proposal.incident_id]
        proposal.decided_at = utc_now()
        proposal.operator_note = operator_note or (
            "Approved by shift supervisor" if approved else "Rejected by shift supervisor"
        )

        if approved:
            proposal.approval_status = ApprovalStatus.APPROVED
            await self.bus.publish(
                correlation_id=incident.incident_id,
                sender="Human Operator (HITL Gate)",
                recipient=self.name,
                event_type="HITL_APPROVED",
                summary=f"Operator APPROVED '{proposal.action_title}' for {proposal.machine_id}.",
                nvidia_component="Human-in-the-Loop Governance",
                payload={"proposal_id": proposal.proposal_id, "note": proposal.operator_note},
                confidence=1.0,
            )
            await self._execute_proposal(incident, proposal, operator_note=proposal.operator_note)
        else:
            proposal.approval_status = ApprovalStatus.REJECTED
            incident.status = "REJECTED"
            incident.execution_result = f"Action rejected by operator: {proposal.operator_note}"
            incident.updated_at = utc_now()
            self._active_by_machine.pop(incident.machine_id, None)

            episodic_memory.record(
                machine_id=incident.machine_id,
                incident_id=incident.incident_id,
                failure_mode=incident.prediction.failure_mode if incident.prediction else "Unknown",
                action_taken=f"REJECTED:{proposal.action_code}",
                outcome="Operator declined intervention; continuing monitored operation",
                severity=incident.severity,
            )
            await self.bus.publish(
                correlation_id=incident.incident_id,
                sender=self.name,
                recipient="All Agents",
                event_type="ACTION_REJECTED",
                summary=f"Operator REJECTED '{proposal.action_title}' on {proposal.machine_id}.",
                nvidia_component=self.nvidia_component,
                payload={"proposal_id": proposal.proposal_id},
                confidence=1.0,
            )

        self.usd_engine.sync(self.simulator.get_all_telemetry())
        if self._on_state_change:
            await self._on_state_change()
        return incident

    async def _execute_proposal(
        self, incident: IncidentRecord, proposal: ActionProposal, operator_note: Optional[str]
    ) -> None:
        updated_tel = self.simulator.apply_plc_action(
            incident.machine_id, proposal.action_code
        )
        proposal.approval_status = ApprovalStatus.EXECUTED
        proposal.decided_at = proposal.decided_at or utc_now()
        proposal.operator_note = operator_note

        incident.status = "RESOLVED"
        incident.execution_result = (
            f"Executed PLC command {proposal.action_code} on {incident.machine_id}. "
            f"Asset status transitioned to {updated_tel.status.value} "
            f"(Temp={updated_tel.temperature_c}°C, Vib={updated_tel.vibration_mms} mm/s). "
            f"OpenUSD prim {incident.usd_prim_path} updated."
        )
        incident.updated_at = utc_now()
        self._active_by_machine.pop(incident.machine_id, None)

        episodic_memory.record(
            machine_id=incident.machine_id,
            incident_id=incident.incident_id,
            failure_mode=incident.prediction.failure_mode if incident.prediction else "Unknown",
            action_taken=proposal.action_code,
            outcome=f"Stabilized ({updated_tel.status.value}); est. saved ${proposal.estimated_cost_savings_usd:,.0f}",
            severity=incident.severity,
        )

        await self.bus.publish(
            correlation_id=incident.incident_id,
            sender=self.name,
            recipient="NVIDIA Omniverse OpenUSD Stage",
            event_type="ACTION_EXECUTED_USD_SYNCED",
            summary=(
                f"Executed {proposal.action_code} on {incident.machine_id} -> "
                f"status={updated_tel.status.value}; synced {incident.usd_prim_path}."
            ),
            nvidia_component=self.nvidia_component,
            payload={
                "machine_id": incident.machine_id,
                "action_code": proposal.action_code,
                "new_status": updated_tel.status.value,
                "usd_prim_path": incident.usd_prim_path,
                "usd_revision": self.usd_engine.revision,
            },
            confidence=0.99,
        )

    def get_incidents(self, limit: int = 30) -> List[IncidentRecord]:
        return [self._incidents[iid] for iid in list(self._incident_order)[:limit]]

    def get_pending_approvals(self) -> List[ActionProposal]:
        return list(self._pending_proposals.values())

    def clear_state(self) -> None:
        self._incidents.clear()
        self._incident_order.clear()
        self._active_by_machine.clear()
        self._pending_proposals.clear()
        self.bus.clear()
        episodic_memory.clear()
