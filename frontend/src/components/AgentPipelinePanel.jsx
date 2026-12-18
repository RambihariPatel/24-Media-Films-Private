import React from 'react';
import {
  ArrowRight,
  Bot,
  BrainCircuit,
  Cpu,
  Eye,
  GitBranch,
  Scale,
} from 'lucide-react';

const AGENT_STAGES = [
  {
    id: 'Monitoring Agent',
    label: '1. Monitoring',
    tech: 'NeMo + Telemetry',
    icon: Eye,
    accent: 'text-sky-400 border-sky-500/40 bg-sky-500/10',
  },
  {
    id: 'Predictive Intelligence Agent',
    label: '2. Predictive + RAG',
    tech: 'NIM + Embeddings',
    icon: BrainCircuit,
    accent: 'text-violet-400 border-violet-500/40 bg-violet-500/10',
  },
  {
    id: 'Decision-Making Agent',
    label: '3. Decision Rules',
    tech: 'Nemotron + Guardrails',
    icon: Scale,
    accent: 'text-amber-400 border-amber-500/40 bg-amber-500/10',
  },
  {
    id: 'Execution & Orchestration Agent',
    label: '4. Execution + USD',
    tech: 'HITL + Omniverse',
    icon: Cpu,
    accent: 'text-nv-green border-nv-green/40 bg-nv-green/10',
  },
];

const EVENT_COLORS = {
  ANOMALY_DETECTED: 'bg-red-500/20 text-red-300 border-red-500/40',
  PREDICTION_READY: 'bg-violet-500/20 text-violet-300 border-violet-500/40',
  DECISION_RECOMMENDED: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  HITL_APPROVAL_REQUESTED: 'bg-orange-500/20 text-orange-300 border-orange-500/40',
  HITL_APPROVED: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
  ACTION_EXECUTED_USD_SYNCED: 'bg-nv-green/20 text-nv-green border-nv-green/40',
  ACTION_REJECTED: 'bg-slate-600/30 text-slate-300 border-slate-500/40',
};

export default function AgentPipelinePanel({ messages = [], incidents = [] }) {
  const latestIncident = incidents[0] || null;
  const activeSenders = new Set(
    latestIncident
      ? messages
          .filter((m) => m.correlation_id === latestIncident.incident_id)
          .map((m) => m.sender)
      : []
  );

  return (
    <div className="rounded-xl border border-nv-border bg-nv-panel flex flex-col overflow-hidden h-[560px]">
      <div className="px-4 py-3 border-b border-nv-border bg-[#0a101b]/90 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <GitBranch className="w-4 h-4 text-nv-green" />
          <h2 className="text-xs font-bold uppercase tracking-wider text-white">
            Multi-Agent Orchestration Bus
          </h2>
        </div>
        <span className="text-[11px] font-mono text-slate-400">
          {messages.length} events
        </span>
      </div>

      {/* 4-Agent Stage Pipeline Indicator */}
      <div className="p-3 border-b border-nv-border bg-[#090e18] grid grid-cols-2 sm:grid-cols-4 gap-2">
        {AGENT_STAGES.map((stage) => {
          const Icon = stage.icon;
          const active = activeSenders.has(stage.id);
          return (
            <div
              key={stage.id}
              className={`rounded-lg border p-2 transition ${
                active
                  ? `${stage.accent} shadow-md`
                  : 'border-slate-800 bg-slate-900/50 text-slate-500'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="text-[11px] font-semibold truncate">{stage.label}</span>
              </div>
              <div className="text-[10px] font-mono opacity-80 mt-0.5 truncate">
                {stage.tech}
              </div>
            </div>
          );
        })}
      </div>

      {/* Live Structured Event Feed */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-500">
            <Bot className="w-8 h-8 mb-2 opacity-50" />
            <p className="text-xs font-medium text-slate-400">
              All 4 agents are standing by on the message bus.
            </p>
            <p className="text-[11px] mt-1">
              Click any <span className="text-amber-400 font-semibold">Fault Scenario</span> button in the top bar to watch the full agent-to-agent collaboration trace.
            </p>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.message_id}
              className="rounded-lg border border-slate-800/90 bg-[#0a111e] p-2.5 space-y-1.5 hover:border-slate-700 transition"
            >
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span
                  className={`text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded border ${
                    EVENT_COLORS[msg.event_type] || 'bg-slate-800 text-slate-300 border-slate-700'
                  }`}
                >
                  {msg.event_type}
                </span>
                <span className="text-[10px] font-mono text-slate-500">
                  {msg.correlation_id} · {new Date(msg.timestamp).toLocaleTimeString()}
                </span>
              </div>

              <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-300">
                <span className="text-white">{msg.sender}</span>
                <ArrowRight className="w-3 h-3 text-nv-green shrink-0" />
                <span className="text-cyan-300">{msg.recipient}</span>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed">{msg.summary}</p>

              <div className="flex items-center justify-between text-[10px] font-mono text-slate-500 pt-0.5">
                <span className="text-nv-green/80">{msg.nvidia_component}</span>
                <span>conf {(msg.confidence * 100).toFixed(0)}%</span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
