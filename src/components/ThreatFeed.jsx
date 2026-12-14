import { useEffect, useState } from 'react';
import { Globe2, RefreshCw, RadioTower } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import { fetchTopAttackers, geolocate } from '../lib/threat.js';

const tooltipStyle = {
  background: 'rgba(8,17,32,.95)',
  border: '1px solid rgba(148,184,255,.25)',
  borderRadius: 12,
  color: '#e6eef8',
  fontSize: 12,
};

export default function ThreatFeed() {
  const [rows, setRows] = useState([]);
  const [geo, setGeo] = useState({});
  const [updatedAt, setUpdatedAt] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const data = await fetchTopAttackers(10);
      setRows(data);
      setUpdatedAt(new Date());
      setError(null);
      const geos = {};
      await Promise.all(
        data.slice(0, 6).map(async (r) => {
          const g = await geolocate(r.ip);
          if (g) geos[r.ip] = g;
        })
      );
      setGeo(geos);
    } catch (e) {
      setError('Live threat feed could not be reached from this browser. It will retry automatically.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    const id = setInterval(load, 5 * 60 * 1000);
    return () => clearInterval(id);
  }, []);

  const chartData = [...rows].slice(0, 8).reverse();

  return (
    <div className="glass animate-fadeUp p-5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-fuchsia-400 to-purple-600 shadow-lg shadow-fuchsia-500/25">
          <RadioTower className="h-5 w-5 text-white" />
        </div>
        <div>
          <p className="flex items-center gap-2 text-sm font-bold text-white">
            Live global threat feed
            <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-400/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-rose-200 ring-1 ring-rose-300/30">
              <span className="h-1.5 w-1.5 rounded-full bg-rose-400 animate-pulseDot" /> Live
            </span>
          </p>
          <p className="text-xs text-slate-400">
            Top attacking IPs right now - SANS Internet Storm Center (DShield), free public API
          </p>
        </div>
        <div className="ml-auto flex items-center gap-3">
          {updatedAt && (
            <span className="text-[11px] text-slate-500">
              Updated {updatedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
            </span>
          )}
          <button
            onClick={load}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white/[0.05] px-3 py-2 text-xs font-bold text-slate-200 ring-1 ring-white/10 transition hover:bg-white/10"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
      </div>

      {error && <p className="mt-4 rounded-xl bg-amber-400/10 px-4 py-3 text-sm text-amber-200 ring-1 ring-amber-300/25">{error}</p>}

      {!error && rows.length > 0 && (
        <div className="mt-4 grid gap-5 xl:grid-cols-2">
          <ResponsiveContainer width="100%" height={264}>
            <BarChart data={chartData} layout="vertical" margin={{ top: 0, right: 16, left: 8, bottom: 0 }}>
              <CartesianGrid stroke="rgba(148,184,255,.09)" horizontal={false} />
              <XAxis type="number" tick={{ fill: '#7d8ea8', fontSize: 11 }} tickLine={false} axisLine={false} />
              <YAxis
                type="category"
                dataKey="ip"
                width={104}
                tick={{ fill: '#c4d3e8', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'rgba(217,70,239,.06)' }} />
              <Bar dataKey="attacks" fill="#e879f9" radius={[0, 6, 6, 0]} name="Attack targets" />
            </BarChart>
          </ResponsiveContainer>

          <div className="max-h-[264px] overflow-auto rounded-xl border border-white/[0.06]">
            <table className="w-full min-w-[480px] text-left text-[13px]">
              <thead className="sticky top-0 bg-[#0b1526]/95">
                <tr className="text-[11px] uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-2.5 font-bold">Attacking IP</th>
                  <th className="px-4 py-2.5 font-bold">Location</th>
                  <th className="px-4 py-2.5 text-right font-bold">Reports</th>
                  <th className="px-4 py-2.5 text-right font-bold">Last seen</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.ip} className="border-t border-white/[0.05]">
                    <td className="px-4 py-2 font-mono text-slate-100">{r.ip}</td>
                    <td className="px-4 py-2 text-slate-400">
                      {geo[r.ip] ? (
                        <span className="inline-flex items-center gap-1.5">
                          <Globe2 className="h-3.5 w-3.5 text-slate-500" />
                          {[geo[r.ip].city, geo[r.ip].country].filter(Boolean).join(', ') || '-'}
                        </span>
                      ) : (
                        '-'
                      )}
                    </td>
                    <td className="px-4 py-2 text-right font-mono text-slate-200">{r.reports.toLocaleString()}</td>
                    <td className="px-4 py-2 text-right font-mono text-slate-400">{r.lastSeen}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
        External context only - this feed is separate from Sentinel model predictions and refreshes every 5 minutes.
      </p>
    </div>
  );
}
