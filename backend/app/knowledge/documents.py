from __future__ import annotations

from typing import Dict, List

INDUSTRIAL_KNOWLEDGE_DOCS: List[Dict[str, str]] = [
    {
        "doc_id": "SOP-CNC-401",
        "title": "CNC 5-Axis Spindle Thermal Runaway & Bearing Degradation Manual",
        "category": "OEM Maintenance Manual",
        "content": (
            "Spindle bearing operating temperature above 82C combined with vibration exceeding "
            "4.8 mm/s indicates inner-race micro-spalling or lubrication starvation in the ceramic "
            "hybrid spindle cartridge. Immediate corrective protocol: derate spindle RPM by 35%, "
            "engage auxiliary glycol cooling loop (DERATE_AND_COOL), and schedule spindle cartridge "
            "inspection within 4 operating hours to avoid catastrophic seizure costing $48,000."
        ),
    },
    {
        "doc_id": "SOP-ROB-219",
        "title": "6-Axis Welding Robot Servo Harmonic Drive & Torque Fault Guide",
        "category": "Safety & Robotics SOP",
        "content": (
            "Sudden current/power draw above 24 kW paired with joint vibration > 5.5 mm/s on "
            "6-axis articulated welding robots signals Axis-3 harmonic drive backlash or servo "
            "amplifier thermal fault. Under ISO-10218 robotic cell safety rules, immediately issue "
            "EMERGENCY_STOP_AND_REROUTE to halt cell motion, redirect upstream pallets to Line B, "
            "and require operator confirmation prior to servo brake lock."
        ),
    },
    {
        "doc_id": "SOP-AOI-112",
        "title": "Optical AOI Vision Inspection Camera Drift & Lighting Calibration SOP",
        "category": "Quality Assurance SOP",
        "content": (
            "When Automated Optical Inspection (AOI) defect rates climb above 4.5% without a "
            "corresponding mechanical vibration or temperature spike on upstream machining assets, "
            "the primary root cause is ring-light LED intensity decay or lens focus drift. Execute "
            "autonomous RECALIBRATE_OPTICS cycle using the golden reference wafer target (downtime "
            "under 2 minutes) before halting production."
        ),
    },
    {
        "doc_id": "SOP-OVN-305",
        "title": "Thermal Curing Oven Pressure Differential & Exhaust Valve Recovery",
        "category": "Process Engineering SOP",
        "content": (
            "A drop in thermal curing chamber pressure below 4.0 bar coupled with rising chamber "
            "temperature above 185C indicates an intake damper stall or heat-exchanger coolant "
            "starvation. Engage secondary bypass manifold (ENGAGE_COOLANT_BYPASS) to stabilize "
            "thermal gradient and prevent composite batch delamination across Line B."
        ),
    },
    {
        "doc_id": "SOP-PRS-508",
        "title": "Hydraulic Stamping Press Seal Fatigue & Pressure Oscillation FMEA",
        "category": "FMEA Failure Mode Table",
        "content": (
            "Hydraulic press ram pressure drop below 145 bar with elevated vibration > 4.5 mm/s "
            "correlates with main accumulator bladder fatigue or proportional valve spool sticking. "
            "Engage bypass accumulator and schedule preventive seal kit replacement during shift "
            "changeover to maintain OEE above 88%."
        ),
    },
    {
        "doc_id": "SOP-CNV-610",
        "title": "Line Conveyor VFD Drive Belt Slip & Motor Bearing Overcurrent Protocol",
        "category": "Maintenance SOP",
        "content": (
            "Conveyor drive motor temperature exceeding 75C with vibration > 4.0 mm/s indicates "
            "pulley misalignment or belt tension slip. Execute THROTTLE_CONVEYOR_AND_INSPECT to "
            "reduce line speed by 25%, preventing jam cascades across downstream robotic cells."
        ),
    },
    {
        "doc_id": "RULE-BIZ-001",
        "title": "Smart Factory Governance, SLA Impact & Human-in-the-Loop Policy",
        "category": "Business Rules & Governance",
        "content": (
            "All HIGH and CRITICAL severity interventions that alter line throughput, halt robots, "
            "or modify thermal/coolant valves MUST pass NeMo Guardrails policy checks and obtain "
            "explicit Human-in-the-Loop (HITL) operator approval. LOW and MEDIUM non-destructive "
            "calibrations (such as optical recalibration or preventive ticket scheduling) may "
            "execute autonomously with real-time OpenUSD digital twin audit logging."
        ),
    },
]
