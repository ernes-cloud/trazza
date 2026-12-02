import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BarChart, Bar, XAxis, Tooltip, ResponsiveContainer, Legend } from 'recharts';

/**
 * Embudo de activación + visitas diarias (panel de admin, pestaña Resumen).
 *
 * Datos: GET /api/admin/funnel (server/routes/adminFunnel.js). Qué cuenta en
 * cada paso lo decide server/lib/funnel.js — aquí solo se pinta.
 *
 * Por qué existe (2026-10-03): sin analítica no se veía que no había ni una
 * alta desde junio, ni que tres usuarios "abandonados" seguían entrando cada
 * semana (el login no se actualiza al volver con la sesión guardada).
 */

const STEP_KEYS = {
  registered: 'admin.funnel_registered',
  with_broker: 'admin.funnel_with_broker',
  with_portfolio: 'admin.funnel_with_portfolio',
  retained: 'admin.funnel_retained',
};

const pct = (n, d) => (d > 0 ? Math.round((n / d) * 100) : null);

export default function FunnelPanel({ fetcher }) {
  const { t, i18n } = useTranslation();
  const [data, setData] = useState(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let alive = true;
    const abort = new AbortController();
    (async () => {
      try {
        const resp = await fetcher('/api/admin/funnel', { signal: abort.signal });
        if (!resp.ok) throw new Error(String(resp.status));
        const json = await resp.json();
        if (alive) setData(json);
      } catch {
        // Un desmontaje aborta de verdad (req close → fetch AbortError), y no
        // marca error de red: solo un fallo real con el panel montado lo pinta.
        if (alive && !abort.signal.aborted) setError(true);
      }
    })();
    return () => { alive = false; abort.abort(); };
  }, [fetcher]);

  const card = 'bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/40 rounded-2xl p-5 shadow-xs';

  if (error) {
    return <div className={card}><p className="text-xs text-rose-500">{t('admin.funnel_error')}</p></div>;
  }
  if (!data) {
    return <div className={`${card} h-40 animate-pulse`} />;
  }

  const locale = i18n.language?.startsWith('es') ? 'es-ES' : 'en-US';
  const steps = data.steps || [];
  const top = steps[0]?.count || 0;
  const daily = (data.daily || []).map((d) => ({
    ...d,
    label: new Date(`${d.day}T12:00:00Z`).toLocaleDateString(locale, { day: 'numeric', month: 'short' }),
  }));
  const hasVisits = daily.some((d) => d.visitors != null);
  const visitorsTotal = daily.reduce((s, d) => s + (d.visitors || 0), 0);
  const signupsTotal = daily.reduce((s, d) => s + d.signups, 0);
  const daysSinceSignup = data.lastSignupAt
    ? Math.floor((Date.now() - new Date(data.lastSignupAt).getTime()) / 86_400_000)
    : null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      {/* Embudo */}
      <div className={card}>
        <div className="flex items-baseline justify-between mb-4 gap-3">
          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">{t('admin.funnel_title')}</p>
          <span className="text-[11px] text-slate-400 text-right">
            {t('admin.funnel_active_30', { n: data.activeLast30 })}
          </span>
        </div>
        <div className="space-y-3">
          {steps.map((s, i) => {
            const prev = i > 0 ? steps[i - 1].count : null;
            const conv = prev != null ? pct(s.count, prev) : null;
            const width = top > 0 ? Math.max(4, (s.count / top) * 100) : 0;
            return (
              <div key={s.key}>
                <div className="flex items-baseline justify-between text-xs mb-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">{t(STEP_KEYS[s.key])}</span>
                  <span className="tabular-nums text-slate-500">
                    <span className="font-black text-slate-900 dark:text-white">{s.count}</span>
                    {conv != null && <span className="ml-2 text-slate-400">{t('admin.funnel_from_prev', { pct: conv })}</span>}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-700/60 overflow-hidden">
                  <div className="h-full rounded-full bg-violet-500" style={{ width: `${width}%` }} />
                </div>
              </div>
            );
          })}
        </div>
        <p className="text-[10px] text-slate-400 mt-4 leading-relaxed">
          {t('admin.funnel_note', { n: data.excluded })}
        </p>
      </div>

      {/* Visitas vs altas */}
      <div className={card}>
        <div className="flex items-baseline justify-between mb-1 gap-3">
          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">{t('admin.funnel_visits_title')}</p>
          <span className="text-[11px] text-slate-400 tabular-nums text-right">
            {t('admin.funnel_visits_totals', { visitors: visitorsTotal, signups: signupsTotal })}
          </span>
        </div>
        <p className={`text-xs mb-3 ${daysSinceSignup == null || daysSinceSignup > 14 ? 'text-amber-600 dark:text-amber-400 font-semibold' : 'text-slate-500'}`}>
          {daysSinceSignup == null
            ? t('admin.funnel_last_signup_never')
            : t('admin.funnel_last_signup', { count: daysSinceSignup })}
        </p>
        {hasVisits ? (
          <ResponsiveContainer width="100%" height={150}>
            <BarChart data={daily} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
              <XAxis dataKey="label" tick={{ fontSize: 9, fill: '#94a3b8' }} interval={6} tickLine={false} axisLine={false} />
              <Tooltip
                contentStyle={{ background: '#1e293b', border: 'none', borderRadius: 8, fontSize: 11, color: '#e2e8f0' }}
                cursor={{ fill: 'rgba(148,163,184,0.12)' }}
              />
              <Legend wrapperStyle={{ fontSize: 10 }} iconSize={8} />
              <Bar dataKey="visitors" name={t('admin.funnel_visitors')} fill="#94a3b8" radius={[2, 2, 0, 0]} />
              <Bar dataKey="signups" name={t('admin.funnel_signups')} fill="#8b5cf6" radius={[2, 2, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-[150px] flex items-center justify-center">
            <p className="text-xs text-slate-400 text-center">{t('admin.funnel_no_visits')}</p>
          </div>
        )}
        <p className="text-[10px] text-slate-400 mt-2 leading-relaxed">{t('admin.funnel_visits_note')}</p>
      </div>

      {/* Origen de las altas */}
      {data.sources && (
        <div className={`${card} lg:col-span-2`}>
          <div className="flex items-baseline justify-between mb-4 gap-3">
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">
              {t('admin.funnel_sources_title', { days: data.sources.days })}
            </p>
            <span className="text-[11px] text-slate-400 tabular-nums">{t('admin.funnel_sources_total', { n: data.sources.total })}</span>
          </div>
          {data.sources.total === 0 ? (
            <p className="text-xs text-slate-400">{t('admin.funnel_sources_empty')}</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                {data.sources.channels.map((c) => (
                  <div key={c.key}>
                    <div className="flex items-baseline justify-between text-xs mb-1">
                      <span className="font-semibold text-slate-700 dark:text-slate-200">{t(`admin.funnel_src_${c.key}`)}</span>
                      <span className="tabular-nums font-black text-slate-900 dark:text-white">{c.count}</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-700/60 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${c.key === 'unknown' ? 'bg-slate-300 dark:bg-slate-600' : 'bg-violet-500'}`}
                        style={{ width: `${Math.max(4, (c.count / data.sources.total) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">{t('admin.funnel_sources_landings')}</p>
                {data.sources.landings.length === 0 ? (
                  <p className="text-xs text-slate-400">{t('admin.funnel_sources_no_landings')}</p>
                ) : (
                  <ul className="space-y-1.5">
                    {data.sources.landings.map((l) => (
                      <li key={l.path} className="flex items-baseline justify-between gap-3 text-xs">
                        <span className="font-mono text-slate-600 dark:text-slate-300 truncate min-w-0">{l.path}</span>
                        <span className="tabular-nums font-semibold text-slate-900 dark:text-white">{l.count}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
          <p className="text-[10px] text-slate-400 mt-4 leading-relaxed">{t('admin.funnel_sources_note')}</p>
        </div>
      )}
    </div>
  );
}
