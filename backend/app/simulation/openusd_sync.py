from __future__ import annotations

from pathlib import Path
from typing import Dict, List, Tuple

from app.config import settings
from app.models import MachineStatus, MachineTelemetry, utc_now

STATUS_COLORS: Dict[MachineStatus, Tuple[float, float, float]] = {
    MachineStatus.HEALTHY: (0.06, 0.78, 0.45),     # Emerald Green
    MachineStatus.WARNING: (0.96, 0.65, 0.08),     # Amber Warning
    MachineStatus.CRITICAL: (0.95, 0.16, 0.22),    # Crimson Critical
    MachineStatus.DERATED: (0.05, 0.68, 0.92),     # Cyan Derated / Controlled
    MachineStatus.MAINTENANCE: (0.62, 0.38, 0.95), # Violet Maintenance
    MachineStatus.STOPPED: (0.45, 0.52, 0.62),     # Slate Emergency Stop
}


class OpenUSDSyncEngine:
    """Generates and synchronizes a standards-compliant OpenUSD (.usda) live delta sublayer.

    This layer can be directly sublayered on top of `smart_factory_base.usda` inside
    NVIDIA Omniverse USD Composer or Isaac Sim, updating custom industrial telemetry
    attributes, emissive alert colors, and active orchestration directives in real time.
    """

    def __init__(self, output_path: Path | None = None) -> None:
        self.output_path = output_path or settings.openusd_live_path
        self.latest_usda: str = ""
        self.revision: int = 0

    def sync(self, telemetry_list: List[MachineTelemetry]) -> str:
        self.revision += 1
        timestamp = utc_now()

        line_a_prims: List[str] = []
        line_b_prims: List[str] = []

        for tel in telemetry_list:
            prim_name = tel.usd_prim_path.rsplit("/", 1)[-1]
            r, g, b = STATUS_COLORS.get(tel.status, (0.5, 0.5, 0.5))
            alert_intensity = (
                2.5
                if tel.status == MachineStatus.CRITICAL
                else (1.2 if tel.status == MachineStatus.WARNING else 0.15)
            )
            fault_str = tel.active_fault or "NONE"
            action_str = tel.active_action or "NOMINAL_OPERATION"

            block = (
                f'            over "{prim_name}" (\n'
                f'                doc = "Live AI Orchestrator state for {tel.machine_id} ({tel.name})"\n'
                f"            )\n"
                f"            {{\n"
                f'                custom string factory:machineId = "{tel.machine_id}"\n'
                f'                custom string factory:status = "{tel.status.value}"\n'
                f'                custom string factory:activeFault = "{fault_str}"\n'
                f'                custom string factory:activeAction = "{action_str}"\n'
                f"                custom float factory:temperatureC = {tel.temperature_c:.2f}\n"
                f"                custom float factory:vibrationMms = {tel.vibration_mms:.2f}\n"
                f"                custom float factory:powerKw = {tel.power_kw:.2f}\n"
                f"                custom float factory:rpm = {tel.rpm:.1f}\n"
                f"                custom float factory:pressureBar = {tel.pressure_bar:.2f}\n"
                f"                custom float factory:defectRatePct = {tel.defect_rate_pct:.2f}\n"
                f"                custom float factory:healthScore = {tel.health_score:.1f}\n"
                f"                custom float factory:alertBeaconIntensity = {alert_intensity:.2f}\n"
                f"                color3f[] primvars:displayColor = [({r:.2f}, {g:.2f}, {b:.2f})]\n"
                f"            }}"
            )
            if "/LineA/" in tel.usd_prim_path:
                line_a_prims.append(block)
            else:
                line_b_prims.append(block)

        usda = (
            "#usda 1.0\n"
            "(\n"
            '    doc = "OmniForge AI Live Digital Twin State Sublayer (NVIDIA Omniverse OpenUSD)"\n'
            '    defaultPrim = "World"\n'
            '    upAxis = "Y"\n'
            "    metersPerUnit = 1.0\n"
            "    customLayerData = {\n"
            f'        string orchestrator = "OmniForge-Agentic-Orchestrator-v1"\n'
            f"        int revision = {self.revision}\n"
            f'        string updatedAt = "{timestamp}"\n'
            "    }\n"
            ")\n\n"
            'over "World"\n'
            "{\n"
            '    over "SmartFactory"\n'
            "    {\n"
            '        over "LineA"\n'
            "        {\n"
            + "\n\n".join(line_a_prims)
            + "\n        }\n\n"
            '        over "LineB"\n'
            "        {\n"
            + "\n\n".join(line_b_prims)
            + "\n        }\n"
            "    }\n"
            "}\n"
        )

        self.latest_usda = usda
        try:
            self.output_path.parent.mkdir(parents=True, exist_ok=True)
            self.output_path.write_text(usda, encoding="utf-8")
        except OSError:
            # Non-fatal if filesystem is read-only during tests
            pass
        return usda


openusd_sync = OpenUSDSyncEngine()
