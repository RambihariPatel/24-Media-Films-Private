import React from 'react';
import {
  BookOpen,
  Gauge,
  History,
  RefreshCw,
  Thermometer,
  Vibrate,
  Zap,
} from 'lucide-react';

function Sparkline({ data = [], dataKey, color = '#76b900' }) {
  if (data.length < 2) return null;
  const vals = data.map((d) => Number(d[dataKey] ?? 0));
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const range = max - min || 1;
  const w = 130;
  const h = 28;
  const pts = vals
    .map((v, idx) => {
      const x = (idx / (vals.length - 1)) * w;
      const y = h - ((v - min) / range) * (h - 4) - 2;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg width={w} height={h} className="overflow-visible">
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pts}
      />
    </svg>
  );
}

export default function MachineInspector({
  machine,
  history = [],
  incidents = [],
  memory = [],
  onRestoreMachine,
}) {
  if (!machine) return null;

  const assetIncidents = incidents.filter((i) => i.machine_id === machine.machine_id);
  const latestInc = assetIncidents[0] || null;
  const assetMemory = memory.filter((m) => m.machine_id === machine.machine_id);

  return (
    <div className="rounded-xl border border-nv-border bg-nv-panel overflow-hidden flex flex-col">
      {/* Header */}
      <div className="px-4 py-3 border-b border-nv-border bg-[#0a101b]/90 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono font-bold text-nv-green">{machine.machine_id}</span>
            <h2 className="text-sm font-bold text-white">{machine.name}</h2>
          </div>
          <div className="text-[11px] font-mono text-slate-400">
            {machine.line} · OpenUSD Prim: <span className="text-cyan-300">{machine.usd_prim_path}</span>
          </div>
        </div>

        {machine.status !== 'HEALTHY' && (
          <button
            onClick={() => onRestoreMachine(machine.machine_id)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/40 text-xs font-medium transition"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Restore Nominal
          </button>
        )}
      </div>

      {/* Telemetry Metrics Grid */}
      <div className="p-4 grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="rounded-lg border border-slate-800 bg-[#090f1a] p-3">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span className="flex items-center gap-1"><Thermometer className="w-3.5 h-3.5 text-orange-400" /> Temp</span>
            <span className="font-mono text-white font-bold">{machine.temperature_c}°C</span>
          </div>
          <div className="mt-2">
            <Sparkline data={history} dataKey="temp" color="#fb923c" />
          </div>
        </div>

        <div className="rounded-lg border border-slate-800 bg-[#090f1a] p-3">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span className="flex items-center gap-1"><Vibrate className="w-3.5 h-3.5 text-rose-400" /> Vibration</span>
            <span className="font-mono text-white font-bold">{machine.vibration_mms} mm/s</span>
          </div>
          <div className="mt-2">
            <Sparkline data={history} dataKey="vib" color="#f43f5e" />
          </div>
        </div>

        <div className="rounded-lg border border-slate-800 bg-[#090f1a] p-3">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span className="flex items-center gap-1"><Zap className="w-3.5 h-3.5 text-amber-400" /> Power</span>
            <span className="font-mono text-white font-bold">{machine.power_kw} kW</span>
          </div>
          <div className="mt-2">
            <Sparkline data={history} dataKey="power" color="#fbbf24" />
          </div>
        </div>

        <div className="rounded-lg border border-slate-800 bg-[#090f1a] p-3">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span className="flex items-center gap-1"><Gauge className="w-3.5 h-3.5 text-nv-green" /> Health</span>
            <span className="font-mono text-nv-green font-bold">{machine.health_score}%</span>
          </div>
          <div className="mt-2 text-[11px] font-mono text-slate-400 space-y-0.5">
            <div>RPM: <span className="text-slate-200">{machine.rpm}</span></div>
            <div>Press: <span className="text-slate-200">{machine.pressure_bar} bar</span> · Def: <span className="text-slate-200">{machine.defect_rate_pct}%</span></div>
          </div>
        </div>
      </div>

      {/* RAG Citations + Contextual Episodic Memory */}
      <div className="px-4 pb-4 grid grid-cols-1 md:grid-cols-2 gap-3">
        {/* RAG Citations */}
        <div className="rounded-lg border border-slate-800 bg-[#090f1a] p-3 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-cyan-300">
              <BookOpen className="w-3.5 h-3.5" />
              RAG Knowledge Retrieval (NeMo Retriever)
            </div>
          </div>
          {latestInc?.prediction?.citations?.length ? (
            <div className="space-y-2">
              {latestInc.prediction.citations.slice(0, 2).map((c) => (
                <div key={c.doc_id} className="p-2 rounded bg-slate-900/90 border border-slate-800 text-[11px]">
                  <div className="flex items-center justify-between font-mono text-[10px]">
                    <span className="text-nv-green font-semibold">{c.doc_id} · {c.category}</span>
                    <span className="text-slate-400">sim {c.similarity_score}</span>
                  </div>
                  <div className="font-semibold text-slate-200 mt-0.5">{c.title}</div>
                  <p className="text-slate-400 mt-0.5 line-clamp-2">{c.snippet}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-500">
              No active fault citations for {machine.machine_id}. Inject a scenario to inspect retrieved OEM manuals and SOPs.
            </p>
          )}
        </div>

        {/* Episodic Memory */}
        <div className="rounded-lg border border-slate-800 bg-[#090f1a] p-3 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-violet-300">
              <History className="w-3.5 h-3.5" />
              Contextual Episodic Memory ({assetMemory.length})
            </div>
          </div>
          {assetMemory.length ? (
            <div className="space-y-2 max-h-36 overflow-y-auto">
              {assetMemory.map((mem) => (
                <div key={mem.memory_id} className="p-2 rounded bg-slate-900/90 border border-slate-800 text-[11px]">
                  <div className="flex items-center justify-between font-mono text-[10px]">
                    <span className="text-violet-300">{mem.action_taken}</span>
                    <span className="text-slate-500">{mem.incident_id}</span>
                  </div>
                  <div className="text-slate-200 font-medium mt-0.5">{mem.failure_mode}</div>
                  <div className="text-slate-400 text-[10px] mt-0.5">{mem.outcome}</div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-500">
              No historical incidents recorded yet for {machine.machine_id}. Once resolved, outcomes persist here to detect recurring failures.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
