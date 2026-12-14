import { useRef, useState } from 'react';
import { Boxes, CheckCircle2, CircleDashed, KeyRound, Trash2, Upload, FolderGit2, Eye, EyeOff } from 'lucide-react';
import { MODEL_FILES } from '../lib/onnx.js';
import { idbSet, idbDelete, getCohereKey, setCohereKey } from '../lib/store.js';

export default function ModelManager({ bundle, reloadModels }) {
  const [key, setKey] = useState(getCohereKey());
  const [showKey, setShowKey] = useState(false);
  const [savedNote, setSavedNote] = useState('');
  const fileInputs = useRef({});

  const upload = async (spec, file) => {
    if (!file) return;
    const buf = await file.arrayBuffer();
    await idbSet(spec.key, buf);
    await reloadModels();
  };

  const remove = async (spec) => {
    await idbDelete(spec.key);
    await reloadModels();
  };

  const saveKey = () => {
    setCohereKey(key);
    setSavedNote(key.trim() ? 'Cohere key saved in this browser only.' : 'Cohere key removed. AI Analyst will use local templates.');
    setTimeout(() => setSavedNote(''), 3500);
  };

  return (
    <div className="space-y-5">
      <div className="glass animate-fadeUp p-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-400 to-indigo-500 shadow-lg shadow-cyan-500/25">
            <Boxes className="h-5 w-5 text-white" />
          </div>
          <div>
            <p className="text-sm font-bold text-white">Model files</p>
            <p className="text-xs text-slate-400">
              Upload here for instant use (stored in this browser), or commit the same files to{' '}
              <span className="font-mono text-slate-200">public/models/</span> in the GitHub repo so every visitor gets them.
            </p>
          </div>
          <span
            className={`ml-auto rounded-full px-3 py-1.5 text-[11px] font-bold ring-1 ${
              bundle?.ready
                ? 'bg-emerald-400/10 text-emerald-200 ring-emerald-300/30'
                : 'bg-amber-400/10 text-amber-200 ring-amber-300/30'
            }`}
          >
            {bundle?.ready ? 'Ready for real predictions' : 'Not ready yet'}
          </span>
        </div>

        {bundle?.error && (
          <p className="mt-4 rounded-xl bg-rose-400/10 px-4 py-3 text-sm text-rose-200 ring-1 ring-rose-300/25">{bundle.error}</p>
        )}

        <div className="mt-5 space-y-3">
          {MODEL_FILES.map((spec) => {
            const st = bundle?.status?.[spec.key];
            return (
              <div
                key={spec.key}
                className="flex flex-wrap items-center gap-3 rounded-2xl bg-white/[0.03] px-4 py-3.5 ring-1 ring-white/[0.07]"
              >
                {st?.loaded ? (
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-300" />
                ) : (
                  <CircleDashed className="h-5 w-5 shrink-0 text-slate-500" />
                )}
                <div className="min-w-0 flex-1 basis-full sm:basis-auto">
                  <p className="text-sm font-bold text-slate-100">
                    {spec.label}{' '}
                    {!spec.required && <span className="text-[11px] font-semibold text-slate-500">(optional)</span>}
                  </p>
                  <p className="font-mono text-[11px] text-slate-400">
                    public/models/{spec.file} - {spec.hint}
                  </p>
                </div>
                {st?.loaded && (
                  <span className="rounded-full bg-white/[0.05] px-2.5 py-1 text-[11px] font-bold text-slate-300 ring-1 ring-white/10">
                    {st.source === 'upload' ? 'Uploaded in browser' : 'From repo'}
                  </span>
                )}
                <input
                  ref={(el) => {
                    fileInputs.current[spec.key] = el;
                  }}
                  type="file"
                  accept={spec.kind === 'model' ? '.json,.onnx,application/json' : '.json,application/json'}
                  className="hidden"
                  onChange={(e) => {
                    upload(spec, e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
                <button
                  onClick={() => fileInputs.current[spec.key]?.click()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-400/15 px-3.5 py-2 text-xs font-bold text-cyan-100 ring-1 ring-cyan-300/35 transition hover:bg-cyan-400/25"
                >
                  <Upload className="h-3.5 w-3.5" /> Upload
                </button>
                {st?.source === 'upload' && (
                  <button
                    onClick={() => remove(spec)}
                    title="Remove uploaded copy"
                    className="rounded-xl bg-white/[0.04] p-2 text-slate-400 ring-1 ring-white/10 transition hover:text-rose-200"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <div className="mt-5 rounded-2xl bg-indigo-400/[0.07] p-4 ring-1 ring-indigo-300/20">
          <p className="flex items-center gap-2 text-sm font-bold text-indigo-100">
            <FolderGit2 className="h-4 w-4" /> How to get the model files from Colab
          </p>
          <p className="mt-1.5 text-[13px] leading-relaxed text-slate-300">
            Browsers cannot run .joblib files, so export the two trained models to JSON once in Colab (full snippet in the
            repo README - nothing to install), download <span className="font-mono">binary_model.json</span> and{' '}
            <span className="font-mono">multiclass_model.json</span>, then either upload them above or commit them to{' '}
            <span className="font-mono">public/models/</span> together with{' '}
            <span className="font-mono">features.json</span> and <span className="font-mono">top20_features.json</span>.
            Vercel serves them as static files and predictions run in the visitor's browser - no backend needed.
          </p>
        </div>
      </div>

      <div className="glass animate-fadeUp p-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-fuchsia-400 to-purple-600 shadow-lg shadow-fuchsia-500/25">
            <KeyRound className="h-5 w-5 text-white" />
          </div>
          <div>
            <p className="text-sm font-bold text-white">Cohere API key (AI Analyst)</p>
            <p className="text-xs text-slate-400">
              Stored only in this browser's local storage. Never commit it to GitHub - a key in frontend code is public.
            </p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2.5">
          <div className="relative min-w-0 flex-1 basis-full sm:basis-auto">
            <input
              type={showKey ? 'text' : 'password'}
              value={key}
              onChange={(e) => setKey(e.target.value)}
              placeholder="Paste your Cohere API key"
              className="w-full rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 pr-11 font-mono text-sm text-slate-100 placeholder:font-sans placeholder:text-slate-500 focus:border-fuchsia-300/50"
            />
            <button
              onClick={() => setShowKey(!showKey)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 transition hover:text-slate-200"
              title={showKey ? 'Hide key' : 'Show key'}
            >
              {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          <button
            onClick={saveKey}
            className="rounded-2xl bg-gradient-to-r from-fuchsia-400 to-purple-500 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-fuchsia-500/25 transition hover:brightness-110"
          >
            Save key
          </button>
        </div>
        {savedNote && <p className="mt-3 text-sm text-emerald-300">{savedNote}</p>}
        <p className="mt-3 text-xs leading-relaxed text-slate-500">
          Get a free trial key from dashboard.cohere.com. Without a key, the AI Analyst answers from local templates using
          the same aggregated statistics.
        </p>
      </div>
    </div>
  );
}
