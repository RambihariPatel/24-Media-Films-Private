import React, { useState } from 'react';
import { Check, Code2, Copy, Download } from 'lucide-react';

export default function OpenUSDViewer({ usda = '', revision = 0 }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(usda);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard unavailable
    }
  };

  const handleDownload = () => {
    const blob = new Blob([usda], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `smart_factory_live_rev${revision}.usda`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="rounded-xl border border-nv-border bg-nv-panel overflow-hidden flex flex-col">
      <div className="px-4 py-2.5 border-b border-nv-border bg-[#0a101b]/90 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Code2 className="w-4 h-4 text-nv-green" />
          <span className="text-xs font-bold uppercase tracking-wider text-white">
            Live OpenUSD Scene Sublayer (`live_state.usda`)
          </span>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-nv-green border border-slate-700">
            rev #{revision}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={handleCopy}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-200 transition"
          >
            {copied ? <Check className="w-3 h-3 text-nv-green" /> : <Copy className="w-3 h-3" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
          <button
            onClick={handleDownload}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-nv-green/15 hover:bg-nv-green/25 text-[11px] text-nv-green border border-nv-green/40 transition"
          >
            <Download className="w-3 h-3" />
            Download .usda
          </button>
        </div>
      </div>

      <pre className="p-3.5 text-[11px] leading-relaxed font-mono text-emerald-200/90 bg-[#060a11] overflow-auto max-h-[260px]">
        {usda || '#usda 1.0\n# Waiting for OpenUSD Digital Twin synchronization...'}
      </pre>
    </div>
  );
}
