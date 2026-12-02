import React from 'react';
import { useTranslation } from 'react-i18next';
import { Clock, ShieldX, LogOut, TrendingUp } from 'lucide-react';
import { useSupabaseAuth } from '@/contexts/SupabaseAuthContext';

/**
 * Shown by ProtectedRoute when an authenticated user has not been granted
 * private-beta access yet ('pending') or was rejected ('rejected').
 */
export default function BetaPending({ status }) {
  const { t } = useTranslation();
  const { user, signOut } = useSupabaseAuth();
  const rejected = status === 'rejected';

  const Icon = rejected ? ShieldX : Clock;

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-900 ledger-grid px-6">
      <div className="w-full max-w-md text-center">
        <div className="flex items-center justify-center gap-2.5 mb-8">
          <div className="bg-blue-500 p-2 rounded-xl">
            <TrendingUp className="w-5 h-5 text-white" />
          </div>
          <span className="font-display text-xl font-black text-slate-900 dark:text-white tracking-tight">Trazza</span>
        </div>

        <div className={`w-16 h-16 mx-auto rounded-2xl flex items-center justify-center mb-6 ${
          rejected
            ? 'bg-rose-100 dark:bg-rose-900/30'
            : 'bg-blue-100 dark:bg-blue-900/30'
        }`}>
          <Icon className={`w-8 h-8 ${rejected ? 'text-rose-600 dark:text-rose-400' : 'text-blue-600 dark:text-blue-400'}`} />
        </div>

        <h1 className="font-display text-2xl font-black text-slate-900 dark:text-white tracking-tight mb-3">
          {rejected ? t('beta_pending.rejected_title') : t('beta_pending.pending_title')}
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed mb-1.5">
          {rejected ? t('beta_pending.rejected_desc') : t('beta_pending.pending_desc')}
        </p>
        {user?.email && (
          <p className="font-ledger text-xs text-slate-400 dark:text-slate-500 mb-8">{user.email}</p>
        )}

        <button
          onClick={() => signOut()}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-sm hover:bg-slate-50 dark:hover:bg-slate-700/80 transition shadow-xs"
        >
          <LogOut className="w-4 h-4" />
          {t('beta_pending.sign_out')}
        </button>
      </div>
    </div>
  );
}
