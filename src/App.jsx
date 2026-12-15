import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Papa from 'papaparse';
import { Shield, LayoutDashboard, ScanSearch, Bot, Boxes, TriangleAlert, X, Download, RotateCcw } from 'lucide-react';
import Sidebar from './components/Sidebar.jsx';
import StatCards from './components/StatCards.jsx';
import { AttacksOverTime, FamilyDonut, TopSourceIps, LiveTrafficChart } from './components/Charts.jsx';
import AlertTable from './components/AlertTable.jsx';
import DetailDrawer from './components/DetailDrawer.jsx';
import UploadPanel from './components/UploadPanel.jsx';
import Analyst from './components/Analyst.jsx';
import ModelManager from './components/ModelManager.jsx';
import ThreatFeed from './components/ThreatFeed.jsx';
import LiveCapture from './components/LiveCapture.jsx';
import { loadModelBundle, predictRows } from './lib/onnx.js';
import { generateDemoVerdicts } from './lib/demo.js';
import { summariseStats } from './lib/cohere.js';

const VIEW_TITLES = {
  dashboard: ['Security Operations Dashboard', 'Live detection, attack patterns and global threat context'],
  analyse: ['Analyse Traffic', 'Upload flow data and watch the detector work in real time'],
  analyst: ['AI Analyst', 'Ask questions about the aggregated detection statistics'],
  models: ['Models & Settings', 'Model files, Cohere key and deployment notes'],
};

const MOBILE_NAV = [
  { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { key: 'analyse', label: 'Analyse', icon: ScanSearch },
  { key: 'analyst', label: 'AI Analyst', icon: Bot },
  { key: 'models', label: 'Models', icon: Boxes },
];

const MAX_ROWS = 250000;

export default function App() {
  const [view, setView] = useState('dashboard');
  const [bundle, setBundle] = useState(null);
  const [verdicts, setVerdicts] = useState([]);
  const [revealedCount, setRevealedCount] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(20);
  const [analyst, setAnalyst] = useState({});
  const [selected, setSelected] = useState(null);
  const [demo, setDemo] = useState(false);
  const [sourceName, setSourceName] = useState('');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [avgLatencyMs, setAvgLatencyMs] = useState(0);
  const [notice, setNotice] = useState(null);
  const [clock, setClock] = useState(new Date());
  const [live, setLive] = useState({
    connected: false,
    url: 'http://127.0.0.1:8765',
    error: null,
    agent: null,
    received: 0,
  });
  const [liveSeries, setLiveSeries] = useState([]);
  const bundleRef = useRef(null);
  const liveTimerRef = useRef(null);
  const liveSinceRef = useRef(0);
  const liveBusyRef = useRef(false);
  const verdictCountRef = useRef(0);

  const reloadModels = useCallback(async () => {
    const b = await loadModelBundle();
    bundleRef.current = b;
    setBundle(b);
    return b;
  }, []);

  useEffect(() => {
    reloadModels();
    const id = setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(id);
  }, [reloadModels]);

  // Streaming playback of scored flows.
  useEffect(() => {
    if (!playing) return undefined;
    const id = setInterval(() => {
      setRevealedCount((c) => {
        const next = Math.min(verdicts.length, c + Math.max(1, Math.round(speed / 10)));
        if (next >= verdicts.length) setPlaying(false);
        return next;
      });
    }, 100);
    return () => clearInterval(id);
  }, [playing, speed, verdicts.length]);

  const revealed = useMemo(() => verdicts.slice(0, revealedCount), [verdicts, revealedCount]);
  const stats = useMemo(() => summariseStats(revealed, analyst), [revealed, analyst]);

  const disconnectLive = useCallback(() => {
    if (liveTimerRef.current) clearInterval(liveTimerRef.current);
    liveTimerRef.current = null;
    setLive((l) => ({ ...l, connected: false, agent: null }));
  }, []);

  const startStream = (rows, { isDemo, name, latency }) => {
    disconnectLive();
    verdictCountRef.current = rows.length;
    setVerdicts(rows);
    setRevealedCount(0);
    setAnalyst({});
    setSelected(null);
    setDemo(isDemo);
    setSourceName(name);
    setAvgLatencyMs(latency || 0);
    setPlaying(true);
  };

  const onDemo = () => {
    setNotice(null);
    startStream(generateDemoVerdicts(900), {
      isDemo: true,
      name: 'Synthetic demo traffic (900 flows)',
      latency: 0,
    });
    setView('analyse');
  };

  const onFile = (file) => {
    setNotice(null);
    const current = bundleRef.current;
    if (!current?.ready) {
      setNotice({
        type: 'warn',
        text: 'Models are not loaded yet, so this file cannot be scored. Add the model files in Models & Settings (upload or commit to public/models/), then upload the CSV again. Demo data works without models.',
      });
      setView('models');
      return;
    }
    setBusy(true);
    setProgress({ done: 0, total: 0 });
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h) => h.trim(),
      complete: async (result) => {
        try {
          let rows = result.data.filter((r) => r && Object.keys(r).length > 3);
          let capped = false;
          if (rows.length > MAX_ROWS) {
            rows = rows.slice(0, MAX_ROWS);
            capped = true;
          }
          if (rows.length === 0) throw new Error('No data rows found in this CSV.');
          setProgress({ done: 0, total: rows.length });
          const { verdicts: scored, missingFeatures, avgLatencyMs: latency } = await predictRows(
            rows,
            current,
            (done, total) => setProgress({ done, total })
          );
          startStream(scored, { isDemo: false, name: file.name, latency });
          setView('analyse');
          const notes = [];
          if (capped) notes.push(`File capped at ${MAX_ROWS.toLocaleString()} flows for browser performance.`);
          if (missingFeatures > 0)
            notes.push('Some model features were missing in the CSV and treated as 0 - check the column names match CICFlowMeter output.');
          if (notes.length) setNotice({ type: 'warn', text: notes.join(' ') });
        } catch (e) {
          setNotice({ type: 'error', text: `Could not analyse this file: ${e.message}` });
        } finally {
          setBusy(false);
        }
      },
      error: (e) => {
        setBusy(false);
        setNotice({ type: 'error', text: `CSV parse error: ${e.message}` });
      },
    });
  };

  // Live capture: poll the local agent for completed flows, score them with
  // the in-browser models and append them to the stream in real time.
  const pollLive = useCallback(async (baseUrl) => {
    if (liveBusyRef.current) return;
    liveBusyRef.current = true;
    try {
      const [flowsRes, statusRes] = await Promise.all([
        fetch(`${baseUrl}/api/flows?since=${liveSinceRef.current}`),
        fetch(`${baseUrl}/api/status`),
      ]);
      if (!flowsRes.ok || !statusRes.ok) throw new Error(`Agent answered ${flowsRes.status}`);
      const flowsData = await flowsRes.json();
      const agent = await statusRes.json();
      liveSinceRef.current = flowsData.lastSeq;
      setLive((l) => ({ ...l, agent, error: null }));

      const rows = (flowsData.flows || []).map((r) => ({
        ...r,
        Label: '', // live traffic has no ground-truth label
        Timestamp: r._ts ? new Date(r._ts * 1000).toISOString() : r.Timestamp,
      }));
      let attackCount = 0;
      if (rows.length > 0 && bundleRef.current?.ready) {
        const { verdicts: scored, avgLatencyMs: latency } = await predictRows(rows, bundleRef.current);
        const offset = verdictCountRef.current;
        const shifted = scored.map((v, i) => ({ ...v, id: offset + i }));
        attackCount = shifted.filter((v) => v.isAttack).length;
        verdictCountRef.current += shifted.length;
        setVerdicts((prev) => [...prev, ...shifted].slice(-20000));
        setRevealedCount(verdictCountRef.current);
        setAvgLatencyMs(latency);
        setLive((l) => ({ ...l, received: l.received + shifted.length }));
      }
      setLiveSeries((prev) =>
        [...prev, { t: Date.now(), flows: rows.length, attacks: attackCount }].slice(-90)
      );
    } catch (e) {
      setLive((l) => ({
        ...l,
        error:
          'Cannot reach the agent. Check that sentinel_agent.py is running on this PC in an admin PowerShell, ' +
          'and that the dashboard is open in a browser on the same PC. If the browser still blocks it, run the dashboard locally (npm run dev).',
      }));
    } finally {
      liveBusyRef.current = false;
    }
  }, []);

  const connectLive = () => {
    const current = bundleRef.current;
    if (!current?.ready) {
      setNotice({
        type: 'warn',
        text: 'Load the model files first (green Ready status in Models & Settings), then press Connect for live capture.',
      });
      setView('models');
      return;
    }
    const baseUrl = live.url.replace(/\/+$/, '');
    setNotice(null);
    setPlaying(false);
    setVerdicts([]);
    setRevealedCount(0);
    setAnalyst({});
    setSelected(null);
    setDemo(false);
    setSourceName('Live capture - this PC');
    verdictCountRef.current = 0;
    liveSinceRef.current = 0;
    setLiveSeries([]);
    setLive((l) => ({ ...l, connected: true, error: null, agent: null, received: 0 }));
    pollLive(baseUrl);
    liveTimerRef.current = setInterval(() => pollLive(baseUrl), 2000);
  };

  // Download the current session (revealed verdicts) as a CSV report.
  const saveSession = () => {
    const rows = verdicts.slice(0, revealedCount);
    if (rows.length === 0) return;
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const header = ['id', 'timestamp', 'source_ip', 'source_port', 'destination_ip', 'destination_port',
      'true_label', 'verdict', 'family', 'family_confidence', 'attack_probability', 'analyst_decision'];
    const lines = rows.map((v) => [
      v.id, v.timestamp, v.srcIp, v.srcPort, v.dstIp, v.dstPort,
      v.trueLabel, v.verdict, v.family,
      v.familyProb?.toFixed(4), v.pAttack?.toFixed(4), analyst[v.id] || '',
    ].map(esc).join(','));
    const blob = new Blob([[header.join(','), ...lines].join('\n')], { type: 'text/csv' });
    const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `sentinel-session-${stamp}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  // Clear everything and start from scratch: verdicts, charts, live feed.
  const startFresh = () => {
    if (verdicts.length > 0 && !window.confirm('Clear all current data and start from scratch? Save the session first if you need it.')) return;
    disconnectLive();
    setPlaying(false);
    setVerdicts([]);
    setRevealedCount(0);
    setAnalyst({});
    setSelected(null);
    setDemo(false);
    setSourceName('');
    setAvgLatencyMs(0);
    setNotice(null);
    setLiveSeries([]);
    verdictCountRef.current = 0;
    liveSinceRef.current = 0;
  };

  const [title, subtitle] = VIEW_TITLES[view];

  return (
    <div className="min-h-screen">
      <Sidebar view={view} setView={setView} bundle={bundle} demo={demo} />

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 border-b border-white/[0.06] bg-[#070d1a]/80 backdrop-blur-xl">
          <div className="mx-auto flex max-w-[1500px] items-center gap-4 px-4 py-4 sm:px-6">
            <div className="flex items-center gap-3 lg:hidden">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 to-indigo-500">
                <Shield className="h-5 w-5 text-white" />
              </div>
            </div>
            <div>
              <h1 className="text-lg font-extrabold text-white sm:text-xl">{title}</h1>
              <p className="hidden text-xs text-slate-400 sm:block">{subtitle}</p>
            </div>
                        <div className="ml-auto flex items-center gap-2 sm:gap-3">
              {(verdicts.length > 0 || live.connected) && (
                <>
                  <button
                    onClick={saveSession}
                    disabled={revealedCount === 0}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.05] px-3 py-1.5 text-[11px] font-bold text-slate-200 ring-1 ring-white/10 transition hover:bg-white/[0.1] disabled:opacity-40"
                    title="Download the current session as a CSV report"
                  >
                    <Download className="h-3.5 w-3.5" /> <span className="hidden sm:inline">Save session</span>
                  </button>
                  <button
                    onClick={startFresh}
                    className="inline-flex items-center gap-1.5 rounded-full bg-rose-400/10 px-3 py-1.5 text-[11px] font-bold text-rose-200 ring-1 ring-rose-300/30 transition hover:bg-rose-400/20"
                    title="Clear all data and start from scratch"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> <span className="hidden sm:inline">Start fresh</span>
                  </button>
                </>
              )}
              {demo && verdicts.length > 0 && (
                <span className="hidden rounded-full bg-amber-400/10 px-3 py-1.5 text-[11px] font-bold text-amber-200 ring-1 ring-amber-300/30 sm:inline">
                  Demo data - synthetic
                </span>
              )}
              <span
                className={`hidden items-center gap-2 rounded-full px-3 py-1.5 text-[11px] font-bold ring-1 sm:inline-flex ${
                  bundle?.ready
                    ? 'bg-emerald-400/10 text-emerald-200 ring-emerald-300/30'
                    : 'bg-amber-400/10 text-amber-200 ring-amber-300/30'
                }`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${bundle?.ready ? 'bg-emerald-400 animate-pulseDot' : 'bg-amber-400'}`} />
                {bundle?.ready ? 'Models live' : 'Models pending'}
              </span>
              <span className="font-mono text-sm font-semibold text-slate-300">
                {clock.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
              </span>
            </div>
          </div>
          <nav className="flex gap-1.5 overflow-x-auto px-4 pb-3 lg:hidden">
            {MOBILE_NAV.map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                onClick={() => setView(key)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold transition ${
                  view === key ? 'bg-cyan-400/20 text-cyan-100 ring-1 ring-cyan-300/40' : 'bg-white/[0.04] text-slate-400'
                }`}
              >
                <Icon className="h-4 w-4" /> {label}
              </button>
            ))}
          </nav>
        </header>

        <main className="mx-auto max-w-[1500px] space-y-5 px-4 py-6 sm:px-6">
          {notice && (
            <div
              className={`flex items-start gap-3 rounded-2xl px-4 py-3.5 text-sm leading-relaxed ring-1 ${
                notice.type === 'error'
                  ? 'bg-rose-400/10 text-rose-100 ring-rose-300/30'
                  : 'bg-amber-400/10 text-amber-100 ring-amber-300/30'
              }`}
            >
              <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0" />
              <p className="flex-1">{notice.text}</p>
              <button onClick={() => setNotice(null)} className="shrink-0 rounded-lg p-1 transition hover:bg-white/10">
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {view === 'dashboard' && (
            <>
              <LiveCapture
                live={live}
                setUrl={(url) => setLive((l) => ({ ...l, url }))}
                onConnect={connectLive}
                onDisconnect={disconnectLive}
              />
              {(live.connected || liveSeries.length > 0) && (
                <LiveTrafficChart series={liveSeries} connected={live.connected} />
              )}
              <StatCards stats={stats} avgLatencyMs={avgLatencyMs} demo={demo} />
              {verdicts.length === 0 && !live.connected && (
                <div className="glass animate-fadeUp flex flex-wrap items-center gap-4 p-6">
                  <div className="flex-1">
                    <p className="text-base font-extrabold text-white">No traffic analysed yet</p>
                    <p className="mt-1 max-w-xl text-sm leading-relaxed text-slate-400">
                      Upload a CICFlowMeter CSV on the Analyse page to score it with the trained LightGBM models, or load
                      synthetic demo data to explore the dashboard immediately.
                    </p>
                  </div>
                  <div className="flex gap-2.5">
                    <button
                      onClick={() => setView('analyse')}
                      className="rounded-xl bg-gradient-to-r from-cyan-400 to-indigo-500 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-cyan-500/25 transition hover:brightness-110"
                    >
                      Analyse traffic
                    </button>
                    <button
                      onClick={onDemo}
                      className="rounded-xl bg-amber-400/15 px-5 py-3 text-sm font-bold text-amber-100 ring-1 ring-amber-300/35 transition hover:bg-amber-400/25"
                    >
                      Load demo data
                    </button>
                  </div>
                </div>
              )}
              <div className="grid gap-5 xl:grid-cols-3">
                <AttacksOverTime revealed={revealed} />
                <FamilyDonut revealed={revealed} />
              </div>
              <div className="grid gap-5 xl:grid-cols-3">
                <div className="xl:col-span-2">
                  <AlertTable revealed={revealed} analyst={analyst} setAnalyst={setAnalyst} onSelect={setSelected} />
                </div>
                <TopSourceIps revealed={revealed} />
              </div>
              <ThreatFeed />
            </>
          )}

          {view === 'analyse' && (
            <>
              <LiveCapture
                live={live}
                setUrl={(url) => setLive((l) => ({ ...l, url }))}
                onConnect={connectLive}
                onDisconnect={disconnectLive}
              />
              {(live.connected || liveSeries.length > 0) && (
                <LiveTrafficChart series={liveSeries} connected={live.connected} />
              )}
              <UploadPanel
                bundle={bundle}
                onFile={onFile}
                onDemo={onDemo}
                busy={busy}
                progress={progress}
                sourceName={sourceName}
                total={verdicts.length}
                revealedCount={revealedCount}
                playing={playing}
                setPlaying={setPlaying}
                speed={speed}
                setSpeed={setSpeed}
                onRestart={() => {
                  setRevealedCount(0);
                  setPlaying(true);
                }}
              />
              <StatCards stats={stats} avgLatencyMs={avgLatencyMs} demo={demo} />
              <div className="grid gap-5 xl:grid-cols-3">
                <AttacksOverTime revealed={revealed} />
                <FamilyDonut revealed={revealed} />
              </div>
              <div className="grid gap-5 xl:grid-cols-3">
                <div className="xl:col-span-2">
                  <AlertTable revealed={revealed} analyst={analyst} setAnalyst={setAnalyst} onSelect={setSelected} />
                </div>
                <TopSourceIps revealed={revealed} />
              </div>
            </>
          )}

          {view === 'analyst' && <Analyst revealed={revealed} analyst={analyst} demo={demo} />}

          {view === 'models' && <ModelManager bundle={bundle} reloadModels={reloadModels} />}

          <footer className="pb-4 pt-2 text-center text-[11px] leading-relaxed text-slate-600">
            Sentinel - Explainable IDS with Mini-SIEM Dashboard - Group D, ITU. Predictions run locally in the browser;
            uploaded files never leave this device.
          </footer>
        </main>
      </div>

      <DetailDrawer
        verdict={selected}
        bundle={bundle}
        analyst={analyst}
        setAnalyst={setAnalyst}
        onClose={() => setSelected(null)}
      />
    </div>
  );
}
