import React from 'react';
import {
  Activity,
  Cpu,
  Flame,
  Pause,
  Play,
  Radio,
  RotateCcw,
  ShieldAlert,
  Zap,
} from 'lucide-react';

const SCENARIO_BUTTONS = [
  {
    id: 'cnc_spindle_overheat',
    label: 'CNC Overheat',
    sub: 'CNC-01 · Critical · HITL',
    color: 'hover:border-red-500/70 hover:bg-red-500/10',
  },
  {
    id: 'robot_servo_spike',
    label: 'Robot Servo Spike',
    sub: 'ROB-01 · ISO E-Stop · HITL',
    color: 'hover:border-orange-500/70 hover:bg-orange-500/10',
  },
  {
    id: 'aoi_defect_surge',
    label: 'AOI Defect Surge',
    sub: 'AOI-01 · Auto-Calibrate',
    color: 'hover:border-amber-400/70 hover:bg-amber-500/10',
  },
  {
    id: 'oven_pressure_drop',
    label: 'Oven Pressure Drop',
    sub: 'OVN-01 · Valve Bypass',
    color: 'hover:border-rose-500/70 hover:bg-rose-500/10',
  },
  {
    id: 'line_a_cascade',
    label: 'Line A Cascade',
    sub: 'Multi-Asset Fault',
    color: 'hover:border-purple-400/70 hover:bg-purple-500/10',
  },
];

export default function ControlBar({
  wsStatus,
  nvidiaStatus,
  kpis,
  simPaused,
  busyScenario,
  onInjectScenario,
  onToggleSim,
  onResetSim,
}) {
  return (
    <header className="border-b border-nv-border bg-[#090f1a]/95 backdrop-blur-md sticky top-0 z-30">
      <div className="max-w-[1640px] mx-auto px-4 py-3 space-y-3">
        {/* Top Row: Brand + NVIDIA Stack Badge + Factory KPIs + Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-nv-green/15 border border-nv-green/40 flex items-center justify-center shadow-lg shadow-nv-green/10">
              <Cpu className="w-5 h-5 text-nv-green" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold tracking-tight text-white">
                  OmniForge AI
                </h1>
                <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-nv-green/15 text-nv-green border border-nv-green/35">
                  NVIDIA Omniverse · Agentic Orchestrator
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Intelligent Smart Factory Digital Twin · 4-Agent Collaboration · RAG + Memory + HITL
              </p>
            </div>
          </div>

          {/* KPI Strip */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="px-3 py-1.5 rounded-lg bg-slate-900/90 border border-nv-border flex items-center gap-2">
              <Radio
                className={`w-3.5 h-3.5 ${
                  wsStatus === 'connected' ? 'text-nv-green animate-pulse' : 'text-amber-400'
                }`}
              />
              <span className="text-[11px] font-mono text-slate-300 uppercase">
                {wsStatus === 'connected' ? 'Live Telemetry' : wsStatus}
              </span>
            </div>

            <div className="px-3 py-1.5 rounded-lg bg-slate-900/90 border border-nv-border">
              <div className="text-[10px] uppercase text-slate-400">Inference Engine</div>
              <div className="text-xs font-mono font-semibold text-nv-green">
                {nvidiaStatus?.nim_live
                  ? 'NVIDIA NIM LIVE'
                  : nvidiaStatus?.mode || 'NIM SIMULATOR (ZERO-KEY)'}
              </div>
            </div>

            <div className="px-3 py-1.5 rounded-lg bg-slate-900/90 border border-nv-border flex items-center gap-2">
              <Activity className="w-4 h-4 text-cyan-400" />
              <div>
                <div className="text-[10px] uppercase text-slate-400">Factory OEE</div>
                <div className="text-xs font-mono font-bold text-white">
                  {kpis?.oee_pct ?? '--'}%
                </div>
              </div>
            </div>

            <div className="px-3 py-1.5 rounded-lg bg-slate-900/90 border border-nv-border">
              <div className="text-[10px] uppercase text-slate-400">Healthy Assets</div>
              <div className="text-xs font-mono font-bold text-emerald-400">
                {kpis?.healthy_assets ?? 0}/{kpis?.total_assets ?? 6}
              </div>
            </div>

            {kpis?.pending_approvals > 0 && (
              <div className="px-3 py-1.5 rounded-lg bg-red-500/15 border border-red-500/40 flex items-center gap-1.5 animate-pulse">
                <ShieldAlert className="w-4 h-4 text-red-400" />
                <span className="text-xs font-semibold text-red-200">
                  {kpis.pending_approvals} HITL Pending
                </span>
              </div>
            )}

            <button
              onClick={onToggleSim}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 border border-slate-700 transition"
            >
              {simPaused ? <Play className="w-3.5 h-3.5 text-nv-green" /> : <Pause className="w-3.5 h-3.5" />}
              {simPaused ? 'Resume' : 'Pause'}
            </button>

            <button
              onClick={onResetSim}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 border border-slate-700 transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          </div>
        </div>

        {/* Bottom Row: 1-Click Industrial Fault Scenario Injector */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/80">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 mr-1">
            <Flame className="w-3.5 h-3.5 text-orange-400" />
            Inject Fault Scenario:
          </div>
          {SCENARIO_BUTTONS.map((sc) => (
            <button
              key={sc.id}
              disabled={busyScenario !== null}
              onClick={() => onInjectScenario(sc.id)}
              className={`group flex items-center gap-2 px-3 py-1.5 rounded-lg border border-nv-border bg-slate-900/80 text-left transition disabled:opacity-50 ${sc.color}`}
            >
              <Zap className="w-3.5 h-3.5 text-amber-400 group-hover:scale-110 transition-transform" />
              <div>
                <div className="text-xs font-semibold text-slate-100 leading-tight">
                  {busyScenario === sc.id ? 'Injecting...' : sc.label}
                </div>
                <div className="text-[10px] font-mono text-slate-400">{sc.sub}</div>
              </div>
            </button>
          ))}
        </div>
      </div>
    </header>
  );
}
