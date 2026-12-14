import { Activity, Siren, ShieldCheck, Gauge } from 'lucide-react';

function Card({ icon: Icon, label, value, sub, gradient, glow }) {
  return (
    <div className="glass glass-hover animate-fadeUp overflow-hidden p-5">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">{label}</p>
          <p className="mt-2 font-mono text-3xl font-bold text-white">{value}</p>
          <p className="mt-1 text-xs text-slate-400">{sub}</p>
        </div>
        <div className={`flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br ${gradient} ${glow}`}>
          <Icon className="h-5 w-5 text-white" />
        </div>
      </div>
    </div>
  );
}

export default function StatCards({ stats, avgLatencyMs, demo }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Card
        icon={Activity}
        label="Flows analysed"
        value={stats.total.toLocaleString()}
        sub={demo ? 'Synthetic demo flows' : 'From the uploaded flow file'}
        gradient="from-cyan-400 to-sky-600"
        glow="shadow-lg shadow-cyan-500/25"
      />
      <Card
        icon={Siren}
        label="Attacks detected"
        value={stats.attackCount.toLocaleString()}
        sub={`${(stats.attackRate * 100).toFixed(1)}% of analysed traffic`}
        gradient="from-rose-400 to-red-600"
        glow="shadow-lg shadow-rose-500/25"
      />
      <Card
        icon={ShieldCheck}
        label="Benign flows"
        value={stats.benignCount.toLocaleString()}
        sub={`${stats.confirmed} confirmed - ${stats.dismissed} dismissed by analyst`}
        gradient="from-emerald-400 to-teal-600"
        glow="shadow-lg shadow-emerald-500/25"
      />
      <Card
        icon={Gauge}
        label="Inference latency"
        value={avgLatencyMs ? `${avgLatencyMs.toFixed(2)} ms` : '-'}
        sub="Average per flow, in-browser ONNX"
        gradient="from-violet-400 to-indigo-600"
        glow="shadow-lg shadow-violet-500/25"
      />
    </div>
  );
}
