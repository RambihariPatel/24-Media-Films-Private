from __future__ import annotations

import math
import random
from collections import deque
from dataclasses import dataclass, field
from typing import Deque, Dict, List, Optional

from app.models import MachineStatus, MachineTelemetry, utc_now


@dataclass
class MachineProfile:
    machine_id: str
    name: str
    line: str
    machine_type: str
    usd_prim_path: str
    position: List[float]
    base_temp: float
    base_vib: float
    base_power: float
    base_rpm: float
    base_pressure: float
    base_defect: float
    temp_warn: float
    temp_crit: float
    vib_warn: float
    vib_crit: float
    power_warn: float
    pressure_min: float
    defect_warn: float


MACHINE_PROFILES: List[MachineProfile] = [
    MachineProfile(
        machine_id="CNC-01",
        name="5-Axis CNC Milling Center",
        line="Line A",
        machine_type="cnc_mill",
        usd_prim_path="/World/SmartFactory/LineA/CNC_Mill_01",
        position=[-5.5, 0.0, -3.2],
        base_temp=58.0,
        base_vib=1.9,
        base_power=16.5,
        base_rpm=8400.0,
        base_pressure=6.2,
        base_defect=0.6,
        temp_warn=78.0,
        temp_crit=92.0,
        vib_warn=4.5,
        vib_crit=6.5,
        power_warn=23.0,
        pressure_min=4.5,
        defect_warn=3.5,
    ),
    MachineProfile(
        machine_id="ROB-01",
        name="6-Axis Articulated Welding Robot",
        line="Line A",
        machine_type="robot_arm",
        usd_prim_path="/World/SmartFactory/LineA/Welding_Robot_01",
        position=[0.0, 0.0, -3.2],
        base_temp=52.0,
        base_vib=1.6,
        base_power=14.0,
        base_rpm=120.0,
        base_pressure=5.8,
        base_defect=0.5,
        temp_warn=74.0,
        temp_crit=88.0,
        vib_warn=4.2,
        vib_crit=5.8,
        power_warn=22.0,
        pressure_min=4.5,
        defect_warn=3.5,
    ),
    MachineProfile(
        machine_id="AOI-01",
        name="Optical AOI Vision Scanner",
        line="Line A",
        machine_type="aoi_scanner",
        usd_prim_path="/World/SmartFactory/LineA/AOI_Scanner_01",
        position=[5.5, 0.0, -3.2],
        base_temp=41.0,
        base_vib=0.7,
        base_power=4.2,
        base_rpm=0.0,
        base_pressure=5.0,
        base_defect=0.9,
        temp_warn=60.0,
        temp_crit=72.0,
        vib_warn=2.5,
        vib_crit=4.0,
        power_warn=8.0,
        pressure_min=4.0,
        defect_warn=4.2,
    ),
    MachineProfile(
        machine_id="PRS-01",
        name="Hydraulic Stamping Press",
        line="Line B",
        machine_type="hydraulic_press",
        usd_prim_path="/World/SmartFactory/LineB/Hydraulic_Press_01",
        position=[-5.5, 0.0, 3.2],
        base_temp=63.0,
        base_vib=2.4,
        base_power=28.0,
        base_rpm=48.0,
        base_pressure=175.0,
        base_defect=0.7,
        temp_warn=82.0,
        temp_crit=95.0,
        vib_warn=4.5,
        vib_crit=6.5,
        power_warn=36.0,
        pressure_min=145.0,
        defect_warn=3.5,
    ),
    MachineProfile(
        machine_id="OVN-01",
        name="Thermal Curing Oven",
        line="Line B",
        machine_type="thermal_oven",
        usd_prim_path="/World/SmartFactory/LineB/Thermal_Oven_01",
        position=[0.0, 0.0, 3.2],
        base_temp=162.0,
        base_vib=0.9,
        base_power=34.0,
        base_rpm=1800.0,
        base_pressure=5.4,
        base_defect=0.8,
        temp_warn=185.0,
        temp_crit=205.0,
        vib_warn=3.2,
        vib_crit=5.0,
        power_warn=44.0,
        pressure_min=4.0,
        defect_warn=3.5,
    ),
    MachineProfile(
        machine_id="CNV-01",
        name="Smart Conveyor Drive Unit",
        line="Line B",
        machine_type="conveyor_drive",
        usd_prim_path="/World/SmartFactory/LineB/Conveyor_Drive_01",
        position=[5.5, 0.0, 3.2],
        base_temp=48.0,
        base_vib=1.5,
        base_power=9.5,
        base_rpm=1450.0,
        base_pressure=5.2,
        base_defect=0.4,
        temp_warn=72.0,
        temp_crit=85.0,
        vib_warn=3.8,
        vib_crit=5.5,
        power_warn=15.0,
        pressure_min=4.0,
        defect_warn=3.0,
    ),
]


SCENARIO_CATALOG: Dict[str, Dict[str, object]] = {
    "cnc_spindle_overheat": {
        "label": "CNC Spindle Overheating & Bearing Wear",
        "target_machines": ["CNC-01"],
        "description": "Simulates ceramic spindle bearing micro-spalling with thermal runaway (96°C) and severe vibration (6.9 mm/s).",
    },
    "robot_servo_spike": {
        "label": "Welding Robot Servo Spike & Backlash",
        "target_machines": ["ROB-01"],
        "description": "Simulates Axis-3 harmonic drive torque overload (27.5 kW) and violent vibration requiring ISO-10218 emergency stop.",
    },
    "aoi_defect_surge": {
        "label": "AOI Vision Defect Rate Surge",
        "target_machines": ["AOI-01"],
        "description": "Simulates optical lighting drift causing defect rate spike to 7.4% (autonomous calibration eligible).",
    },
    "oven_pressure_drop": {
        "label": "Thermal Oven Pressure Drop & Overtemp",
        "target_machines": ["OVN-01"],
        "description": "Simulates exhaust valve stall dropping pressure to 3.1 bar while chamber climbs to 198°C.",
    },
    "line_a_cascade": {
        "label": "Compound Multi-Machine Cascade (Line A)",
        "target_machines": ["CNC-01", "ROB-01"],
        "description": "Advanced scenario: simultaneous CNC thermal fault + Welding Robot servo spike requiring coordinated multi-agent triage.",
    },
}


@dataclass
class MachineRuntime:
    profile: MachineProfile
    telemetry: MachineTelemetry
    history: Deque[Dict[str, float | str]] = field(default_factory=lambda: deque(maxlen=40))
    fault_mode: Optional[str] = None
    mitigation_mode: Optional[str] = None
    mitigation_ticks: int = 0


class SmartFactorySimulator:
    """Simulates a 2-line, 6-asset smart factory with physics-informed telemetry,
    fault injection scenarios, and PLC corrective action execution.
    """

    def __init__(self) -> None:
        self._tick_count = 0
        self._runtimes: Dict[str, MachineRuntime] = {}
        self.reset()

    def reset(self) -> None:
        self._tick_count = 0
        self._runtimes.clear()
        for prof in MACHINE_PROFILES:
            tel = MachineTelemetry(
                machine_id=prof.machine_id,
                name=prof.name,
                line=prof.line,
                machine_type=prof.machine_type,
                usd_prim_path=prof.usd_prim_path,
                position=list(prof.position),
                status=MachineStatus.HEALTHY,
                temperature_c=prof.base_temp,
                vibration_mms=prof.base_vib,
                power_kw=prof.base_power,
                rpm=prof.base_rpm,
                pressure_bar=prof.base_pressure,
                defect_rate_pct=prof.base_defect,
                health_score=98.0,
            )
            rt = MachineRuntime(profile=prof, telemetry=tel)
            rt.history.append(self._history_point(tel))
            self._runtimes[prof.machine_id] = rt

    @staticmethod
    def _history_point(tel: MachineTelemetry) -> Dict[str, float | str]:
        return {
            "t": tel.timestamp,
            "temp": tel.temperature_c,
            "vib": tel.vibration_mms,
            "power": tel.power_kw,
            "health": tel.health_score,
            "defect": tel.defect_rate_pct,
        }

    def get_profile(self, machine_id: str) -> MachineProfile:
        return self._runtimes[machine_id].profile

    def get_all_telemetry(self) -> List[MachineTelemetry]:
        return [rt.telemetry for rt in self._runtimes.values()]

    def get_telemetry(self, machine_id: str) -> MachineTelemetry:
        return self._runtimes[machine_id].telemetry

    def get_history(self, machine_id: str) -> List[Dict[str, float | str]]:
        return list(self._runtimes[machine_id].history)

    def step(self) -> List[MachineTelemetry]:
        self._tick_count += 1
        phase = self._tick_count * 0.45

        for rt in self._runtimes.values():
            p = rt.profile
            wave = math.sin(phase + hash(p.machine_id) % 7)

            # Target baselines
            target_temp = p.base_temp + wave * 1.4 + random.uniform(-0.8, 0.8)
            target_vib = max(0.2, p.base_vib + wave * 0.15 + random.uniform(-0.1, 0.1))
            target_power = max(0.5, p.base_power + wave * 0.5 + random.uniform(-0.3, 0.3))
            target_rpm = p.base_rpm * (1.0 + wave * 0.01)
            target_pressure = p.base_pressure + wave * 0.15 + random.uniform(-0.1, 0.1)
            target_defect = max(0.1, p.base_defect + random.uniform(-0.15, 0.2))

            status = MachineStatus.HEALTHY
            health = 97.5 - abs(wave) * 1.5

            # Apply active fault dynamics
            if rt.fault_mode == "cnc_spindle_overheat":
                target_temp = 96.5 + random.uniform(-1.5, 2.5)
                target_vib = 6.9 + random.uniform(-0.3, 0.5)
                target_power = 24.8 + random.uniform(-0.5, 0.8)
                target_defect = 4.1 + random.uniform(-0.2, 0.4)
                status = MachineStatus.CRITICAL
                health = 29.0
            elif rt.fault_mode == "robot_servo_spike":
                target_temp = 89.2 + random.uniform(-1.0, 2.0)
                target_vib = 6.4 + random.uniform(-0.2, 0.4)
                target_power = 27.6 + random.uniform(-0.6, 1.0)
                status = MachineStatus.CRITICAL
                health = 24.0
            elif rt.fault_mode == "aoi_defect_surge":
                target_defect = 7.4 + random.uniform(-0.4, 0.6)
                target_temp = p.base_temp + 3.0
                status = MachineStatus.WARNING
                health = 68.0
            elif rt.fault_mode == "oven_pressure_drop":
                target_temp = 198.5 + random.uniform(-1.5, 2.5)
                target_pressure = 3.1 + random.uniform(-0.15, 0.15)
                target_power = 45.2 + random.uniform(-0.6, 0.8)
                status = MachineStatus.CRITICAL
                health = 34.0
            elif rt.fault_mode == "press_seal_fatigue":
                target_pressure = 132.0 + random.uniform(-2.0, 2.0)
                target_vib = 5.4 + random.uniform(-0.2, 0.3)
                status = MachineStatus.WARNING
                health = 52.0
            elif rt.fault_mode == "conveyor_belt_slip":
                target_temp = 79.5 + random.uniform(-1.0, 1.5)
                target_vib = 4.8 + random.uniform(-0.2, 0.3)
                target_power = 16.4 + random.uniform(-0.3, 0.5)
                status = MachineStatus.WARNING
                health = 58.0

            # Apply active mitigation / PLC corrective action dynamics
            if rt.mitigation_mode:
                rt.mitigation_ticks += 1
                if rt.mitigation_mode == "DERATE_AND_COOL":
                    target_temp = p.base_temp + 6.0 + random.uniform(-0.8, 0.8)
                    target_vib = p.base_vib + 0.4
                    target_rpm = p.base_rpm * 0.65
                    target_power = p.base_power * 0.72
                    status = MachineStatus.DERATED
                    health = 84.0
                elif rt.mitigation_mode == "EMERGENCY_STOP_AND_REROUTE":
                    target_temp = max(35.0, p.base_temp - 8.0)
                    target_vib = 0.05
                    target_rpm = 0.0
                    target_power = 0.8
                    status = MachineStatus.STOPPED
                    health = 78.0
                elif rt.mitigation_mode == "RECALIBRATE_OPTICS":
                    target_defect = p.base_defect
                    status = MachineStatus.HEALTHY
                    health = 97.0
                    if rt.mitigation_ticks >= 3:
                        rt.mitigation_mode = None
                        rt.telemetry.active_action = None
                elif rt.mitigation_mode == "ENGAGE_COOLANT_BYPASS":
                    target_temp = p.base_temp + 5.0
                    target_pressure = p.base_pressure - 0.15
                    status = MachineStatus.DERATED
                    health = 86.0
                elif rt.mitigation_mode == "THROTTLE_CONVEYOR_AND_INSPECT":
                    target_rpm = p.base_rpm * 0.75
                    target_temp = p.base_temp + 4.0
                    target_vib = p.base_vib + 0.3
                    status = MachineStatus.DERATED
                    health = 85.0
                elif rt.mitigation_mode == "SCHEDULE_PREVENTIVE_MAINTENANCE":
                    status = MachineStatus.MAINTENANCE
                    health = 88.0

            prev = rt.telemetry
            # Smooth transition for realistic sensor curves
            alpha = 0.55 if (rt.fault_mode or rt.mitigation_mode) else 0.4
            tel = MachineTelemetry(
                machine_id=p.machine_id,
                name=p.name,
                line=p.line,
                machine_type=p.machine_type,
                usd_prim_path=p.usd_prim_path,
                position=list(p.position),
                status=status,
                temperature_c=round(prev.temperature_c * (1 - alpha) + target_temp * alpha, 2),
                vibration_mms=round(prev.vibration_mms * (1 - alpha) + target_vib * alpha, 2),
                power_kw=round(prev.power_kw * (1 - alpha) + target_power * alpha, 2),
                rpm=round(prev.rpm * (1 - alpha) + target_rpm * alpha, 1),
                pressure_bar=round(prev.pressure_bar * (1 - alpha) + target_pressure * alpha, 2),
                defect_rate_pct=round(prev.defect_rate_pct * (1 - alpha) + target_defect * alpha, 2),
                health_score=round(prev.health_score * (1 - alpha) + health * alpha, 1),
                active_fault=rt.fault_mode,
                active_action=rt.mitigation_mode,
                timestamp=utc_now(),
            )
            rt.telemetry = tel
            rt.history.append(self._history_point(tel))

        return self.get_all_telemetry()

    def inject_scenario(
        self, scenario: str, machine_id: Optional[str] = None
    ) -> List[MachineTelemetry]:
        """Inject a realistic abnormal operating condition immediately."""
        affected: List[str] = []

        if scenario == "line_a_cascade":
            self._apply_fault("CNC-01", "cnc_spindle_overheat")
            self._apply_fault("ROB-01", "robot_servo_spike")
            affected = ["CNC-01", "ROB-01"]
        elif scenario == "cnc_spindle_overheat":
            mid = machine_id or "CNC-01"
            self._apply_fault(mid, "cnc_spindle_overheat")
            affected = [mid]
        elif scenario == "robot_servo_spike":
            mid = machine_id or "ROB-01"
            self._apply_fault(mid, "robot_servo_spike")
            affected = [mid]
        elif scenario == "aoi_defect_surge":
            mid = machine_id or "AOI-01"
            self._apply_fault(mid, "aoi_defect_surge")
            affected = [mid]
        elif scenario == "oven_pressure_drop":
            mid = machine_id or "OVN-01"
            self._apply_fault(mid, "oven_pressure_drop")
            affected = [mid]
        elif scenario == "press_seal_fatigue":
            mid = machine_id or "PRS-01"
            self._apply_fault(mid, "press_seal_fatigue")
            affected = [mid]
        elif scenario == "conveyor_belt_slip":
            mid = machine_id or "CNV-01"
            self._apply_fault(mid, "conveyor_belt_slip")
            affected = [mid]
        else:
            mid = machine_id or "CNC-01"
            self._apply_fault(mid, "cnc_spindle_overheat")
            affected = [mid]

        # Run two simulation steps so the fault readings jump cleanly past thresholds immediately
        self.step()
        self.step()
        return [self._runtimes[m].telemetry for m in affected]

    def _apply_fault(self, machine_id: str, fault_mode: str) -> None:
        rt = self._runtimes[machine_id]
        rt.fault_mode = fault_mode
        rt.mitigation_mode = None
        rt.mitigation_ticks = 0

    def apply_plc_action(self, machine_id: str, action_code: str) -> MachineTelemetry:
        """Executes an approved PLC corrective action on the simulated factory asset."""
        rt = self._runtimes[machine_id]
        rt.fault_mode = None
        rt.mitigation_mode = action_code
        rt.mitigation_ticks = 0
        self.step()
        self.step()
        return rt.telemetry

    def restore_machine(self, machine_id: str) -> MachineTelemetry:
        rt = self._runtimes[machine_id]
        rt.fault_mode = None
        rt.mitigation_mode = None
        rt.mitigation_ticks = 0
        self.step()
        self.step()
        return rt.telemetry


factory_sim = SmartFactorySimulator()
