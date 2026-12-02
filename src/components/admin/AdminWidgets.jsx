// Panel de admin: piezas de UI compartidas por las pestañas (botones, tarjetas, planes).
// Sacado de src/pages/AdminDashboard.jsx (2026-10-04) sin cambios de lógica.

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Loader2, CheckCircle2, XCircle, ChevronUp, ChevronDown, ArrowUpDown, Clock } from 'lucide-react';
import { AreaChart, Area, ResponsiveContainer, Tooltip } from 'recharts';
import { fmtNum } from '@/components/admin/adminUtils';

// ── Tab button ────────────────────────────────────────────────────────────────
export function TabButton({ active, onClick, icon: Icon, label, count }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
        active
          ? 'bg-white dark:bg-slate-800 text-violet-600 dark:text-violet-400 shadow-xs border border-slate-200/80 dark:border-slate-700/60'
          : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-white/50 dark:hover:bg-slate-800/50'
      }`}
    >
      <Icon className="w-4 h-4" />
      {label}
      {count != null && (
        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
          active
            ? 'bg-violet-100 dark:bg-violet-500/20 text-violet-600 dark:text-violet-400'
            : 'bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400'
        }`}>{fmtNum(count)}</span>
      )}
    </button>
  );
}

// ── StatCard ─────────────────────────────────────────────────────────────────
export function StatCard({ icon: Icon, label, value, sub, accent = 'violet' }) {
  const accents = {
    violet:  'bg-violet-100  dark:bg-violet-500/15  text-violet-600  dark:text-violet-400',
    blue:    'bg-blue-100    dark:bg-blue-500/15    text-blue-600    dark:text-blue-400',
    emerald: 'bg-emerald-100 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
    amber:   'bg-amber-100   dark:bg-amber-500/15   text-amber-600   dark:text-amber-400',
    rose:    'bg-rose-100    dark:bg-rose-500/15    text-rose-600    dark:text-rose-400',
  };
  return (
    <div className="bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/40 rounded-2xl p-5 shadow-xs">
      <div className="flex items-center gap-3 mb-3">
        <div className={`p-2 rounded-xl ${accents[accent]}`}><Icon className="w-4 h-4" /></div>
        <span className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">{label}</span>
      </div>
      <p className="text-3xl font-extrabold text-slate-900 dark:text-white tabular-nums">{value}</p>
      {sub && <p className="text-[11px] text-slate-400 mt-1">{sub}</p>}
    </div>
  );
}

// ── InsightCard ───────────────────────────────────────────────────────────────
const INSIGHT_CLR = {
  violet:  { grad: 'from-violet-50  to-purple-50  dark:from-violet-900/20  dark:to-purple-900/15',  border: 'border-violet-200  dark:border-violet-500/20',  text: 'text-violet-700  dark:text-violet-300'  },
  emerald: { grad: 'from-emerald-50 to-teal-50    dark:from-emerald-900/20 dark:to-teal-900/15',    border: 'border-emerald-200 dark:border-emerald-500/20', text: 'text-emerald-700 dark:text-emerald-300' },
  blue:    { grad: 'from-blue-50    to-indigo-50  dark:from-blue-900/20    dark:to-indigo-900/15',  border: 'border-blue-200    dark:border-blue-500/20',    text: 'text-blue-700    dark:text-blue-300'    },
  amber:   { grad: 'from-amber-50   to-orange-50  dark:from-amber-900/20   dark:to-orange-900/15', border: 'border-amber-200   dark:border-amber-500/20',   text: 'text-amber-700   dark:text-amber-300'   },
};

export function InsightCard({ label, value, sub, color = 'violet' }) {
  const c = INSIGHT_CLR[color] || INSIGHT_CLR.violet;
  return (
    <div className={`rounded-2xl p-4 border bg-linear-to-br ${c.grad} ${c.border}`}>
      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">{label}</p>
      <p className={`text-2xl font-extrabold tabular-nums ${c.text}`}>{value}</p>
      {sub && <p className="text-[10px] text-slate-400 mt-1">{sub}</p>}
    </div>
  );
}

// ── GrowthChart ───────────────────────────────────────────────────────────────
export function GrowthChart({ data = [], last7d = 0, last30d = 0 }) {
  const { t } = useTranslation();
  return (
    <div className="bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/40 rounded-2xl p-5 shadow-xs">
      <div className="flex items-center justify-between mb-4">
        <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">
          {t('admin.growth_title')}
        </p>
        <div className="flex gap-4">
          <span className="text-xs text-slate-400">
            7d: <span className="font-bold text-emerald-500">{t('admin.growth_7d', { n: last7d })}</span>
          </span>
          <span className="text-xs text-slate-400">
            30d: <span className="font-bold text-violet-500">{t('admin.growth_30d', { n: last30d })}</span>
          </span>
        </div>
      </div>
      {data.length > 0 ? (
        <ResponsiveContainer width="100%" height={80}>
          <AreaChart data={data} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="growthGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%"  stopColor="#8b5cf6" stopOpacity={0.35} />
                <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
              </linearGradient>
            </defs>
            <Area type="monotone" dataKey="count" stroke="#8b5cf6" strokeWidth={2}
              fill="url(#growthGrad)" dot={false} activeDot={{ r: 4, fill: '#8b5cf6' }} />
            <Tooltip
              contentStyle={{ background: '#1e293b', border: 'none', borderRadius: 8, fontSize: 11, color: '#e2e8f0' }}
              formatter={(v) => [v, 'nuevos usuarios']}
            />
          </AreaChart>
        </ResponsiveContainer>
      ) : (
        <div className="h-20 flex items-center justify-center">
          <p className="text-xs text-slate-400">Sin datos — reinicia el servidor para activar este panel.</p>
        </div>
      )}
    </div>
  );
}

// ── Adoption ─────────────────────────────────────────────────────────────────
function AdoptionBar({ label, count, total, color = 'violet' }) {
  const pct = total > 0 ? Math.min(100, Math.round((count / total) * 100)) : 0;
  const barCls = { violet: 'bg-violet-500', blue: 'bg-blue-500', emerald: 'bg-emerald-500' };
  return (
    <div className="space-y-1.5">
      <div className="flex justify-between items-center">
        <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">{label}</span>
        <span className="text-xs tabular-nums text-slate-400">{fmtNum(count)} <span className="text-slate-300 dark:text-slate-600">({pct}%)</span></span>
      </div>
      <div className="h-2 bg-slate-100 dark:bg-slate-700/50 rounded-full overflow-hidden">
        <div className={`h-full ${barCls[color] || barCls.violet} rounded-full transition-all duration-700`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function AdoptionPanel({ adoption = {}, totalUsers = 0 }) {
  const { t } = useTranslation();
  return (
    <div className="bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/40 rounded-2xl p-5 shadow-xs">
      <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-4">{t('admin.adoption_title')}</p>
      <div className="space-y-4">
        <AdoptionBar label={t('admin.adoption_broker')} count={adoption.usersWithBrokers || 0} total={totalUsers} color="violet" />
        <AdoptionBar label={t('admin.adoption_ai')}     count={adoption.usersWithAI      || 0} total={totalUsers} color="blue" />
        <AdoptionBar label={t('admin.adoption_premium')} count={adoption.usersWithPremium || 0} total={totalUsers} color="emerald" />
      </div>
    </div>
  );
}

// ── Feature usage ─────────────────────────────────────────────────────────────
export function FeatureRow({ label, today, month, total, accent }) {
  const barColors = { analysis: 'bg-violet-500', chat: 'bg-blue-500', import: 'bg-emerald-500' };
  return (
    <div className="flex items-center gap-4 py-2.5 border-b border-slate-100 dark:border-slate-700/40 last:border-0">
      <div className={`w-2 h-2 rounded-full shrink-0 ${barColors[accent] || 'bg-slate-400'}`} />
      <span className="text-sm font-semibold text-slate-700 dark:text-slate-200 w-28 shrink-0">{label}</span>
      <div className="flex-1 grid grid-cols-3 gap-4 text-right">
        <span className="text-sm tabular-nums text-slate-600 dark:text-slate-300">{fmtNum(today)}</span>
        <span className="text-sm tabular-nums text-slate-600 dark:text-slate-300">{fmtNum(month)}</span>
        <span className="text-sm tabular-nums font-semibold text-slate-700 dark:text-slate-200">{fmtNum(total)}</span>
      </div>
    </div>
  );
}

// ── Plan distribution ─────────────────────────────────────────────────────────
export function PlanPill({ label, count, cls }) {
  return (
    <div className={`flex flex-col items-center gap-1 px-5 py-3 rounded-2xl border ${cls}`}>
      <span className="text-2xl font-extrabold tabular-nums">{fmtNum(count)}</span>
      <span className="text-[10px] font-bold uppercase tracking-widest opacity-70">{label}</span>
    </div>
  );
}

// ── Plan badge + dialog ───────────────────────────────────────────────────────
export function PlanBadge({ plan, onClick }) {
  const cls = plan === 'admin'
    ? 'border-rose-300   dark:border-rose-500/40   text-rose-600   dark:text-rose-400'
    : plan === 'premium'
    ? 'border-violet-300 dark:border-violet-500/40 text-violet-600 dark:text-violet-400'
    : 'border-slate-300  dark:border-slate-600     text-slate-500  dark:text-slate-400';
  return (
    <button onClick={onClick}
      className={`text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-full border hover:opacity-75 transition-opacity ${cls}`}>
      {plan}
    </button>
  );
}

const PLAN_OPTIONS = ['free', 'premium', 'admin'];

export function BetaStatusChip({ status, t }) {
  const map = {
    pending:  { cls: 'bg-amber-100 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400',     Icon: Clock,       label: t('admin.beta_status_pending') },
    approved: { cls: 'bg-emerald-100 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400', Icon: CheckCircle2, label: t('admin.beta_status_approved') },
    rejected: { cls: 'bg-rose-100 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400',          Icon: XCircle,     label: t('admin.beta_status_rejected') },
  };
  const c = map[status] || map.pending;
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${c.cls}`}>
      <c.Icon className="w-3 h-3" /> {c.label}
    </span>
  );
}

export function PlanDialog({ user, onConfirm, onCancel, saving }) {
  const { t }        = useTranslation();
  const [selected, setSelected] = useState(user?.plan || 'free');
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-xs" onClick={onCancel} />
      <div className="relative bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 w-full max-w-sm p-6 space-y-5">
        <div>
          <h2 className="text-base font-extrabold text-slate-900 dark:text-white">{t('admin.plan_dialog_title')}</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 truncate">{user?.email}</p>
        </div>
        <div className="flex gap-2">
          {PLAN_OPTIONS.map(p => (
            <button key={p} onClick={() => setSelected(p)}
              className={`flex-1 py-2.5 rounded-xl text-xs font-bold uppercase tracking-widest border transition-all ${
                selected === p
                  ? p === 'admin'   ? 'bg-rose-500   border-rose-500   text-white'
                  : p === 'premium' ? 'bg-violet-500 border-violet-500 text-white'
                                    : 'bg-slate-700  border-slate-700  text-white dark:bg-slate-300 dark:border-slate-300 dark:text-slate-900'
                  : 'bg-transparent border-slate-200 dark:border-slate-600 text-slate-500 dark:text-slate-400 hover:border-slate-400'
              }`}>
              {p}
            </button>
          ))}
        </div>
        {selected !== user?.plan && (
          <p className="text-xs text-slate-500 dark:text-slate-400 text-center">
            {t('admin.plan_dialog_body', { email: user?.email, from: user?.plan, to: selected })}
          </p>
        )}
        <div className="flex gap-3 pt-1">
          <button onClick={onCancel}
            className="flex-1 py-2.5 rounded-xl text-sm font-semibold bg-slate-100 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors">
            {t('admin.plan_dialog_cancel')}
          </button>
          <button onClick={() => onConfirm(selected)} disabled={saving || selected === user?.plan}
            className="flex-1 py-2.5 rounded-xl text-sm font-semibold bg-violet-600 text-white hover:bg-violet-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2">
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {t('admin.plan_dialog_confirm')}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Sort header ───────────────────────────────────────────────────────────────
export function SortTh({ label, field, sortField, sortDir, onSort, className = '' }) {
  const active = sortField === field;
  return (
    <th
      onClick={() => onSort(field)}
      className={`text-left text-[10px] font-bold text-slate-400 uppercase tracking-wider cursor-pointer select-none hover:text-slate-600 dark:hover:text-slate-200 transition-colors ${className}`}
    >
      <span className="flex items-center gap-1">
        {label}
        {active
          ? (sortDir === 'asc' ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />)
          : <ArrowUpDown className="w-3 h-3 opacity-30" />}
      </span>
    </th>
  );
}
