import React, { useState } from 'react';
import { CheckCircle2, ShieldAlert, ShieldCheck, XCircle } from 'lucide-react';

export default function HitlApprovalQueue({
  pendingApprovals = [],
  incidents = [],
  onDecide,
}) {
  const [notes, setNotes] = useState({});
  const [submitting, setSubmitting] = useState(null);

  if (!pendingApprovals.length) {
    return (
      <div className="rounded-xl border border-nv-border bg-nv-panel p-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-white">
              Human-in-the-Loop (HITL) Governance Gate
            </h2>
            <p className="text-xs text-slate-400">
              No critical PLC actions awaiting approval. Inject a High/Critical fault scenario above to test operator sign-off.
            </p>
          </div>
        </div>
        <span className="text-[11px] font-mono px-2.5 py-1 rounded bg-emerald-500/10 text-emerald-300 border border-emerald-500/30">
          IEC-61508 ACTIVE
        </span>
      </div>
    );
  }

  const submit = async (proposalId, approved) => {
    setSubmitting(proposalId);
    try {
      await onDecide(proposalId, approved, notes[proposalId] || '');
    } finally {
      setSubmitting(null);
    }
  };

  return (
    <div className="rounded-xl border-2 border-red-500/50 bg-gradient-to-br from-red-950/35 via-nv-panel to-nv-panel p-4 space-y-3 shadow-xl shadow-red-950/20">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ShieldAlert className="w-5 h-5 text-red-400 animate-pulse" />
          <h2 className="text-sm font-bold text-white uppercase tracking-wide">
            Human-in-the-Loop Approval Required ({pendingApprovals.length})
          </h2>
        </div>
        <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-red-500/20 text-red-200 border border-red-500/40">
          NeMo Guardrails Gate
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3">
        {pendingApprovals.map((prop) => {
          const parentIncident = incidents.find((i) => i.incident_id === prop.incident_id);
          const pred = parentIncident?.prediction;

          return (
            <div
              key={prop.proposal_id}
              className="rounded-lg border border-red-500/30 bg-[#0a101b]/95 p-3.5 space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-red-500/20 text-red-300 border border-red-500/40">
                      {prop.severity}
                    </span>
                    <span className="text-xs font-mono text-nv-green">{prop.machine_id}</span>
                    <span className="text-xs text-slate-400">{prop.usd_prim_path}</span>
                  </div>
                  <h3 className="text-sm font-bold text-white mt-1">{prop.action_title}</h3>
                  <p className="text-xs text-slate-300 mt-0.5">{prop.description}</p>
                </div>

                <div className="text-right text-xs font-mono">
                  <div className="text-emerald-400 font-bold">
                    Est. Saved: ${prop.estimated_cost_savings_usd.toLocaleString()}
                  </div>
                  <div className="text-slate-400">
                    Downtime: ~{prop.estimated_downtime_min} min
                  </div>
                </div>
              </div>

              {pred && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs bg-slate-900/80 border border-slate-800 rounded-md p-2.5">
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase">Failure Mode</span>
                    <span className="text-slate-100 font-medium">{pred.failure_mode}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase">
                      Failure Prob / RUL
                    </span>
                    <span className="font-mono text-amber-300 font-semibold">
                      {(pred.failure_probability * 100).toFixed(0)}% · RUL {pred.estimated_rul_hours}h
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase">RAG Source</span>
                    <span className="font-mono text-cyan-300">
                      {pred.citations?.[0]?.doc_id || 'SOP-GEN'}
                    </span>
                  </div>
                </div>
              )}

              <div className="text-xs bg-slate-950/70 border border-slate-800 rounded-md p-2.5 space-y-1.5">
                <div className="text-[10px] font-mono uppercase text-nv-green">
                  NVIDIA Nemotron Decision Reasoning ({prop.inference_provider})
                </div>
                <p className="text-slate-200 leading-relaxed">{prop.reasoning}</p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {prop.guardrail_checks.map((chk, idx) => (
                    <span
                      key={idx}
                      className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700"
                    >
                      {chk}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <input
                  type="text"
                  placeholder="Optional operator audit note..."
                  value={notes[prop.proposal_id] || ''}
                  onChange={(e) =>
                    setNotes((prev) => ({ ...prev, [prop.proposal_id]: e.target.value }))
                  }
                  className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-nv-green"
                />
                <button
                  disabled={submitting === prop.proposal_id}
                  onClick={() => submit(prop.proposal_id, true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-nv-green hover:bg-nv-glow text-black font-bold text-xs transition disabled:opacity-50"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Approve & Execute PLC
                </button>
                <button
                  disabled={submitting === prop.proposal_id}
                  onClick={() => submit(prop.proposal_id, false)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-red-500/20 hover:text-red-300 hover:border-red-500/40 text-slate-300 border border-slate-700 text-xs font-medium transition disabled:opacity-50"
                >
                  <XCircle className="w-4 h-4" />
                  Reject
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
