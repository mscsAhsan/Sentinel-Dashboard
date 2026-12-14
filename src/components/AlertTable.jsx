import { useMemo, useState } from 'react';
import { Search, Check, X } from 'lucide-react';
import { familyColor } from '../lib/colors.js';

const FILTERS = [
  { key: 'all', label: 'All flows' },
  { key: 'attacks', label: 'Attacks' },
  { key: 'benign', label: 'Benign' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'dismissed', label: 'Dismissed' },
];

export default function AlertTable({ revealed, analyst, setAnalyst, onSelect }) {
  const [filter, setFilter] = useState('attacks');
  const [query, setQuery] = useState('');

  const rows = useMemo(() => {
    let list = [...revealed].reverse();
    if (filter === 'attacks') list = list.filter((v) => v.isAttack);
    if (filter === 'benign') list = list.filter((v) => !v.isAttack);
    if (filter === 'confirmed') list = list.filter((v) => analyst[v.id] === 'confirmed');
    if (filter === 'dismissed') list = list.filter((v) => analyst[v.id] === 'dismissed');
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      list = list.filter(
        (v) =>
          v.srcIp.toLowerCase().includes(q) ||
          v.dstIp.toLowerCase().includes(q) ||
          v.verdict.toLowerCase().includes(q)
      );
    }
    return list.slice(0, 200);
  }, [revealed, filter, query, analyst]);

  const judge = (id, value) =>
    setAnalyst((prev) => {
      const next = { ...prev };
      if (next[id] === value) delete next[id];
      else next[id] = value;
      return next;
    });

  return (
    <div className="glass animate-fadeUp p-5">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div>
          <p className="text-sm font-bold text-white">Live alert stream</p>
          <p className="text-xs text-slate-400">Click an alert for explanation and suggested action</p>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                filter === f.key
                  ? 'bg-cyan-400/20 text-cyan-100 ring-1 ring-cyan-300/40'
                  : 'bg-white/[0.04] text-slate-400 hover:text-slate-100'
              }`}
            >
              {f.label}
            </button>
          ))}
          <div className="relative w-full sm:w-auto">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search IP or family"
              className="w-full rounded-full border border-white/10 sm:w-44 bg-white/[0.04] py-1.5 pl-9 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-300/50"
            />
          </div>
        </div>
      </div>

      <div className="max-h-[520px] overflow-auto rounded-xl border border-white/[0.06]">
        <table className="w-full min-w-[640px] text-left text-[13px]">
          <thead className="sticky top-0 bg-[#0b1526]/95 backdrop-blur">
            <tr className="text-[11px] uppercase tracking-wider text-slate-500">
              <th className="px-4 py-3 font-bold">Verdict</th>
              <th className="px-4 py-3 font-bold">Source</th>
              <th className="px-4 py-3 font-bold">Destination</th>
              <th className="px-4 py-3 font-bold">Attack probability</th>
              <th className="px-4 py-3 font-bold">Analyst</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-slate-500">
                  Nothing here yet - upload a flow file or load demo data.
                </td>
              </tr>
            )}
            {rows.map((v) => (
              <tr
                key={v.id}
                onClick={() => onSelect(v)}
                className="animate-rowIn cursor-pointer border-t border-white/[0.05] transition hover:bg-cyan-400/[0.05]"
              >
                <td className="px-4 py-2.5">
                  <span
                    className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold"
                    style={{ background: `${familyColor(v.verdict)}22`, color: familyColor(v.verdict) }}
                  >
                    <span className="h-1.5 w-1.5 rounded-full" style={{ background: familyColor(v.verdict) }} />
                    {v.verdict}
                  </span>
                  {v.trueLabel && v.trueLabel !== v.verdict && (
                    <span className="ml-2 text-[11px] text-slate-500">true: {v.trueLabel}</span>
                  )}
                </td>
                <td className="px-4 py-2.5 font-mono text-slate-200">
                  {v.srcIp}
                  <span className="text-slate-500">:{v.srcPort}</span>
                </td>
                <td className="px-4 py-2.5 font-mono text-slate-300">
                  {v.dstIp}
                  <span className="text-slate-500">:{v.dstPort}</span>
                </td>
                <td className="px-4 py-2.5">
                  <div className="flex items-center gap-2">
                    <div className="h-1.5 w-24 overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.round(v.pAttack * 100)}%`,
                          background: v.isAttack ? '#fb4d6d' : '#34d399',
                        }}
                      />
                    </div>
                    <span className="font-mono text-xs text-slate-300">{(v.pAttack * 100).toFixed(1)}%</span>
                  </div>
                </td>
                <td className="px-4 py-2.5" onClick={(e) => e.stopPropagation()}>
                  {v.isAttack ? (
                    <div className="flex gap-1.5">
                      <button
                        onClick={() => judge(v.id, 'confirmed')}
                        title="Confirm attack"
                        className={`rounded-lg p-1.5 transition ${
                          analyst[v.id] === 'confirmed'
                            ? 'bg-emerald-400/25 text-emerald-200 ring-1 ring-emerald-300/50'
                            : 'bg-white/[0.04] text-slate-400 hover:text-emerald-200'
                        }`}
                      >
                        <Check className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => judge(v.id, 'dismissed')}
                        title="Dismiss as false alarm"
                        className={`rounded-lg p-1.5 transition ${
                          analyst[v.id] === 'dismissed'
                            ? 'bg-rose-400/25 text-rose-200 ring-1 ring-rose-300/50'
                            : 'bg-white/[0.04] text-slate-400 hover:text-rose-200'
                        }`}
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <span className="text-xs text-slate-600">-</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-[11px] text-slate-500">
        Showing latest {rows.length} matching flows. Confirm / dismiss feeds the false-alarm estimate in the AI Analyst.
      </p>
    </div>
  );
}
