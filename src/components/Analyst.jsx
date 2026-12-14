import { useEffect, useRef, useState } from 'react';
import { Bot, Send, User, Sparkles, Lock } from 'lucide-react';
import { askAnalyst, summariseStats } from '../lib/cohere.js';
import { getCohereKey } from '../lib/store.js';

const QUICK_PROMPTS = [
  'Give me a summary of the current traffic',
  'Which IPs should I block first?',
  'What is the false-alarm rate?',
  'Recommended actions?',
  'What attacks might the model miss?',
];

export default function Analyst({ revealed, analyst, demo }) {
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      text: 'I am the Sentinel AI analyst. I only see aggregated statistics - counts, attack families and top source IPs - never raw flows. Ask me for a summary, blocking advice, or the false-alarm rate.',
      source: 'template',
    },
  ]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const endRef = useRef(null);
  const hasKey = !!getCohereKey();

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, busy]);

  const send = async (text) => {
    const question = (text ?? input).trim();
    if (!question || busy) return;
    setInput('');
    setMessages((m) => [...m, { role: 'user', text: question }]);
    setBusy(true);
    try {
      const stats = summariseStats(revealed, analyst);
      const answer = await askAnalyst(question, stats, { apiKey: getCohereKey(), demo });
      setMessages((m) => [...m, { role: 'assistant', text: answer.text, source: answer.source }]);
    } catch (e) {
      setMessages((m) => [
        ...m,
        { role: 'assistant', text: `${e.message} Falling back to local answers - remove or fix the key in Models & Settings.`, source: 'error' },
      ]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="glass animate-fadeUp flex h-[calc(100dvh-230px)] min-h-[480px] flex-col p-4 sm:p-5 lg:h-[calc(100vh-190px)]">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-400 to-indigo-500 shadow-lg shadow-cyan-500/25">
          <Bot className="h-5 w-5 text-white" />
        </div>
        <div>
          <p className="text-sm font-bold text-white">AI Analyst</p>
          <p className="text-xs text-slate-400">
            {hasKey ? 'Powered by Cohere (command-a-03-2025)' : 'Local template mode - add a Cohere key in Models & Settings'}
          </p>
        </div>
        <span className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-emerald-400/10 px-3 py-1.5 text-[11px] font-bold text-emerald-200 ring-1 ring-emerald-300/25">
          <Lock className="h-3.5 w-3.5" /> Aggregated data only
        </span>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {QUICK_PROMPTS.map((p) => (
          <button
            key={p}
            onClick={() => send(p)}
            className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-slate-300 ring-1 ring-white/10 transition hover:bg-cyan-400/10 hover:text-cyan-100"
          >
            <Sparkles className="h-3.5 w-3.5 text-cyan-300" /> {p}
          </button>
        ))}
      </div>

      <div className="mt-4 flex-1 space-y-4 overflow-y-auto pr-1">
        {messages.map((m, i) => (
          <div key={i} className={`flex gap-3 ${m.role === 'user' ? 'flex-row-reverse' : ''}`}>
            <div
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                m.role === 'user' ? 'bg-indigo-500/25 text-indigo-200' : 'bg-cyan-400/15 text-cyan-200'
              }`}
            >
              {m.role === 'user' ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
            </div>
            <div
              className={`max-w-[85%] whitespace-pre-wrap sm:max-w-[78%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                m.role === 'user'
                  ? 'bg-indigo-500/20 text-indigo-50 ring-1 ring-indigo-300/25'
                  : 'bg-white/[0.045] text-slate-100 ring-1 ring-white/[0.08]'
              }`}
            >
              {m.text}
              {m.role === 'assistant' && m.source && (
                <p className="mt-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  {m.source === 'cohere' ? 'Cohere AI' : m.source === 'error' ? 'Error' : 'Local template'}
                </p>
              )}
            </div>
          </div>
        ))}
        {busy && (
          <div className="flex items-center gap-3 text-sm text-slate-400">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-cyan-400/15 text-cyan-200">
              <Bot className="h-4 w-4 animate-pulse" />
            </div>
            Analysing aggregated statistics...
          </div>
        )}
        <div ref={endRef} />
      </div>

      <form
        className="mt-4 flex gap-2.5"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about the current traffic, top threats, false alarms..."
          className="flex-1 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-300/50"
        />
        <button
          type="submit"
          disabled={busy}
          className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-400 to-indigo-500 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-cyan-500/25 transition hover:brightness-110 disabled:opacity-50"
        >
          <Send className="h-4 w-4" /> Ask
        </button>
      </form>
    </div>
  );
}
