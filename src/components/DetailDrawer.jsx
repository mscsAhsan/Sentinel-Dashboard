import { X, Lightbulb, ShieldAlert, Check, Ban } from 'lucide-react';
import { familyColor } from '../lib/colors.js';
import { explainVerdict, SUGGESTED_ACTIONS, formatNum } from '../lib/onnx.js';

export default function DetailDrawer({ verdict, bundle, analyst, setAnalyst, onClose }) {
  if (!verdict) return null;
  const reasons = explainVerdict(verdict, bundle);
  const judged = analyst[verdict.id];

  const judge = (value) =>
    setAnalyst((prev) => {
      const next = { ...prev };
      if (next[verdict.id] === value) delete next[verdict.id];
      else next[verdict.id] = value;
      return next;
    });

  return (
    <div className="fixed inset-0 z-40">
      <div className="absolute inset-0 bg-black/55 backdrop-blur-[2px]" onClick={onClose} />
      <aside className="absolute inset-y-0 right-0 flex w-full max-w-md animate-slideIn flex-col overflow-y-auto border-l border-white/10 bg-[#0a1424] p-6 shadow-2xl">
        <div className="flex items-start justify-between">
          <div>
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold"
              style={{ background: `${familyColor(verdict.verdict)}22`, color: familyColor(verdict.verdict) }}
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              {verdict.verdict}
            </span>
            <h3 className="mt-3 text-xl font-extrabold text-white">Alert detail</h3>
            <p className="text-xs text-slate-400">Flow #{verdict.id + 1}{verdict.demo ? ' - synthetic demo flow' : ''}</p>
          </div>
          <button onClick={onClose} className="rounded-xl bg-white/[0.05] p-2 text-slate-300 transition hover:bg-white/10">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-6 space-y-3">
          {[
            ['Source', `${verdict.srcIp}:${verdict.srcPort}`],
            ['Destination', `${verdict.dstIp}:${verdict.dstPort}`],
            ['Timestamp', verdict.timestamp || 'Not in file'],
            ['True label (if in file)', verdict.trueLabel || 'Unknown'],
            ['Binary model attack probability', `${(verdict.pAttack * 100).toFixed(2)}%`],
            ['Multiclass family', `${verdict.family} (${(verdict.familyProb * 100).toFixed(1)}%)`],
          ].map(([k, val]) => (
            <div key={k} className="flex items-center justify-between gap-4 rounded-xl bg-white/[0.035] px-4 py-2.5 ring-1 ring-white/[0.06]">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">{k}</span>
              <span className="text-right font-mono text-[13px] text-slate-100">{val}</span>
            </div>
          ))}
        </div>

        <div className="mt-6">
          <p className="flex items-center gap-2 text-sm font-bold text-white">
            <Lightbulb className="h-4 w-4 text-amber-300" /> Why was this flagged?
          </p>
          {reasons.length > 0 ? (
            <ul className="mt-3 space-y-2">
              {reasons.map((r) => (
                <li key={r.feature} className="rounded-xl bg-cyan-400/[0.06] px-4 py-2.5 text-[13px] leading-relaxed text-slate-200 ring-1 ring-cyan-300/15">
                  {r.text}
                </li>
              ))}
            </ul>
          ) : verdict.topValues ? (
            <div className="mt-3 space-y-2">
              <p className="text-[13px] leading-relaxed text-slate-400">
                Add <span className="font-mono text-slate-200">benign_reference.json</span> (Models &amp; Settings) to turn
                feature values into plain-language reasons. Top feature values for this flow:
              </p>
              {Object.entries(verdict.topValues)
                .slice(0, 6)
                .map(([f, val]) => (
                  <div key={f} className="flex justify-between rounded-xl bg-white/[0.035] px-4 py-2 text-[13px] ring-1 ring-white/[0.06]">
                    <span className="text-slate-400">{f}</span>
                    <span className="font-mono text-slate-100">{formatNum(val)}</span>
                  </div>
                ))}
            </div>
          ) : (
            <p className="mt-3 text-[13px] leading-relaxed text-slate-400">
              Demo flow - explanations appear for real model predictions on uploaded CSV files.
            </p>
          )}
          <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
            Reasons, not proof - the analyst makes the final call.
          </p>
        </div>

        <div className="mt-6 rounded-2xl bg-gradient-to-br from-rose-400/15 to-orange-400/10 p-4 ring-1 ring-rose-300/20">
          <p className="text-xs font-bold uppercase tracking-wider text-rose-200">Suggested action</p>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-100">
            {SUGGESTED_ACTIONS[verdict.verdict] || SUGGESTED_ACTIONS['Other attack']}
          </p>
          <p className="mt-2 text-[11px] text-slate-400">Sentinel never blocks automatically.</p>
        </div>

        {verdict.isAttack && (
          <div className="mt-6 grid grid-cols-2 gap-3 pb-4">
            <button
              onClick={() => judge('confirmed')}
              className={`flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold transition ${
                judged === 'confirmed'
                  ? 'bg-emerald-400 text-emerald-950'
                  : 'bg-emerald-400/15 text-emerald-200 ring-1 ring-emerald-300/35 hover:bg-emerald-400/25'
              }`}
            >
              <Check className="h-4 w-4" /> Confirm attack
            </button>
            <button
              onClick={() => judge('dismissed')}
              className={`flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold transition ${
                judged === 'dismissed'
                  ? 'bg-rose-400 text-rose-950'
                  : 'bg-rose-400/15 text-rose-200 ring-1 ring-rose-300/35 hover:bg-rose-400/25'
              }`}
            >
              <Ban className="h-4 w-4" /> False alarm
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
