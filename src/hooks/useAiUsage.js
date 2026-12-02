import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/customSupabaseClient';
import { useUserPreferences } from '@/contexts/UserPreferencesContext';

export const PLAN_LIMITS = {
  free: {
    chat:     { daily: 10, monthly: 50  },
    analysis: { daily: 3,  monthly: 10  },
    import:   { daily: 5,  monthly: 20  },
  },
  premium: {
    chat:     { daily: 30, monthly: 200 },
    analysis: { daily: 10, monthly: 60  },
    import:   { daily: 15, monthly: 60  },
  },
  admin: null, // unlimited
};

// Kept for any code that still imports AI_LIMITS directly
export const AI_LIMITS = PLAN_LIMITS.free;

/**
 * Reads the current AI usage for a given feature from Supabase and
 * applies the correct per-plan limits.
 *
 * Returns:
 *   usage       – { daily: number, monthly: number }
 *   limits      – { daily: number, monthly: number } (plan-adjusted)
 *   dailyLeft   – remaining calls today (Infinity for admin)
 *   monthlyLeft – remaining calls this month (Infinity for admin)
 *   exhausted   – true when either limit reached (always false for admin)
 *   plan        – 'free' | 'premium' | 'admin'
 *   refresh()   – re-fetch counts
 */
export function useAiUsage(feature) {
  const [usage, setUsage] = useState({ daily: 0, monthly: 0 });
  // El plan sale de la fila de preferencias compartida, no de otra consulta.
  const plan = useUserPreferences().preferences?.plan || 'free';
  const [loading, setLoading] = useState(true);

  // UTC A PROPÓSITO (no localTodayIso): el server cuenta la cuota por día UTC
  // (routes/rateLimiter.js getPeriods); si este día fuese local no cuadrarían.
  const today = new Date().toISOString().split('T')[0];
  const month = today.slice(0, 7);

  const refresh = useCallback(async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const userId = session?.user?.id;
      if (!userId) return;

      const { data: usageRows } = await supabase
        .from('ai_usage')
        .select('period, count')
        .eq('feature', feature)
        .in('period', [today, month]);

      setUsage({
        daily:   usageRows?.find(r => r.period === today)?.count ?? 0,
        monthly: usageRows?.find(r => r.period === month)?.count ?? 0,
      });
    } catch {
      // Non-critical — keep previous state
    } finally {
      setLoading(false);
    }
  }, [feature, today, month]);

  useEffect(() => { refresh(); }, [refresh]);

  const isAdmin = plan === 'admin';
  const limits  = isAdmin
    ? { daily: Infinity, monthly: Infinity }
    : (PLAN_LIMITS[plan]?.[feature] ?? PLAN_LIMITS.free[feature] ?? { daily: 5, monthly: 20 });

  const dailyLeft   = isAdmin ? Infinity : Math.max(0, limits.daily   - usage.daily);
  const monthlyLeft = isAdmin ? Infinity : Math.max(0, limits.monthly - usage.monthly);
  const exhausted   = isAdmin ? false    : (dailyLeft === 0 || monthlyLeft === 0);

  return {
    usage,
    limits,
    plan,
    dailyLeft,
    monthlyLeft,
    exhausted,
    dailyExhausted:   !isAdmin && dailyLeft   === 0,
    monthlyExhausted: !isAdmin && monthlyLeft === 0,
    loading,
    refresh,
  };
}
