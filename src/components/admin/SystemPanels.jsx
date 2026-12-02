// Panel de admin: salud de proveedores, de imports y del entorno.
// Sacado de src/pages/AdminDashboard.jsx (2026-10-04) sin cambios de lógica.

import { useTranslation } from 'react-i18next';
import { Loader2, CheckCircle2, AlertTriangle, XCircle, MinusCircle } from 'lucide-react';
import { fmtDate, fmtTime } from '@/components/admin/adminUtils';

// ── Health ────────────────────────────────────────────────────────────────────
const STATUS_META = {
  ok:           { icon: CheckCircle2,  cls: 'text-emerald-500', dot: 'bg-emerald-400',                badge: 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/20' },
  degraded:     { icon: AlertTriangle, cls: 'text-amber-500',   dot: 'bg-amber-400 animate-pulse',    badge: 'text-amber-600  dark:text-amber-400  bg-amber-50  dark:bg-amber-500/10  border-amber-200  dark:border-amber-500/20'  },
  down:         { icon: XCircle,       cls: 'text-rose-500',    dot: 'bg-rose-500  animate-pulse',    badge: 'text-rose-600   dark:text-rose-400   bg-rose-50   dark:bg-rose-500/10   border-rose-200   dark:border-rose-500/20'   },
  unconfigured: { icon: MinusCircle,   cls: 'text-slate-400',   dot: 'bg-slate-300 dark:bg-slate-600',badge: 'text-slate-500  dark:text-slate-400  bg-slate-50  dark:bg-slate-700/40  border-slate-200  dark:border-slate-600'      },
};

function HealthRow({ provider, status, latencyMs }) {
  const { t } = useTranslation();
  const meta  = STATUS_META[status] || STATUS_META.unconfigured;
  return (
    <div className="flex items-center gap-3 py-2.5 border-b border-slate-100 dark:border-slate-700/40 last:border-0">
      <div className={`w-2 h-2 rounded-full shrink-0 ${meta.dot}`} />
      <span className="text-sm font-semibold text-slate-700 dark:text-slate-200 w-32 shrink-0">{provider}</span>
      <span className={`text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full border ${meta.badge}`}>
        {t(`admin.health_${status}`, { defaultValue: status })}
      </span>
      <span className="ml-auto text-xs tabular-nums text-slate-400">
        {latencyMs != null ? `${latencyMs}ms` : '—'}
      </span>
    </div>
  );
}

export function HealthPanel({ health, loading, onRefresh }) {
  const { t } = useTranslation();
  return (
    <div className="bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/40 rounded-2xl p-5 shadow-xs">
      <div className="flex items-center justify-between mb-4">
        <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">{t('admin.api_health')}</p>
        <div className="flex items-center gap-2">
          {health?.cached && <span className="text-[10px] text-slate-400">{t('admin.health_cached')}</span>}
          {onRefresh && (
            <button onClick={onRefresh} className="text-[10px] font-semibold text-violet-500 hover:text-violet-700 transition-colors">
              {loading ? <Loader2 className="w-3 h-3 animate-spin inline" /> : t('admin.refresh')}
            </button>
          )}
        </div>
      </div>
      {loading ? (
        <div className="flex items-center gap-2 py-4">
          <Loader2 className="w-4 h-4 text-violet-400 animate-spin" />
          <span className="text-xs text-slate-400">Comprobando...</span>
        </div>
      ) : !health ? (
        <p className="text-xs text-slate-400 py-3">Sin datos — reinicia el servidor para activar este panel.</p>
      ) : (health.providers || []).map(p => (
        <HealthRow key={p.provider} {...p} />
      ))}
      {health?.checkedAt && (
        <p className="text-[10px] text-slate-400 mt-3">
          {t('admin.health_last_check')}: {fmtDate(health.checkedAt)} {fmtTime(health.checkedAt)}
        </p>
      )}
    </div>
  );
}

// ── CSV import health (últimos 30 días, desde import_logs) ───────────────────
export function ImportHealthPanel({ health }) {
  const { t } = useTranslation();
  if (!health) return null;
  const pct = (v) => (v == null ? '—' : `${v}%`);
  const rateColor = (v) => v == null ? 'text-slate-400'
    : v >= 90 ? 'text-emerald-600 dark:text-emerald-400'
    : v >= 70 ? 'text-amber-600 dark:text-amber-400'
    : 'text-rose-600 dark:text-rose-400';
  const failures = Object.entries(health.failuresByBroker || {}).sort(([, a], [, b]) => b - a);

  return (
    <div className="bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/40 rounded-2xl p-5 shadow-xs">
      <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-4">{t('admin.import_health_title')}</p>

      <div className="grid grid-cols-2 gap-4 mb-4">
        <div>
          <p className="text-[10px] uppercase tracking-wider text-slate-400">{t('admin.import_parse_rate')}</p>
          <p className={`text-xl font-black ${rateColor(health.parseSuccessRate)}`}>{pct(health.parseSuccessRate)}</p>
          <p className="text-[11px] text-slate-400">{t('admin.import_attempts', { n: health.parseAttempts || 0 })}</p>
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-wider text-slate-400">{t('admin.import_save_rate')}</p>
          <p className={`text-xl font-black ${rateColor(health.saveSuccessRate)}`}>{pct(health.saveSuccessRate)}</p>
          <p className="text-[11px] text-slate-400">{t('admin.import_attempts', { n: health.saveAttempts || 0 })}</p>
        </div>
      </div>

      {failures.length > 0 && (
        <div className="mb-3">
          <p className="text-[10px] uppercase tracking-wider text-slate-400 mb-1.5">{t('admin.import_failures_by_broker')}</p>
          <div className="flex flex-wrap gap-1.5">
            {failures.map(([broker, count]) => (
              <span key={broker} className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400">
                {broker}: {count}
              </span>
            ))}
          </div>
        </div>
      )}

      {(health.topUnrecognized || []).length > 0 && (
        <div>
          <p className="text-[10px] uppercase tracking-wider text-slate-400 mb-1.5">{t('admin.import_unrecognized')}</p>
          <div className="space-y-1">
            {health.topUnrecognized.map(({ description, count }) => (
              <div key={description} className="flex justify-between gap-3 text-[11px]">
                <span className="text-slate-600 dark:text-slate-300 truncate font-mono">{description}</span>
                <span className="text-slate-400 shrink-0">×{count}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Environment panel ─────────────────────────────────────────────────────────
export function EnvironmentPanel() {
  const rawUrl = import.meta.env.VITE_SUPABASE_URL || '';
  const sbProject = rawUrl.replace(/^https?:\/\//, '').split('.')[0] || '—';
  const items = [
    { label: 'Entorno', value: import.meta.env.MODE || 'production' },
    { label: 'Supabase project', value: `${sbProject}.supabase.co` },
    { label: 'User agent', value: navigator.userAgent.split(' ').slice(-2).join(' ') },
  ];
  return (
    <div className="bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/40 rounded-2xl p-5 shadow-xs">
      <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-4">Entorno y configuración</p>
      <div className="divide-y divide-slate-100 dark:divide-slate-700/40">
        {items.map(({ label, value }) => (
          <div key={label} className="flex justify-between items-center py-2.5">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{label}</span>
            <span className={`text-xs font-mono truncate max-w-[200px] ${value?.startsWith('✗') ? 'text-rose-500' : 'text-slate-700 dark:text-slate-300'}`}>{value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
