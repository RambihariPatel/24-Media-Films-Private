/**
 * Browser-Embedded 4-Agent Orchestrator & OpenUSD Engine (Edge Demo Mode)
 *
 * Automatically activates ONLY when the app is opened on a static host such as
 * GitHub Pages where no FastAPI backend is listening at /api. Mirrors the exact
 * 6-asset smart factory simulator, 4-agent pipeline, RAG SOP retrieval, episodic
 * memory escalation, NeMo Guardrails HITL gate, and live OpenUSD (.usda) layer.
 */

const PROFILES = [
  {
    machine_id: 'CNC-01',
    name: '5-Axis CNC Milling Center',
    line: 'Line A',
    machine_type: 'cnc_mill',
    usd_prim_path: '/World/SmartFactory/LineA/CNC_Mill_01',
    position: [-5.5, 0.0, -3.2],
    base_temp: 58.0,
    base_vib: 1.9,
    base_power: 16.5,
    base_rpm: 8400.0,
    base_pressure: 6.2,
    base_defect: 0.6,
    temp_warn: 78.0,
    temp_crit: 92.0,
    vib_warn: 4.5,
    vib_crit: 6.5,
    power_warn: 23.0,
    pressure_min: 4.5,
    defect_warn: 3.5,
  },
  {
    machine_id: 'ROB-01',
    name: '6-Axis Articulated Welding Robot',
    line: 'Line A',
    machine_type: 'robot_arm',
    usd_prim_path: '/World/SmartFactory/LineA/Welding_Robot_01',
    position: [0.0, 0.0, -3.2],
    base_temp: 52.0,
    base_vib: 1.6,
    base_power: 14.0,
    base_rpm: 120.0,
    base_pressure: 5.8,
    base_defect: 0.5,
    temp_warn: 74.0,
    temp_crit: 88.0,
    vib_warn: 4.2,
    vib_crit: 5.8,
    power_warn: 22.0,
    pressure_min: 4.5,
    defect_warn: 3.5,
  },
  {
    machine_id: 'AOI-01',
    name: 'Optical AOI Vision Scanner',
    line: 'Line A',
    machine_type: 'aoi_scanner',
    usd_prim_path: '/World/SmartFactory/LineA/AOI_Scanner_01',
    position: [5.5, 0.0, -3.2],
    base_temp: 41.0,
    base_vib: 0.7,
    base_power: 4.2,
    base_rpm: 0.0,
    base_pressure: 5.0,
    base_defect: 0.9,
    temp_warn: 60.0,
    temp_crit: 72.0,
    vib_warn: 2.5,
    vib_crit: 4.0,
    power_warn: 8.0,
    pressure_min: 4.0,
    defect_warn: 4.2,
  },
  {
    machine_id: 'PRS-01',
    name: 'Hydraulic Stamping Press',
    line: 'Line B',
    machine_type: 'hydraulic_press',
    usd_prim_path: '/World/SmartFactory/LineB/Hydraulic_Press_01',
    position: [-5.5, 0.0, 3.2],
    base_temp: 63.0,
    base_vib: 2.4,
    base_power: 28.0,
    base_rpm: 48.0,
    base_pressure: 175.0,
    base_defect: 0.7,
    temp_warn: 82.0,
    temp_crit: 95.0,
    vib_warn: 4.5,
    vib_crit: 6.5,
    power_warn: 36.0,
    pressure_min: 145.0,
    defect_warn: 3.5,
  },
  {
    machine_id: 'OVN-01',
    name: 'Thermal Curing Oven',
    line: 'Line B',
    machine_type: 'thermal_oven',
    usd_prim_path: '/World/SmartFactory/LineB/Thermal_Oven_01',
    position: [0.0, 0.0, 3.2],
    base_temp: 162.0,
    base_vib: 0.9,
    base_power: 34.0,
    base_rpm: 1800.0,
    base_pressure: 5.4,
    base_defect: 0.8,
    temp_warn: 185.0,
    temp_crit: 205.0,
    vib_warn: 3.2,
    vib_crit: 5.0,
    power_warn: 44.0,
    pressure_min: 4.0,
    defect_warn: 3.5,
  },
  {
    machine_id: 'CNV-01',
    name: 'Smart Conveyor Drive Unit',
    line: 'Line B',
    machine_type: 'conveyor_drive',
    usd_prim_path: '/World/SmartFactory/LineB/Conveyor_Drive_01',
    position: [5.5, 0.0, 3.2],
    base_temp: 48.0,
    base_vib: 1.5,
    base_power: 9.5,
    base_rpm: 1450.0,
    base_pressure: 5.2,
    base_defect: 0.4,
    temp_warn: 72.0,
    temp_crit: 85.0,
    vib_warn: 3.8,
    vib_crit: 5.5,
    power_warn: 15.0,
    pressure_min: 4.0,
    defect_warn: 3.0,
  },
];

const RAG_DOCS = {
  cnc_mill: [
    {
      doc_id: 'SOP-CNC-401',
      title: 'CNC 5-Axis Spindle Thermal Runaway & Bearing Degradation Manual',
      category: 'OEM Maintenance Manual',
      snippet:
        'Spindle bearing temperature >82C combined with vibration >4.8 mm/s indicates ceramic bearing micro-spalling. Derate spindle RPM 35%, engage auxiliary glycol cooling (DERATE_AND_COOL), and schedule cartridge swap within 4h.',
      similarity_score: 0.94,
    },
    {
      doc_id: 'RULE-BIZ-001',
      title: 'Smart Factory Governance, SLA Impact & Human-in-the-Loop Policy',
      category: 'Business Rules & Governance',
      snippet:
        'All HIGH and CRITICAL interventions altering line throughput or thermal valves MUST pass NeMo Guardrails and obtain explicit Human-in-the-Loop (HITL) sign-off.',
      similarity_score: 0.82,
    },
  ],
  robot_arm: [
    {
      doc_id: 'SOP-ROB-219',
      title: '6-Axis Welding Robot Servo Harmonic Drive & Torque Fault Guide',
      category: 'Safety & Robotics SOP',
      snippet:
        'Power draw >24 kW paired with joint vibration >5.5 mm/s signals Axis-3 harmonic drive backlash. Under ISO-10218, issue EMERGENCY_STOP_AND_REROUTE and require operator confirmation.',
      similarity_score: 0.96,
    },
    {
      doc_id: 'RULE-BIZ-001',
      title: 'Smart Factory Governance, SLA Impact & Human-in-the-Loop Policy',
      category: 'Business Rules & Governance',
      snippet:
        'Critical robotic cell halts require human operator approval and real-time OpenUSD digital twin logging.',
      similarity_score: 0.84,
    },
  ],
  aoi_scanner: [
    {
      doc_id: 'SOP-AOI-112',
      title: 'Optical AOI Vision Inspection Camera Drift & Lighting Calibration SOP',
      category: 'Quality Assurance SOP',
      snippet:
        'AOI defect rates >4.5% without upstream mechanical vibration indicate LED ring-light decay or focus drift. Execute autonomous RECALIBRATE_OPTICS cycle (<2 min).',
      similarity_score: 0.93,
    },
  ],
  thermal_oven: [
    {
      doc_id: 'SOP-OVN-305',
      title: 'Thermal Curing Oven Pressure Differential & Exhaust Valve Recovery',
      category: 'Process Engineering SOP',
      snippet:
        'Chamber pressure <4.0 bar with temperature >185C indicates exhaust damper stall. Engage secondary coolant bypass manifold (ENGAGE_COOLANT_BYPASS) to prevent batch delamination.',
      similarity_score: 0.95,
    },
  ],
};

const STATUS_COLORS = {
  HEALTHY: [0.06, 0.78, 0.45],
  WARNING: [0.96, 0.65, 0.08],
  CRITICAL: [0.95, 0.16, 0.22],
  DERATED: [0.05, 0.68, 0.92],
  MAINTENANCE: [0.62, 0.38, 0.95],
  STOPPED: [0.45, 0.52, 0.62],
};

const rand = (min, max) => min + Math.random() * (max - min);
const uid = (prefix) =>
  `${prefix}-${Math.random().toString(16).slice(2, 8).toUpperCase()}`;

class EdgeOrchestrator {
  constructor() {
    this.listeners = new Set();
    this.timer = null;
    this.reset();
  }

  reset() {
    this.tickCount = 0;
    this.usdRevision = 0;
    this.simPaused = false;
    this.incidents = [];
    this.pendingApprovals = [];
    this.messages = [];
    this.memory = [];
    this.activeByMachine = new Set();
    this.runtimes = {};

    for (const p of PROFILES) {
      const tel = {
        machine_id: p.machine_id,
        name: p.name,
        line: p.line,
        machine_type: p.machine_type,
        usd_prim_path: p.usd_prim_path,
        position: [...p.position],
        status: 'HEALTHY',
        temperature_c: p.base_temp,
        vibration_mms: p.base_vib,
        power_kw: p.base_power,
        rpm: p.base_rpm,
        pressure_bar: p.base_pressure,
        defect_rate_pct: p.base_defect,
        health_score: 98.0,
        active_fault: null,
        active_action: null,
        timestamp: new Date().toISOString(),
      };
      this.runtimes[p.machine_id] = {
        profile: p,
        telemetry: tel,
        history: [this._histPoint(tel)],
        faultMode: null,
        mitigationMode: null,
        mitigationTicks: 0,
      };
    }
    this.latestUsda = this._generateUsda();
    this._emit();
  }

  start() {
    if (this.timer) return;
    this.timer = setInterval(() => {
      if (!this.simPaused) {
        this._step();
        this._emit();
      }
    }, 1500);
  }

  subscribe(fn) {
    this.listeners.add(fn);
    this.start();
    fn(this.getSnapshot());
    return () => this.listeners.delete(fn);
  }

  _emit() {
    const snap = this.getSnapshot();
    this.listeners.forEach((fn) => fn(snap));
  }

  _histPoint(tel) {
    return {
      t: tel.timestamp,
      temp: tel.temperature_c,
      vib: tel.vibration_mms,
      power: tel.power_kw,
      health: tel.health_score,
      defect: tel.defect_rate_pct,
    };
  }

  _publishMsg(correlationId, sender, recipient, eventType, summary, nvidiaComponent, confidence = 0.95) {
    this.messages.unshift({
      message_id: uid('MSG'),
      correlation_id: correlationId,
      sender,
      recipient,
      event_type: eventType,
      summary,
      payload: {},
      confidence,
      nvidia_component: nvidiaComponent,
      timestamp: new Date().toISOString(),
    });
    if (this.messages.length > 60) this.messages.pop();
  }

  _step() {
    this.tickCount += 1;
    const phase = this.tickCount * 0.45;

    for (const rt of Object.values(this.runtimes)) {
      const p = rt.profile;
      const wave = Math.sin(phase + p.machine_id.charCodeAt(0));

      let targetTemp = p.base_temp + wave * 1.4 + rand(-0.7, 0.7);
      let targetVib = Math.max(0.2, p.base_vib + wave * 0.15 + rand(-0.08, 0.08));
      let targetPower = Math.max(0.5, p.base_power + wave * 0.45 + rand(-0.25, 0.25));
      let targetRpm = p.base_rpm * (1 + wave * 0.01);
      let targetPress = p.base_pressure + wave * 0.15 + rand(-0.1, 0.1);
      let targetDefect = Math.max(0.1, p.base_defect + rand(-0.12, 0.18));
      let status = 'HEALTHY';
      let health = 97.5 - Math.abs(wave) * 1.5;

      if (rt.faultMode === 'cnc_spindle_overheat') {
        targetTemp = 96.5 + rand(-1.2, 2.2);
        targetVib = 6.9 + rand(-0.3, 0.4);
        targetPower = 24.8 + rand(-0.4, 0.7);
        targetDefect = 4.1;
        status = 'CRITICAL';
        health = 29.0;
      } else if (rt.faultMode === 'robot_servo_spike') {
        targetTemp = 89.2 + rand(-1.0, 1.8);
        targetVib = 6.4 + rand(-0.2, 0.35);
        targetPower = 27.6 + rand(-0.5, 0.9);
        status = 'CRITICAL';
        health = 24.0;
      } else if (rt.faultMode === 'aoi_defect_surge') {
        targetDefect = 7.4 + rand(-0.3, 0.5);
        targetTemp = p.base_temp + 3.0;
        status = 'WARNING';
        health = 68.0;
      } else if (rt.faultMode === 'oven_pressure_drop') {
        targetTemp = 198.5 + rand(-1.5, 2.2);
        targetPress = 3.1 + rand(-0.1, 0.1);
        targetPower = 45.2;
        status = 'CRITICAL';
        health = 34.0;
      }

      if (rt.mitigationMode) {
        rt.mitigationTicks += 1;
        if (rt.mitigationMode === 'DERATE_AND_COOL') {
          targetTemp = p.base_temp + 5.5 + rand(-0.7, 0.7);
          targetVib = p.base_vib + 0.35;
          targetRpm = p.base_rpm * 0.65;
          targetPower = p.base_power * 0.72;
          status = 'DERATED';
          health = 84.0;
        } else if (rt.mitigationMode === 'EMERGENCY_STOP_AND_REROUTE') {
          targetTemp = Math.max(35.0, p.base_temp - 8.0);
          targetVib = 0.05;
          targetRpm = 0.0;
          targetPower = 0.8;
          status = 'STOPPED';
          health = 78.0;
        } else if (rt.mitigationMode === 'RECALIBRATE_OPTICS') {
          targetDefect = p.base_defect;
          status = 'HEALTHY';
          health = 97.0;
          if (rt.mitigationTicks >= 3) rt.mitigationMode = null;
        } else if (rt.mitigationMode === 'ENGAGE_COOLANT_BYPASS') {
          targetTemp = p.base_temp + 4.5;
          targetPress = p.base_pressure - 0.15;
          status = 'DERATED';
          health = 86.0;
        }
      }

      const prev = rt.telemetry;
      const a = rt.faultMode || rt.mitigationMode ? 0.58 : 0.4;
      const tel = {
        ...prev,
        status,
        temperature_c: Number((prev.temperature_c * (1 - a) + targetTemp * a).toFixed(2)),
        vibration_mms: Number((prev.vibration_mms * (1 - a) + targetVib * a).toFixed(2)),
        power_kw: Number((prev.power_kw * (1 - a) + targetPower * a).toFixed(2)),
        rpm: Number((prev.rpm * (1 - a) + targetRpm * a).toFixed(1)),
        pressure_bar: Number((prev.pressure_bar * (1 - a) + targetPress * a).toFixed(2)),
        defect_rate_pct: Number((prev.defect_rate_pct * (1 - a) + targetDefect * a).toFixed(2)),
        health_score: Number((prev.health_score * (1 - a) + health * a).toFixed(1)),
        active_fault: rt.faultMode,
        active_action: rt.mitigationMode,
        timestamp: new Date().toISOString(),
      };
      rt.telemetry = tel;
      rt.history.push(this._histPoint(tel));
      if (rt.history.length > 40) rt.history.shift();
    }

    this.latestUsda = this._generateUsda();
  }

  injectScenario(scenario) {
    const targets =
      scenario === 'line_a_cascade'
        ? [
            ['CNC-01', 'cnc_spindle_overheat'],
            ['ROB-01', 'robot_servo_spike'],
          ]
        : scenario === 'robot_servo_spike'
          ? [['ROB-01', 'robot_servo_spike']]
          : scenario === 'aoi_defect_surge'
            ? [['AOI-01', 'aoi_defect_surge']]
            : scenario === 'oven_pressure_drop'
              ? [['OVN-01', 'oven_pressure_drop']]
              : [['CNC-01', 'cnc_spindle_overheat']];

    for (const [mid, mode] of targets) {
      const rt = this.runtimes[mid];
      rt.faultMode = mode;
      rt.mitigationMode = null;
      rt.mitigationTicks = 0;
    }

    this._step();
    this._step();

    const triggered = [];
    for (const [mid] of targets) {
      if (!this.activeByMachine.has(mid)) {
        const inc = this._orchestrateMachine(this.runtimes[mid].telemetry);
        if (inc) triggered.push(inc);
      }
    }

    this.latestUsda = this._generateUsda();
    this._emit();
    return {
      injected_scenario: scenario,
      affected_machines: targets.map((t) => t[0]),
      incidents_triggered: triggered,
    };
  }

  _orchestrateMachine(tel) {
    const incidentId = uid('INC');
    const isMedium = tel.machine_type === 'aoi_scanner';
    const baseSeverity = isMedium ? 'MEDIUM' : 'CRITICAL';

    // Agent 1: Monitoring Agent
    this._publishMsg(
      incidentId,
      'Monitoring Agent',
      'Predictive Intelligence Agent',
      'ANOMALY_DETECTED',
      `[${baseSeverity}] Abnormal telemetry on ${tel.machine_id} (${tel.name}): Temp=${tel.temperature_c}°C, Vib=${tel.vibration_mms} mm/s, Defect=${tel.defect_rate_pct}%.`,
      'NVIDIA NeMo + Omniverse Sensor Stream',
      0.96
    );

    // Agent 2: Predictive Intelligence Agent (RAG + Episodic Memory)
    const diagMap = {
      cnc_mill: {
        failure_mode: 'Spindle Ceramic Bearing Micro-Spalling & Thermal Runaway',
        prob: 0.89,
        rul: 3.2,
        action_code: 'DERATE_AND_COOL',
        action_title: 'Derate Spindle 35% & Engage Glycol Cooling Loop',
        description:
          'Reduce CNC-01 spindle RPM to 65%, open auxiliary glycol heat-exchanger valve, and create CMMS bearing swap ticket.',
        downtime: 8.0,
        savings: 48000,
        hitl: true,
        rules: [
          'BR-THM-101: Thermal runaway >90°C mandates immediate load shedding',
          'BR-OEE-204: Prefer controlled derating over hard shutdown when RUL > 2h',
        ],
        reasoning:
          'Derating spindle RPM by 35% while engaging auxiliary cooling prevents catastrophic bearing seizure ($48K) while preserving 65% Line A throughput.',
      },
      robot_arm: {
        failure_mode: 'Axis-3 Harmonic Drive Backlash & Servo Torque Overload',
        prob: 0.93,
        rul: 1.4,
        action_code: 'EMERGENCY_STOP_AND_REROUTE',
        action_title: 'ISO-10218 Emergency Stop & Reroute Line A to Line B',
        description:
          'Lock Axis-3 servo brakes safely on ROB-01, isolate robotic welding cell, and redirect upstream pallets to Line B.',
        downtime: 18.0,
        savings: 64000,
        hitl: true,
        rules: [
          'BR-SAF-001: ISO-10218 robotic torque overload mandates cell E-Stop',
          'BR-FLW-302: Auto-reroute upstream pallets to protect SLA delivery',
        ],
        reasoning:
          'With harmonic drive failure probability >90% and RUL under 2 hours, an immediate controlled stop protects safety and avoids $64K wrist assembly damage.',
      },
      aoi_scanner: {
        failure_mode: 'Optical Ring-Light Illumination Drift & Focus Offset',
        prob: 0.82,
        rul: 18.0,
        action_code: 'RECALIBRATE_OPTICS',
        action_title: 'Autonomous Optical Reference Recalibration',
        description:
          'Execute closed-loop ring-light intensity balancing and golden-wafer focus alignment on AOI-01 without halting Line A.',
        downtime: 1.5,
        savings: 12500,
        hitl: false,
        rules: [
          'BR-QAL-112: False-reject surge >4.2% triggers non-destructive recalibration',
          'BR-AUT-004: Medium-severity optical calibration eligible for autonomous execution',
        ],
        reasoning:
          'Optical drift poses zero mechanical safety risk and resolves autonomously in 90 seconds, eliminating false scrap rejects worth ~$12.5K/shift.',
      },
      thermal_oven: {
        failure_mode: 'Exhaust Damper Stall & Coolant Manifold Starvation',
        prob: 0.87,
        rul: 2.5,
        action_code: 'ENGAGE_COOLANT_BYPASS',
        action_title: 'Engage Secondary Coolant & Pressure Bypass Manifold',
        description:
          'Open redundant pressure equalization valve and secondary cooling loop on OVN-01 to stabilize 165°C / 5.2 bar profile.',
        downtime: 5.0,
        savings: 36000,
        hitl: true,
        rules: [
          'BR-PRC-305: Chamber pressure <4.0 bar risks full composite batch spoilage',
          'BR-HITL-001: Thermal valve override requires shift-supervisor sign-off',
        ],
        reasoning:
          'Opening the bypass manifold stabilizes chamber pressure within 90 seconds, saving an active $36K composite curing batch from delamination.',
      },
    };

    const plan = diagMap[tel.machine_type] || diagMap.cnc_mill;
    const citations = RAG_DOCS[tel.machine_type] || RAG_DOCS.cnc_mill;
    const priorCount = this.memory.filter(
      (m) => m.machine_id === tel.machine_id && m.failure_mode === plan.failure_mode
    ).length;

    const prob = Math.min(0.98, Number((plan.prob + priorCount * 0.06).toFixed(2)));
    const rul = priorCount > 0 ? Number(Math.max(0.5, plan.rul * 0.65).toFixed(1)) : plan.rul;

    const prediction = {
      incident_id: incidentId,
      machine_id: tel.machine_id,
      failure_mode: plan.failure_mode,
      failure_probability: prob,
      estimated_rul_hours: rul,
      root_cause_hypothesis: plan.reasoning,
      recurring_pattern_detected: priorCount > 0,
      historical_occurrences: priorCount,
      maintenance_recommendation: plan.description,
      citations,
      inference_provider: 'edge-nemotron-simulator | local-vector-rag',
      created_at: new Date().toISOString(),
    };

    this._publishMsg(
      incidentId,
      'Predictive Intelligence Agent',
      'Decision-Making Agent',
      'PREDICTION_READY',
      `Predicted '${prediction.failure_mode}' on ${tel.machine_id} (P=${Math.round(prob * 100)}%, RUL=${rul}h, RAG=${citations[0].doc_id}${priorCount > 0 ? `, MEMORY: ${priorCount} prior` : ''}).`,
      'NVIDIA NIM + NeMo Retriever Embeddings (RAG)',
      prob
    );

    // Agent 3: Decision-Making Agent
    const rules = [...plan.rules];
    let severity = baseSeverity;
    if (priorCount > 0) {
      severity = 'CRITICAL';
      rules.push(`BR-MEM-009: Recurring fault escalation (${priorCount} prior incident(s))`);
    }

    const proposal = {
      proposal_id: uid('ACT'),
      incident_id: incidentId,
      machine_id: tel.machine_id,
      machine_name: tel.name,
      usd_prim_path: tel.usd_prim_path,
      action_code: plan.action_code,
      action_title: plan.action_title,
      description: plan.description,
      severity,
      requires_human_approval: plan.hitl,
      approval_status: plan.hitl ? 'PENDING_APPROVAL' : 'AUTO_APPROVED',
      business_rules_triggered: rules,
      guardrail_checks: [
        `PASS: Action '${plan.action_code}' verified in PLC safety allowlist`,
        plan.hitl
          ? `GATE: HITL approval required (severity=${severity}, policy=IEC-61508-Human-Oversight)`
          : `PASS: Eligible for autonomous execution (severity=${severity} < HIGH)`,
        'PASS: OpenUSD Digital Twin state synchronization verified',
      ],
      estimated_downtime_min: plan.downtime,
      estimated_cost_savings_usd: plan.savings,
      reasoning: plan.reasoning,
      inference_provider: 'edge-nemotron-simulator',
      created_at: new Date().toISOString(),
    };

    this._publishMsg(
      incidentId,
      'Decision-Making Agent',
      'Execution & Orchestration Agent',
      'DECISION_RECOMMENDED',
      `Recommended '${proposal.action_title}' (${proposal.action_code}) for ${tel.machine_id} | HITL=${plan.hitl ? 'REQUIRED' : 'AUTO-APPROVED'}.`,
      'NVIDIA Nemotron Reasoning + NeMo Guardrails',
      0.95
    );

    const incident = {
      incident_id: incidentId,
      machine_id: tel.machine_id,
      machine_name: tel.name,
      usd_prim_path: tel.usd_prim_path,
      status: plan.hitl ? 'AWAITING_APPROVAL' : 'RESOLVED',
      severity,
      prediction,
      proposal,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    this.incidents.unshift(incident);
    this.activeByMachine.add(tel.machine_id);

    // Agent 4: Execution & Orchestration Agent
    if (plan.hitl) {
      this.pendingApprovals.push(proposal);
      this._publishMsg(
        incidentId,
        'Execution & Orchestration Agent',
        'Human Operator (HITL Gate)',
        'HITL_APPROVAL_REQUESTED',
        `Holding '${proposal.action_title}' on ${tel.machine_id} pending operator approval (${severity} severity).`,
        'NVIDIA NeMo Orchestrator + OpenUSD Omniverse Bridge',
        0.98
      );
    } else {
      this._executeProposal(incident, proposal, 'Autonomous execution (below HITL threshold)');
    }

    return incident;
  }

  decideApproval(proposalId, approved, operatorNote = '') {
    const idx = this.pendingApprovals.findIndex((p) => p.proposal_id === proposalId);
    if (idx === -1) throw new Error('Proposal already resolved');
    const [proposal] = this.pendingApprovals.splice(idx, 1);
    const incident = this.incidents.find((i) => i.incident_id === proposal.incident_id);
    const note = operatorNote || (approved ? 'Approved by shift supervisor' : 'Rejected by shift supervisor');

    if (approved) {
      this._publishMsg(
        incident.incident_id,
        'Human Operator (HITL Gate)',
        'Execution & Orchestration Agent',
        'HITL_APPROVED',
        `Operator APPROVED '${proposal.action_title}' for ${proposal.machine_id}.`,
        'Human-in-the-Loop Governance',
        1.0
      );
      this._executeProposal(incident, proposal, note);
    } else {
      proposal.approval_status = 'REJECTED';
      incident.status = 'REJECTED';
      this.activeByMachine.delete(incident.machine_id);
      this.memory.unshift({
        memory_id: uid('MEM'),
        machine_id: incident.machine_id,
        incident_id: incident.incident_id,
        failure_mode: incident.prediction.failure_mode,
        action_taken: `REJECTED:${proposal.action_code}`,
        outcome: 'Operator declined intervention',
        severity: incident.severity,
        timestamp: new Date().toISOString(),
      });
      this._publishMsg(
        incident.incident_id,
        'Execution & Orchestration Agent',
        'All Agents',
        'ACTION_REJECTED',
        `Operator REJECTED '${proposal.action_title}' on ${proposal.machine_id}.`,
        'NVIDIA NeMo Orchestrator + OpenUSD Omniverse Bridge',
        1.0
      );
    }

    this.latestUsda = this._generateUsda();
    this._emit();
    return { incident };
  }

  _executeProposal(incident, proposal, note) {
    const rt = this.runtimes[incident.machine_id];
    rt.faultMode = null;
    rt.mitigationMode = proposal.action_code;
    rt.mitigationTicks = 0;
    this._step();
    this._step();

    proposal.approval_status = 'EXECUTED';
    proposal.operator_note = note;
    incident.status = 'RESOLVED';
    this.activeByMachine.delete(incident.machine_id);

    this.memory.unshift({
      memory_id: uid('MEM'),
      machine_id: incident.machine_id,
      incident_id: incident.incident_id,
      failure_mode: incident.prediction.failure_mode,
      action_taken: proposal.action_code,
      outcome: `Stabilized (${rt.telemetry.status}); est. saved $${proposal.estimated_cost_savings_usd.toLocaleString()}`,
      severity: incident.severity,
      timestamp: new Date().toISOString(),
    });

    this._publishMsg(
      incident.incident_id,
      'Execution & Orchestration Agent',
      'NVIDIA Omniverse OpenUSD Stage',
      'ACTION_EXECUTED_USD_SYNCED',
      `Executed ${proposal.action_code} on ${incident.machine_id} -> status=${rt.telemetry.status}; synced ${incident.usd_prim_path}.`,
      'NVIDIA NeMo Orchestrator + OpenUSD Omniverse Bridge',
      0.99
    );
  }

  restoreMachine(machineId) {
    const rt = this.runtimes[machineId];
    if (!rt) return;
    rt.faultMode = null;
    rt.mitigationMode = null;
    rt.mitigationTicks = 0;
    this._step();
    this._step();
    this.latestUsda = this._generateUsda();
    this._emit();
    return { machine: rt.telemetry };
  }

  toggleSim() {
    this.simPaused = !this.simPaused;
    this._emit();
    return { sim_paused: this.simPaused };
  }

  _generateUsda() {
    this.usdRevision += 1;
    const now = new Date().toISOString();
    const lineA = [];
    const lineB = [];

    for (const rt of Object.values(this.runtimes)) {
      const tel = rt.telemetry;
      const primName = tel.usd_prim_path.split('/').pop();
      const [r, g, b] = STATUS_COLORS[tel.status] || [0.5, 0.5, 0.5];
      const intensity = tel.status === 'CRITICAL' ? 2.5 : tel.status === 'WARNING' ? 1.2 : 0.15;
      const block = [
        `            over "${primName}" (`,
        `                doc = "Live AI Orchestrator state for ${tel.machine_id} (${tel.name})"`,
        `            )`,
        `            {`,
        `                custom string factory:machineId = "${tel.machine_id}"`,
        `                custom string factory:status = "${tel.status}"`,
        `                custom string factory:activeFault = "${tel.active_fault || 'NONE'}"`,
        `                custom string factory:activeAction = "${tel.active_action || 'NOMINAL_OPERATION'}"`,
        `                custom float factory:temperatureC = ${tel.temperature_c.toFixed(2)}`,
        `                custom float factory:vibrationMms = ${tel.vibration_mms.toFixed(2)}`,
        `                custom float factory:powerKw = ${tel.power_kw.toFixed(2)}`,
        `                custom float factory:healthScore = ${tel.health_score.toFixed(1)}`,
        `                custom float factory:alertBeaconIntensity = ${intensity.toFixed(2)}`,
        `                color3f[] primvars:displayColor = [(${r.toFixed(2)}, ${g.toFixed(2)}, ${b.toFixed(2)})]`,
        `            }`,
      ].join('\n');

      if (tel.usd_prim_path.includes('/LineA/')) lineA.push(block);
      else lineB.push(block);
    }

    return [
      '#usda 1.0',
      '(',
      '    doc = "OmniForge AI Live Digital Twin State Sublayer (NVIDIA Omniverse OpenUSD)"',
      '    defaultPrim = "World"',
      '    upAxis = "Y"',
      '    metersPerUnit = 1.0',
      '    customLayerData = {',
      '        string orchestrator = "OmniForge-Agentic-Orchestrator-v1"',
      `        int revision = ${this.usdRevision}`,
      `        string updatedAt = "${now}"`,
      '    }',
      ')',
      '',
      'over "World"',
      '{',
      '    over "SmartFactory"',
      '    {',
      '        over "LineA"',
      '        {',
      lineA.join('\n\n'),
      '        }',
      '',
      '        over "LineB"',
      '        {',
      lineB.join('\n\n'),
      '        }',
      '    }',
      '}',
    ].join('\n');
  }

  getSnapshot() {
    const machines = Object.values(this.runtimes).map((r) => r.telemetry);
    const healthy = machines.filter((m) => m.status === 'HEALTHY').length;
    const avgHealth = Number(
      (machines.reduce((acc, m) => acc + m.health_score, 0) / machines.length).toFixed(1)
    );
    const histories = {};
    for (const [id, rt] of Object.entries(this.runtimes)) {
      histories[id] = [...rt.history];
    }

    return {
      type: 'state_snapshot',
      nvidia_status: {
        nim_live: false,
        nemotron_model: 'nvidia/llama-3.3-nemotron-super-49b-v1',
        embedding_live: false,
        embedding_model: 'nvidia/nv-embedqa-e5-v5',
        mode: 'EDGE 4-AGENT ENGINE (LIVE)',
        hitl_threshold: 'HIGH',
      },
      factory_kpis: {
        oee_pct: Number(Math.min(99.2, Math.max(42.0, avgHealth * 0.94)).toFixed(1)),
        avg_health_score: avgHealth,
        healthy_assets: healthy,
        total_assets: machines.length,
        pending_approvals: this.pendingApprovals.length,
        total_incidents: this.incidents.length,
        usd_revision: this.usdRevision,
      },
      sim_paused: this.simPaused,
      machines,
      machine_histories: histories,
      incidents: [...this.incidents],
      pending_approvals: [...this.pendingApprovals],
      agent_messages: [...this.messages],
      memory: [...this.memory],
      openusd_usda: this.latestUsda,
    };
  }
}

export const edgeOrchestrator = new EdgeOrchestrator();
