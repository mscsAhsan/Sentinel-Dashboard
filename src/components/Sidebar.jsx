import { Shield, LayoutDashboard, ScanSearch, Bot, Boxes, CircleCheck, CircleAlert } from 'lucide-react';

const NAV = [
  { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { key: 'analyse', label: 'Analyse Traffic', icon: ScanSearch },
  { key: 'analyst', label: 'AI Analyst', icon: Bot },
  { key: 'models', label: 'Models & Settings', icon: Boxes },
];

export default function Sidebar({ view, setView, bundle, demo }) {
  const ready = bundle?.ready;
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-white/[0.07] bg-[#081120]/85 backdrop-blur-xl lg:flex">
      <div className="flex items-center gap-3 px-6 pb-2 pt-7">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-400 to-indigo-500 shadow-lg shadow-cyan-500/30">
          <Shield className="h-6 w-6 text-white" />
        </div>
        <div>
          <p className="text-lg font-extrabold tracking-wide text-white">SENTINEL</p>
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-slate-400">
            Explainable IDS
          </p>
        </div>
      </div>

      <nav className="mt-8 flex flex-col gap-1.5 px-4">
        {NAV.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setView(key)}
            className={`flex items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-semibold transition ${
              view === key
                ? 'bg-gradient-to-r from-cyan-400/20 to-indigo-500/10 text-white shadow-inner ring-1 ring-cyan-300/25'
                : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-100'
            }`}
          >
            <Icon className={`h-5 w-5 ${view === key ? 'text-cyan-300' : ''}`} />
            {label}
          </button>
        ))}
      </nav>

      <div className="mt-auto px-4 pb-6">
        <div className="glass p-4">
          <div className="flex items-center gap-2">
            {ready ? (
              <CircleCheck className="h-4 w-4 text-emerald-300" />
            ) : (
              <CircleAlert className="h-4 w-4 text-amber-300" />
            )}
            <p className="text-xs font-bold uppercase tracking-wider text-slate-300">
              {ready ? 'Models loaded' : 'Models not loaded'}
            </p>
            <span className={`ml-auto h-2 w-2 rounded-full ${ready ? 'bg-emerald-400 animate-pulseDot' : 'bg-amber-400'}`} />
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-400">
            {ready
              ? 'Binary + multiclass LightGBM running in your browser (ONNX).'
              : 'Add the model files in Models & Settings to run real predictions.'}
          </p>
          {demo && (
            <p className="mt-2 rounded-lg bg-amber-400/10 px-2.5 py-1.5 text-[11px] font-semibold text-amber-200 ring-1 ring-amber-300/25">
              Demo mode - synthetic data
            </p>
          )}
        </div>
        <p className="mt-4 px-1 text-[11px] leading-relaxed text-slate-500">
          Group D - ITU
          <br />
          Machine Learning / AI for Cybersecurity
        </p>
      </div>
    </aside>
  );
}
