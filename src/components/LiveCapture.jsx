import { Radio, PlugZap, Unplug, CircleAlert } from 'lucide-react';

export default function LiveCapture({ live, setUrl, onConnect, onDisconnect }) {
  const { connected, url, error, agent, received } = live;
  return (
    <div className="glass animate-fadeUp p-5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-400 to-red-600 shadow-lg shadow-rose-500/25">
          <Radio className="h-5 w-5 text-white" />
        </div>
        <div>
          <p className="flex items-center gap-2 text-sm font-bold text-white">
            Live Capture - this PC
            {connected && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-400/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-rose-200 ring-1 ring-rose-300/30">
                <span className="h-1.5 w-1.5 rounded-full bg-rose-400 animate-pulseDot" /> Live
              </span>
            )}
          </p>
          <p className="text-xs text-slate-400">
            Run <span className="font-mono text-slate-200">sentinel_agent.py</span> on this PC, then connect - alerts
            stream in as flows complete, no CSV upload.
          </p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2.5 sm:ml-auto sm:w-auto">
          <input
            type="text"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            disabled={connected}
            className="w-full rounded-xl border border-white/10 sm:w-52 bg-white/[0.04] px-3.5 py-2.5 font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:border-rose-300/50 disabled:opacity-50"
            placeholder="http://127.0.0.1:8765"
          />
          {connected ? (
            <button
              onClick={onDisconnect}
              className="inline-flex items-center gap-2 rounded-xl bg-rose-400/15 px-4 py-2.5 text-sm font-bold text-rose-100 ring-1 ring-rose-300/40 transition hover:bg-rose-400/25"
            >
              <Unplug className="h-4 w-4" /> Disconnect
            </button>
          ) : (
            <button
              onClick={onConnect}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-rose-400 to-red-500 px-4 py-2.5 text-sm font-bold text-white shadow-lg shadow-rose-500/25 transition hover:brightness-110"
            >
              <PlugZap className="h-4 w-4" /> Connect live
            </button>
          )}
        </div>
      </div>

      {connected && agent && (
        <div className="mt-4 flex flex-wrap gap-x-6 gap-y-1.5 rounded-xl bg-emerald-400/[0.06] px-4 py-3 text-xs text-slate-300 ring-1 ring-emerald-300/20">
          <span>
            Agent packets: <b className="font-mono text-white">{agent.packets.toLocaleString()}</b>
          </span>
          <span>
            Active flows: <b className="font-mono text-white">{agent.activeFlows.toLocaleString()}</b>
          </span>
          <span>
            Completed flows: <b className="font-mono text-white">{agent.completedFlows.toLocaleString()}</b>
          </span>
          <span>
            Scored in dashboard: <b className="font-mono text-white">{received.toLocaleString()}</b>
          </span>
          <span className="text-slate-500">A flow appears a few seconds after it ends (idle timeout).</span>
        </div>
      )}

      {error && (
        <p className="mt-4 flex items-start gap-2 rounded-xl bg-amber-400/10 px-4 py-3 text-[13px] leading-relaxed text-amber-100 ring-1 ring-amber-300/25">
          <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}
