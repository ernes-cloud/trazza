// Panel de admin: consola de logs en vivo del server.
// Sacado de src/pages/AdminDashboard.jsx (2026-10-04) sin cambios de lógica.

import { useState, useEffect, useRef } from 'react';
import { RefreshCw, XCircle, Terminal, WifiOff, Trash2 } from 'lucide-react';
import { supabase } from '@/lib/customSupabaseClient';

// ── Log level / service metadata ──────────────────────────────────────────────
const LOG_LEVEL = {
  ok:    { dot: 'bg-emerald-400',        text: 'text-emerald-400', badge: 'OK'   },
  info:  { dot: 'bg-slate-400',          text: 'text-slate-400',   badge: 'INFO' },
  warn:  { dot: 'bg-amber-400',          text: 'text-amber-400',   badge: 'WARN' },
  error: { dot: 'bg-rose-500 animate-pulse', text: 'text-rose-400', badge: 'ERR' },
};

const LOG_SERVICE = {
  email:  'text-blue-400',
  ai:     'text-violet-400',
  import: 'text-emerald-400',
  auth:   'text-amber-400',
  system: 'text-slate-500',
};

// ── useLogStream — streams /api/admin/logs via fetch+ReadableStream ────────────
function useLogStream(enabled) {
  const [logs,      setLogs]      = useState([]);
  const [connected, setConnected] = useState(false);
  const [error,     setError]     = useState(null);
  const [retryAt,   setRetryAt]   = useState(0); // bump to force reconnect
  const cancelRef = useRef(false);
  const readerRef = useRef(null);

  useEffect(() => {
    if (!enabled) return;
    cancelRef.current = false;
    setError(null);

    const connect = async () => {
      try {
        // SSE GET — no Content-Type on the request, proper Accept header
        const { data: { session } } = await supabase.auth.getSession();
        const resp = await fetch('/api/admin/logs', {
          headers: {
            'Accept': 'text/event-stream',
            ...(session?.access_token ? { 'Authorization': `Bearer ${session.access_token}` } : {}),
          },
        });

        if (!resp.ok || !resp.body) {
          let detail = '';
          try { const b = await resp.json(); detail = b.error || ''; } catch {}
          setError(`HTTP ${resp.status}${detail ? ` — ${detail}` : ''}`);
          setConnected(false);
          return;
        }

        setConnected(true);
        setError(null);

        const reader = resp.body.getReader();
        readerRef.current = reader;
        const dec = new TextDecoder();
        let buf = '';

        while (!cancelRef.current) {
          const { done, value } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          const parts = buf.split('\n\n');
          buf = parts.pop();
          for (const part of parts) {
            const line = part.trim();
            if (!line.startsWith('data: ')) continue;
            try {
              const parsed = JSON.parse(line.slice(6));
              if (parsed.type === 'init') {
                setLogs(parsed.entries.slice(-500));
              } else {
                setLogs(prev => [...prev.slice(-499), parsed]);
              }
            } catch {}
          }
        }
      } catch (err) {
        if (!cancelRef.current) setError(err.message || 'Error de red');
      } finally {
        if (!cancelRef.current) setConnected(false);
      }
    };

    connect();
    return () => {
      cancelRef.current = true;
      readerRef.current?.cancel().catch(() => {});
      setConnected(false);
    };
  }, [enabled, retryAt]);

  return {
    logs, connected, error,
    clear:   () => setLogs([]),
    reconnect: () => { setError(null); setRetryAt(n => n + 1); },
  };
}

// ── LogConsole ────────────────────────────────────────────────────────────────
export function LogConsole({ enabled }) {
  const { logs, connected, error, clear, reconnect } = useLogStream(enabled);
  const [filter, setFilter]        = useState('all'); // all | email | ai | system
  const [levelFilter, setLevelFilter] = useState('all');
  const bottomRef = useRef(null);
  const [autoScroll, setAutoScroll] = useState(true);

  useEffect(() => {
    if (autoScroll) bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs, autoScroll]);

  const visible = logs.filter(e => {
    if (filter !== 'all' && e.service !== filter) return false;
    if (levelFilter !== 'all' && e.level !== levelFilter) return false;
    return true;
  });

  const fmtTs = (iso) => {
    const d = new Date(iso);
    return d.toTimeString().slice(0, 8) + '.' + String(d.getMilliseconds()).padStart(3, '0');
  };

  const FILTERS    = [
    { v: 'all',    l: 'Todo' },
    { v: 'email',  l: 'Email' },
    { v: 'ai',     l: 'IA' },
    { v: 'import', l: 'Import' },
    { v: 'system', l: 'Sistema' },
  ];
  const LVL_FILTERS = [
    { v: 'all',   l: 'Todos' },
    { v: 'ok',    l: 'OK' },
    { v: 'error', l: 'Errores' },
    { v: 'warn',  l: 'Avisos' },
  ];

  return (
    <div className="bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/40 rounded-2xl shadow-xs overflow-hidden">
      {/* Header */}
      <div className="flex flex-wrap items-center gap-3 px-5 py-3.5 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-2 mr-auto">
          <Terminal className="w-4 h-4 text-slate-400" />
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">Consola en tiempo real</span>
          <span className={`flex items-center gap-1.5 text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
            connected
              ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/20'
              : 'text-slate-400 bg-slate-100 dark:bg-slate-700/40 border-slate-200 dark:border-slate-600'
          }`}>
            {connected
              ? <><span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse inline-block" />{' '}LIVE</>
              : <><WifiOff className="w-3 h-3" />{' '}{error ? 'Error' : 'Conectando…'}</>}
          </span>
        </div>

        {/* Filtros servicio */}
        <div className="flex items-center gap-0.5 p-0.5 bg-slate-100 dark:bg-slate-700/40 rounded-lg">
          {FILTERS.map(({ v, l }) => (
            <button key={v} onClick={() => setFilter(v)}
              className={`px-2.5 py-1 rounded-md text-[10px] font-bold transition-all ${
                filter === v
                  ? 'bg-white dark:bg-slate-600 text-slate-700 dark:text-white shadow-xs'
                  : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
              }`}>
              {l}
            </button>
          ))}
        </div>

        {/* Filtros nivel */}
        <div className="flex items-center gap-0.5 p-0.5 bg-slate-100 dark:bg-slate-700/40 rounded-lg">
          {LVL_FILTERS.map(({ v, l }) => (
            <button key={v} onClick={() => setLevelFilter(v)}
              className={`px-2.5 py-1 rounded-md text-[10px] font-bold transition-all ${
                levelFilter === v
                  ? 'bg-white dark:bg-slate-600 text-slate-700 dark:text-white shadow-xs'
                  : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
              }`}>
              {l}
            </button>
          ))}
        </div>

        <button onClick={clear} title="Limpiar consola"
          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors">
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Terminal */}
      <div
        className="h-[480px] overflow-y-auto bg-slate-950 font-mono text-[11px] leading-5"
        onScroll={(e) => {
          const el = e.currentTarget;
          const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
          setAutoScroll(atBottom);
        }}
      >
        {!enabled && (
          <div className="flex items-center justify-center h-full text-slate-600">
            Activa esta pestaña para conectar la consola.
          </div>
        )}
        {enabled && !connected && error && (
          <div className="flex flex-col items-center justify-center h-full gap-3 text-center px-6">
            <XCircle className="w-8 h-8 text-rose-500/60" />
            <div>
              <p className="text-rose-400 font-semibold text-sm">No se pudo conectar al stream de logs</p>
              <p className="text-slate-600 text-[11px] font-mono mt-1 break-all">{error}</p>
              <p className="text-slate-700 text-[10px] mt-2">Asegúrate de que el servidor está corriendo y reinicia si acabas de hacer cambios.</p>
            </div>
            <button onClick={reconnect}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm font-semibold transition-colors border border-slate-700">
              <RefreshCw className="w-3.5 h-3.5" />
              Reconectar
            </button>
          </div>
        )}
        {enabled && visible.length === 0 && !error && (
          <div className="flex items-center justify-center h-full text-slate-600 text-[11px]">
            {connected ? 'Esperando eventos…' : 'Conectando con el servidor…'}
          </div>
        )}
        {visible.map((entry) => {
          const lvl = LOG_LEVEL[entry.level] || LOG_LEVEL.info;
          const svcCls = LOG_SERVICE[entry.service] || 'text-slate-500';
          return (
            <div key={entry.id} className="flex items-start gap-2 px-4 py-[3px] hover:bg-white/3 group">
              {/* timestamp */}
              <span className="shrink-0 text-slate-600 select-none w-[88px]">{fmtTs(entry.ts)}</span>
              {/* level dot + badge */}
              <span className={`shrink-0 font-bold w-8 ${lvl.text}`}>{lvl.badge}</span>
              {/* service */}
              <span className={`shrink-0 w-14 ${svcCls}`}>[{entry.service}]</span>
              {/* message */}
              <span className="text-slate-300 min-w-0 break-all">{entry.message}</span>
              {/* meta */}
              {entry.meta && (
                <span className="shrink-0 text-slate-600 group-hover:text-slate-500 transition-colors truncate max-w-[200px]">
                  {JSON.stringify(entry.meta)}
                </span>
              )}
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {/* Footer */}
      <div className="px-5 py-2 border-t border-slate-800 bg-slate-950 flex items-center justify-between">
        <span className="text-[10px] text-slate-600 font-mono">
          {visible.length} entradas {filter !== 'all' ? `· filtro: ${filter}` : ''} {levelFilter !== 'all' ? `· nivel: ${levelFilter}` : ''}
        </span>
        <button
          onClick={() => setAutoScroll(v => !v)}
          className={`text-[10px] font-semibold transition-colors ${autoScroll ? 'text-emerald-500' : 'text-slate-500 hover:text-slate-300'}`}
        >
          {autoScroll ? '⬇ Auto-scroll ON' : '⬇ Auto-scroll OFF'}
        </button>
      </div>
    </div>
  );
}
