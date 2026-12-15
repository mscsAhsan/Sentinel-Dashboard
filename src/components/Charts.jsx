import { useMemo } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
} from 'recharts';
import { familyColor } from '../lib/colors.js';

const tooltipStyle = {
  background: 'rgba(8,17,32,.95)',
  border: '1px solid rgba(148,184,255,.25)',
  borderRadius: 12,
  color: '#e6eef8',
  fontSize: 12,
};

function Panel({ title, sub, children, className = '' }) {
  return (
    <div className={`glass animate-fadeUp p-5 ${className}`}>
      <p className="text-sm font-bold text-white">{title}</p>
      <p className="mb-3 text-xs text-slate-400">{sub}</p>
      {children}
    </div>
  );
}

function Empty({ text }) {
  return (
    <div className="flex h-[220px] items-center justify-center rounded-xl border border-dashed border-white/10 text-sm text-slate-500">
      {text}
    </div>
  );
}

export function AttacksOverTime({ revealed }) {
  const { data, mode } = useMemo(() => {
    const attacks = revealed.filter((v) => v.isAttack);
    const withTs = attacks.filter((v) => v.timestamp && !Number.isNaN(Date.parse(v.timestamp)));
    if (withTs.length > attacks.length * 0.6 && withTs.length > 0) {
      const buckets = new Map();
      for (const v of withTs) {
        const d = new Date(v.timestamp);
        const key = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
        buckets.set(key, (buckets.get(key) || 0) + 1);
      }
      return {
        mode: 'Attack flows per minute (flow timestamps)',
        data: [...buckets.entries()].sort().map(([t, attacksCount]) => ({ t, attacks: attacksCount })),
      };
    }
    const sliceSize = Math.max(1, Math.ceil(revealed.length / 24));
    const out = [];
    for (let i = 0; i < revealed.length; i += sliceSize) {
      const slice = revealed.slice(i, i + sliceSize);
      out.push({ t: `${i + 1}`, attacks: slice.filter((v) => v.isAttack).length });
    }
    return { mode: 'Attack flows per playback batch (no timestamps in file)', data: out };
  }, [revealed]);

  return (
    <Panel title="Attacks over time" sub={mode} className="xl:col-span-2">
      {data.length === 0 ? (
        <Empty text="Upload a flow file or load demo data to see live traffic" />
      ) : (
        <ResponsiveContainer width="100%" height={240}>
          <AreaChart data={data} margin={{ top: 6, right: 10, left: -14, bottom: 0 }}>
            <defs>
              <linearGradient id="attackFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#fb4d6d" stopOpacity={0.55} />
                <stop offset="100%" stopColor="#fb4d6d" stopOpacity={0.03} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="rgba(148,184,255,.09)" vertical={false} />
            <XAxis dataKey="t" tick={{ fill: '#7d8ea8', fontSize: 11 }} tickLine={false} axisLine={false} minTickGap={32} />
            <YAxis tick={{ fill: '#7d8ea8', fontSize: 11 }} tickLine={false} axisLine={false} allowDecimals={false} />
            <Tooltip contentStyle={tooltipStyle} />
            <Area type="monotone" dataKey="attacks" stroke="#fb4d6d" strokeWidth={2.4} fill="url(#attackFill)" name="Attacks" />
          </AreaChart>
        </ResponsiveContainer>
      )}
    </Panel>
  );
}

export function LiveTrafficChart({ series, connected }) {
  const data = useMemo(() => {
    const cutoff = Date.now() - 90000;
    return series
      .filter((p) => p.t >= cutoff)
      .map((p) => ({
        time: new Date(p.t).toLocaleTimeString([], { minute: '2-digit', second: '2-digit' }),
        // Cap the plotted height: a reconnect can deliver thousands of
        // backlog flows in one poll, which would crush the live line flat.
        // The real counts stay in rawFlows/rawAttacks for the tooltip.
        flows: Math.min(p.flows, 60),
        attacks: Math.min(p.attacks, 60),
        rawFlows: p.flows,
        rawAttacks: p.attacks,
      }));
  }, [series]);
  const last = data[data.length - 1];

  return (
    <Panel
      title="Live traffic from agent"
      sub={
        connected
          ? `Flows and attacks received every 2 seconds${last ? ` - latest: ${last.rawFlows} flows, ${last.rawAttacks} attacks` : ''}`
          : 'Connect Live Capture to see your PC traffic here in real time'
      }
    >
      {data.length === 0 ? (
        <Empty text={connected ? 'Waiting for the first completed flows from the agent...' : 'Not connected to the agent'} />
      ) : (
        <ResponsiveContainer width="100%" height={220}>
          <AreaChart data={data} margin={{ top: 6, right: 10, left: -14, bottom: 0 }}>
            <defs>
              <linearGradient id="liveFlowsFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#22d3ee" stopOpacity={0.45} />
                <stop offset="100%" stopColor="#22d3ee" stopOpacity={0.03} />
              </linearGradient>
              <linearGradient id="liveAttacksFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#fb4d6d" stopOpacity={0.6} />
                <stop offset="100%" stopColor="#fb4d6d" stopOpacity={0.03} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="rgba(148,184,255,.09)" vertical={false} />
            <XAxis dataKey="time" tick={{ fill: '#7d8ea8', fontSize: 11 }} tickLine={false} axisLine={false} minTickGap={40} />
            <YAxis tick={{ fill: '#7d8ea8', fontSize: 11 }} tickLine={false} axisLine={false} allowDecimals={false} />
            <Tooltip
              contentStyle={tooltipStyle}
              formatter={(value, name, item) => [
                name === 'Flows / 2s' ? item.payload.rawFlows : item.payload.rawAttacks,
                name,
              ]}
            />
            <Area type="monotone" dataKey="flows" stroke="#22d3ee" strokeWidth={2.2} fill="url(#liveFlowsFill)" name="Flows / 2s" isAnimationActive={false} />
            <Area type="monotone" dataKey="attacks" stroke="#fb4d6d" strokeWidth={2.4} fill="url(#liveAttacksFill)" name="Attacks / 2s" isAnimationActive={false} />
          </AreaChart>
        </ResponsiveContainer>
      )}
    </Panel>
  );
}

export function FamilyDonut({ revealed }) {
  const data = useMemo(() => {
    const counts = {};
    for (const v of revealed) if (v.isAttack) counts[v.verdict] = (counts[v.verdict] || 0) + 1;
    return Object.entries(counts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [revealed]);
  const total = data.reduce((s, d) => s + d.value, 0);

  return (
    <Panel title="Attack families" sub="Share of detected attacks">
      {data.length === 0 ? (
        <Empty text="No attacks detected yet" />
      ) : (
        <div className="flex flex-col items-center gap-2 sm:flex-row">
          <div className="w-full sm:w-[58%]">
            <ResponsiveContainer width="100%" height={240}>
              <PieChart>
                <Pie data={data} dataKey="value" nameKey="name" innerRadius={62} outerRadius={92} paddingAngle={3} stroke="none">
                  {data.map((d) => (
                    <Cell key={d.name} fill={familyColor(d.name)} />
                  ))}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <ul className="w-full flex-1 space-y-2 sm:w-auto">
            {data.map((d) => (
              <li key={d.name} className="flex items-center gap-2 text-xs">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: familyColor(d.name) }} />
                <span className="font-semibold text-slate-200">{d.name}</span>
                <span className="ml-auto font-mono text-slate-400">
                  {d.value.toLocaleString()} ({total ? ((d.value / total) * 100).toFixed(0) : 0}%)
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Panel>
  );
}

export function TopSourceIps({ revealed }) {
  const data = useMemo(() => {
    const counts = {};
    for (const v of revealed) if (v.isAttack) counts[v.srcIp] = (counts[v.srcIp] || 0) + 1;
    return Object.entries(counts)
      .map(([ip, alerts]) => ({ ip, alerts }))
      .sort((a, b) => b.alerts - a.alerts)
      .slice(0, 6)
      .reverse();
  }, [revealed]);

  return (
    <Panel title="Top attacking source IPs" sub="Alerts per source address">
      {data.length === 0 ? (
        <Empty text="No attacking IPs yet" />
      ) : (
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={data} layout="vertical" margin={{ top: 0, right: 16, left: 8, bottom: 0 }}>
            <CartesianGrid stroke="rgba(148,184,255,.09)" horizontal={false} />
            <XAxis type="number" tick={{ fill: '#7d8ea8', fontSize: 11 }} tickLine={false} axisLine={false} allowDecimals={false} />
            <YAxis type="category" dataKey="ip" width={104} tick={{ fill: '#c4d3e8', fontSize: 11, fontFamily: 'JetBrains Mono' }} tickLine={false} axisLine={false} />
            <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'rgba(34,211,238,.06)' }} />
            <Bar dataKey="alerts" fill="#22d3ee" radius={[0, 6, 6, 0]} name="Alerts" />
          </BarChart>
        </ResponsiveContainer>
      )}
    </Panel>
  );
}
