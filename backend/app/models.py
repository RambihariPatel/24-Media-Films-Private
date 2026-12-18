from __future__ import annotations

from datetime import datetime, timezone
from enum import Enum
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


class MachineStatus(str, Enum):
    HEALTHY = "HEALTHY"
    WARNING = "WARNING"
    CRITICAL = "CRITICAL"
    DERATED = "DERATED"
    MAINTENANCE = "MAINTENANCE"
    STOPPED = "STOPPED"


class RiskSeverity(str, Enum):
    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"
    CRITICAL = "CRITICAL"


class ApprovalStatus(str, Enum):
    AUTO_APPROVED = "AUTO_APPROVED"
    PENDING_APPROVAL = "PENDING_APPROVAL"
    APPROVED = "APPROVED"
    REJECTED = "REJECTED"
    EXECUTED = "EXECUTED"


class MachineTelemetry(BaseModel):
    machine_id: str
    name: str
    line: str
    machine_type: str
    usd_prim_path: str
    position: List[float]  # [x, y, z] in OpenUSD / 3D stage coordinates
    status: MachineStatus = MachineStatus.HEALTHY
    temperature_c: float
    vibration_mms: float
    power_kw: float
    rpm: float
    pressure_bar: float
    defect_rate_pct: float
    health_score: float = Field(ge=0.0, le=100.0)
    active_fault: Optional[str] = None
    active_action: Optional[str] = None
    timestamp: str = Field(default_factory=utc_now)


class AnomalyReport(BaseModel):
    anomaly_id: str
    incident_id: str
    machine_id: str
    machine_name: str
    usd_prim_path: str
    severity: RiskSeverity
    anomalous_metrics: Dict[str, Dict[str, float]]
    z_scores: Dict[str, float]
    summary: str
    detected_at: str = Field(default_factory=utc_now)


class KnowledgeCitation(BaseModel):
    doc_id: str
    title: str
    category: str
    snippet: str
    similarity_score: float


class PredictiveAssessment(BaseModel):
    incident_id: str
    machine_id: str
    failure_mode: str
    failure_probability: float = Field(ge=0.0, le=1.0)
    estimated_rul_hours: float
    root_cause_hypothesis: str
    recurring_pattern_detected: bool = False
    historical_occurrences: int = 0
    maintenance_recommendation: str
    citations: List[KnowledgeCitation] = Field(default_factory=list)
    inference_provider: str = "deterministic-fallback"
    created_at: str = Field(default_factory=utc_now)


class ActionProposal(BaseModel):
    proposal_id: str
    incident_id: str
    machine_id: str
    machine_name: str
    usd_prim_path: str
    action_code: str
    action_title: str
    description: str
    severity: RiskSeverity
    requires_human_approval: bool
    approval_status: ApprovalStatus
    business_rules_triggered: List[str] = Field(default_factory=list)
    guardrail_checks: List[str] = Field(default_factory=list)
    estimated_downtime_min: float
    estimated_cost_savings_usd: float
    reasoning: str
    inference_provider: str = "deterministic-fallback"
    created_at: str = Field(default_factory=utc_now)
    decided_at: Optional[str] = None
    operator_note: Optional[str] = None


class AgentMessage(BaseModel):
    message_id: str
    correlation_id: str
    sender: str
    recipient: str
    event_type: str
    summary: str
    payload: Dict[str, Any] = Field(default_factory=dict)
    confidence: float = 0.92
    nvidia_component: str
    timestamp: str = Field(default_factory=utc_now)


class MemoryEntry(BaseModel):
    memory_id: str
    machine_id: str
    incident_id: str
    failure_mode: str
    action_taken: str
    outcome: str
    severity: RiskSeverity
    timestamp: str = Field(default_factory=utc_now)


class IncidentRecord(BaseModel):
    incident_id: str
    machine_id: str
    machine_name: str
    usd_prim_path: str
    status: str  # OPEN, AWAITING_APPROVAL, RESOLVED, REJECTED
    severity: RiskSeverity
    anomaly: Optional[AnomalyReport] = None
    prediction: Optional[PredictiveAssessment] = None
    proposal: Optional[ActionProposal] = None
    execution_result: Optional[str] = None
    created_at: str = Field(default_factory=utc_now)
    updated_at: str = Field(default_factory=utc_now)


class FaultInjectionRequest(BaseModel):
    scenario: str
    machine_id: Optional[str] = None


class ApprovalDecisionRequest(BaseModel):
    approved: bool
    operator_note: Optional[str] = None
