from __future__ import annotations

import uuid
from typing import Dict, Optional

from app.agents.base import AgentEventBus, BaseAgent
from app.models import AnomalyReport, MachineStatus, MachineTelemetry, RiskSeverity
from app.simulation.factory_sim import MachineProfile


class MonitoringAgent(BaseAgent):
    """Agent 1: Monitoring Agent

    Continuously inspects real-time factory telemetry streams from OpenUSD-linked
    assets, computes multi-sensor z-scores and threshold deviations, and raises
    structured AnomalyReports whenever abnormal operating conditions occur.
    """

    name = "Monitoring Agent"
    nvidia_component = "NVIDIA NeMo + Omniverse Sensor Stream"

    def __init__(self, bus: AgentEventBus) -> None:
        super().__init__(bus)

    async def analyze(
        self,
        telemetry: MachineTelemetry,
        profile: MachineProfile,
        incident_id: str,
    ) -> Optional[AnomalyReport]:
        # Ignore machines already under controlled mitigation or emergency stop
        if telemetry.status in {
            MachineStatus.DERATED,
            MachineStatus.MAINTENANCE,
            MachineStatus.STOPPED,
        }:
            return None

        anomalous: Dict[str, Dict[str, float]] = {}
        z_scores: Dict[str, float] = {}
        max_severity = RiskSeverity.LOW

        # Temperature check
        temp_z = round((telemetry.temperature_c - profile.base_temp) / 4.5, 2)
        z_scores["temperature_c"] = temp_z
        if telemetry.temperature_c >= profile.temp_crit:
            anomalous["temperature_c"] = {
                "value": telemetry.temperature_c,
                "baseline": profile.base_temp,
                "threshold": profile.temp_crit,
            }
            max_severity = RiskSeverity.CRITICAL
        elif telemetry.temperature_c >= profile.temp_warn:
            anomalous["temperature_c"] = {
                "value": telemetry.temperature_c,
                "baseline": profile.base_temp,
                "threshold": profile.temp_warn,
            }
            max_severity = self._escalate(max_severity, RiskSeverity.HIGH)

        # Vibration check
        vib_z = round((telemetry.vibration_mms - profile.base_vib) / 0.55, 2)
        z_scores["vibration_mms"] = vib_z
        if telemetry.vibration_mms >= profile.vib_crit:
            anomalous["vibration_mms"] = {
                "value": telemetry.vibration_mms,
                "baseline": profile.base_vib,
                "threshold": profile.vib_crit,
            }
            max_severity = RiskSeverity.CRITICAL
        elif telemetry.vibration_mms >= profile.vib_warn:
            anomalous["vibration_mms"] = {
                "value": telemetry.vibration_mms,
                "baseline": profile.base_vib,
                "threshold": profile.vib_warn,
            }
            max_severity = self._escalate(max_severity, RiskSeverity.HIGH)

        # Power / Current draw check
        power_z = round((telemetry.power_kw - profile.base_power) / 1.8, 2)
        z_scores["power_kw"] = power_z
        if telemetry.power_kw >= profile.power_warn:
            anomalous["power_kw"] = {
                "value": telemetry.power_kw,
                "baseline": profile.base_power,
                "threshold": profile.power_warn,
            }
            max_severity = self._escalate(max_severity, RiskSeverity.HIGH)

        # Pressure drop check
        press_z = round((profile.base_pressure - telemetry.pressure_bar) / 0.6, 2)
        z_scores["pressure_bar"] = -press_z
        if telemetry.pressure_bar <= profile.pressure_min:
            anomalous["pressure_bar"] = {
                "value": telemetry.pressure_bar,
                "baseline": profile.base_pressure,
                "threshold": profile.pressure_min,
            }
            max_severity = self._escalate(max_severity, RiskSeverity.HIGH)

        # Optical / Quality defect rate check
        defect_z = round((telemetry.defect_rate_pct - profile.base_defect) / 0.6, 2)
        z_scores["defect_rate_pct"] = defect_z
        if telemetry.defect_rate_pct >= profile.defect_warn:
            anomalous["defect_rate_pct"] = {
                "value": telemetry.defect_rate_pct,
                "baseline": profile.base_defect,
                "threshold": profile.defect_warn,
            }
            max_severity = self._escalate(max_severity, RiskSeverity.MEDIUM)

        if not anomalous:
            return None

        metrics_desc = ", ".join(
            f"{k}={v['value']} (limit {v['threshold']})" for k, v in anomalous.items()
        )
        summary = (
            f"[{max_severity.value}] Abnormal telemetry on {telemetry.machine_id} "
            f"({telemetry.name}): {metrics_desc}."
        )

        report = AnomalyReport(
            anomaly_id=f"ANM-{uuid.uuid4().hex[:8].upper()}",
            incident_id=incident_id,
            machine_id=telemetry.machine_id,
            machine_name=telemetry.name,
            usd_prim_path=telemetry.usd_prim_path,
            severity=max_severity,
            anomalous_metrics=anomalous,
            z_scores=z_scores,
            summary=summary,
        )

        await self.bus.publish(
            correlation_id=incident_id,
            sender=self.name,
            recipient="Predictive Intelligence Agent",
            event_type="ANOMALY_DETECTED",
            summary=summary,
            nvidia_component=self.nvidia_component,
            payload={
                "machine_id": telemetry.machine_id,
                "usd_prim_path": telemetry.usd_prim_path,
                "severity": max_severity.value,
                "anomalous_metrics": anomalous,
                "z_scores": z_scores,
            },
            confidence=0.96,
        )
        return report

    @staticmethod
    def _escalate(current: RiskSeverity, candidate: RiskSeverity) -> RiskSeverity:
        order = {
            RiskSeverity.LOW: 1,
            RiskSeverity.MEDIUM: 2,
            RiskSeverity.HIGH: 3,
            RiskSeverity.CRITICAL: 4,
        }
        return candidate if order[candidate] > order[current] else current
