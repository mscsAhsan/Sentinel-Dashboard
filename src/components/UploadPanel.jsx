import { useRef, useState } from 'react';
import { UploadCloud, Play, Pause, RotateCcw, Sparkles, FileSpreadsheet } from 'lucide-react';

const SPEEDS = [
  { label: '5 /s', value: 5 },
  { label: '20 /s', value: 20 },
  { label: '60 /s', value: 60 },
  { label: '240 /s', value: 240 },
  { label: 'Instant', value: 100000 },
];

export default function UploadPanel({
  bundle,
  onFile,
  onDemo,
  busy,
  progress,
  sourceName,
  total,
  revealedCount,
  playing,
  setPlaying,
  speed,
  setSpeed,
  onRestart,
}) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const ready = bundle?.ready;

  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onFile(file);
  };

  return (
    <div className="glass animate-fadeUp p-5">
      <div className="flex flex-wrap items-center gap-3">
        <div>
          <p className="text-sm font-bold text-white">Analyse network traffic</p>
          <p className="text-xs text-slate-400">
            Upload a CICFlowMeter CSV - predictions run locally in your browser
          </p>
        </div>
        {sourceName && (
          <span className="ml-auto inline-flex items-center gap-2 rounded-full bg-white/[0.05] px-3 py-1.5 text-xs font-semibold text-slate-200 ring-1 ring-white/10">
            <FileSpreadsheet className="h-3.5 w-3.5 text-cyan-300" />
            {sourceName}
          </span>
        )}
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        className={`mt-4 cursor-pointer rounded-2xl border-2 border-dashed px-4 py-6 text-center transition sm:px-6 sm:py-8 ${
          dragging
            ? 'border-cyan-300/70 bg-cyan-400/10'
            : 'border-white/12 bg-white/[0.02] hover:border-cyan-300/40 hover:bg-cyan-400/[0.04]'
        }`}
      >
        <UploadCloud className="mx-auto h-9 w-9 text-cyan-300" />
        <p className="mt-2 text-sm font-bold text-white">Drop a flow CSV here, or click to browse</p>
        <p className="mt-1 text-xs text-slate-400">
          {ready
            ? 'Models are loaded - the file will be scored by both LightGBM models.'
            : 'Models are not loaded yet - add them in Models & Settings first, or explore with demo data.'}
        </p>
        <input
          ref={inputRef}
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onFile(file);
            e.target.value = '';
          }}
        />
      </div>

      {busy && (
        <div className="mt-4">
          <div className="h-2 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-indigo-500 transition-all"
              style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-slate-400">
            Scoring flows... {progress.done.toLocaleString()} / {progress.total.toLocaleString()}
          </p>
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2.5">
        <button
          onClick={onDemo}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 px-4 py-2.5 text-sm font-bold text-amber-950 shadow-lg shadow-amber-500/20 transition hover:brightness-110"
        >
          <Sparkles className="h-4 w-4" /> Load demo data
        </button>

        {total > 0 && (
          <>
            <button
              onClick={() => setPlaying(!playing)}
              className="inline-flex items-center gap-2 rounded-xl bg-cyan-400/15 px-4 py-2.5 text-sm font-bold text-cyan-100 ring-1 ring-cyan-300/35 transition hover:bg-cyan-400/25"
            >
              {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              {playing ? 'Pause stream' : 'Play stream'}
            </button>
            <button
              onClick={onRestart}
              className="inline-flex items-center gap-2 rounded-xl bg-white/[0.05] px-4 py-2.5 text-sm font-bold text-slate-200 ring-1 ring-white/10 transition hover:bg-white/10"
            >
              <RotateCcw className="h-4 w-4" /> Restart
            </button>
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-slate-400">Speed</span>
              {SPEEDS.map((s) => (
                <button
                  key={s.label}
                  onClick={() => setSpeed(s.value)}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                    speed === s.value
                      ? 'bg-cyan-400/25 text-cyan-100 ring-1 ring-cyan-300/45'
                      : 'bg-white/[0.04] text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
            <span className="ml-auto font-mono text-xs text-slate-400">
              {revealedCount.toLocaleString()} / {total.toLocaleString()} flows shown
            </span>
          </>
        )}
      </div>
    </div>
  );
}
