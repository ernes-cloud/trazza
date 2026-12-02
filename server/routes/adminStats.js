/**
 * GET /api/admin/stats
 *
 * Admin-only endpoint. Returns platform-wide usage statistics.
 * Access: only users with plan = 'admin' in user_preferences.
 *
 * Efficiency improvements over v1:
 *  - totalUsers / totalBrokers / totalTransactions → { count: 'exact', head: true }
 *    (PostgreSQL COUNT(*) via Prefer header — no rows transferred)
 *  - Growth data via auth.admin.listUsers (last 30 days, first 1000 users)
 *  - Adoption: distinct user counts from ai_usage + brokers
 */

import { supabaseAdmin } from '../lib/adminSupabase.js';
import { requireAdmin }  from '../lib/requireAdmin.js';
import { createDeadline, DeadlineError, remainingBudget } from '../lib/deadline.js';

const TOKEN_ESTIMATES = { analysis: 500, chat: 400, import: 300 };

const BUDGET_MS = 10_000; // ADMIN-USERS-TIMEOUT: presupuesto total de la petición

function getPeriods() {
  const today = new Date().toISOString().split('T')[0];
  const month = today.slice(0, 7);
  const d7 = new Date(); d7.setDate(d7.getDate() - 7);
  return { today, month, cutoff7d: d7.toISOString().split('T')[0] };
}

export async function adminStats(req, res) {
  const user = await requireAdmin(req, res, supabaseAdmin);
  if (!user) return;

  try {
    const { today, month, cutoff7d } = getPeriods();

    // ADMIN-USERS-TIMEOUT: las 8 consultas ya van en paralelo y se mantienen,
    // pero cada una pasa por el presupuesto de la petición: ninguna puede
    // colgar el panel esperando indefinidamente a Supabase. El presupuesto
    // de la ruta es el global menos lo ya gastado en requireAdmin.
    const deadline = createDeadline(remainingBudget(req, BUDGET_MS));
    const guarded = (query) => deadline.guard(query);

    // ── Parallel queries ─────────────────────────────────────────────────────
    const d30 = new Date(); d30.setDate(d30.getDate() - 30);
    const cutoff30dIso = d30.toISOString();

    const [
      { count: totalUsers    },
      { count: totalBrokers  },
      { count: totalTx       },
      { data: allPrefs,  error: prefsListErr },
      { data: allUsage,  error: usageErr     },
      { data: brokerUsers                    },
      authResult,
      { data: importLogs, error: importLogsErr },
    ] = await Promise.all([
      guarded(supabaseAdmin.from('user_preferences').select('*', { count: 'exact', head: true })),
      guarded(supabaseAdmin.from('brokers').select('*',           { count: 'exact', head: true })),
      guarded(supabaseAdmin.from('transactions').select('*',      { count: 'exact', head: true })),
      guarded(supabaseAdmin.from('user_preferences').select('plan')),
      guarded(supabaseAdmin.from('ai_usage').select('user_id, feature, period, count')),
      guarded(supabaseAdmin.from('brokers').select('user_id')),
      guarded(supabaseAdmin.auth.admin.listUsers({ perPage: 1000 })),
      guarded(supabaseAdmin.from('import_logs')
        .select('stage, broker, ok, created_at, unrecognized')
        .gte('created_at', cutoff30dIso)
        // Fuera las pruebas desde localhost (details.env, desde 2026-10-02). Las
        // filas anteriores no lo llevan y se siguen contando.
        .or('details->>env.is.null,details->>env.neq.dev')
        .order('created_at', { ascending: false })
        .limit(2000)),
    ]);

    if (prefsListErr) console.error('[adminStats] user_preferences:', prefsListErr.message);
    if (usageErr)     console.error('[adminStats] ai_usage:',         usageErr.message);

    const prefs_list = allPrefs  || [];
    const usage      = allUsage  || [];

    // ── AI usage aggregation ──────────────────────────────────────────────────
    const activeUsers7d = new Set(
      usage.filter(r => r.period >= cutoff7d).map(r => r.user_id)
    ).size;

    const callsToday = {}, callsMonth = {}, callsTotal = {};
    let estimatedTokens = 0;

    for (const r of usage) {
      const n = r.count || 0;
      if (r.period === today)  callsToday[r.feature] = (callsToday[r.feature] || 0) + n;
      if (r.period === month)  callsMonth[r.feature] = (callsMonth[r.feature] || 0) + n;
      callsTotal[r.feature] = (callsTotal[r.feature] || 0) + n;
      estimatedTokens += n * (TOKEN_ESTIMATES[r.feature] || 400);
    }

    // Top users by total calls (email resolved after authUsers is available)
    const byUser = {};
    for (const r of usage) byUser[r.user_id] = (byUser[r.user_id] || 0) + (r.count || 0);

    // Plan distribution
    const plans = { free: 0, premium: 0, admin: 0 };
    for (const { plan } of prefs_list) {
      const key = plan || 'free';
      plans[key] = (plans[key] || 0) + 1;
    }

    // ── Feature adoption ──────────────────────────────────────────────────────
    const usersWithAI      = new Set(usage.map(r => r.user_id)).size;
    const usersWithBrokers = new Set((brokerUsers || []).map(r => r.user_id)).size;

    // ── User growth chart (last 30 days) ─────────────────────────────────────
    const authUsers = authResult?.data?.users || [];

    // Build uid → email map and resolve topUsers here, after authUsers is available
    const emailByUid = {};
    for (const u of authUsers) if (u.id) emailByUid[u.id] = u.email || null;

    const topUsers = Object.entries(byUser)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 10)
      .map(([uid, calls]) => ({
        userId: uid.slice(0, 8) + '…',
        email:  emailByUid[uid] || uid.slice(0, 8) + '…',
        calls,
      }));
    const thirtyDaysAgo = new Date(); thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const byDay = {};
    for (const u of authUsers) {
      const day = u.created_at?.split('T')[0];
      if (day && new Date(u.created_at) >= thirtyDaysAgo) {
        byDay[day] = (byDay[day] || 0) + 1;
      }
    }

    const newUsersByDay = [];
    for (let i = 29; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const day = d.toISOString().split('T')[0];
      newUsersByDay.push({ date: day, count: byDay[day] || 0 });
    }
    const newUsersLast7d  = newUsersByDay.slice(-7).reduce((s, d) => s + d.count, 0);
    const newUsersLast30d = newUsersByDay.reduce((s, d) => s + d.count, 0);

    // ── CSV import health (last 30 days, from import_logs) ───────────────────
    if (importLogsErr) console.error('[adminStats] import_logs:', importLogsErr.message);
    const logs = importLogs || [];
    const parseLogs = logs.filter(l => l.stage === 'parse');
    const saveLogs  = logs.filter(l => l.stage === 'save');
    const rate = (list) => list.length > 0
      ? Math.round((list.filter(l => l.ok).length / list.length) * 1000) / 10
      : null;
    const failuresByBroker = {};
    for (const l of logs) {
      if (!l.ok) failuresByBroker[l.broker || 'unknown'] = (failuresByBroker[l.broker || 'unknown'] || 0) + 1;
    }
    // Most frequent unrecognized row descriptions → exactly the keywords to add next
    const unrecognizedCounts = {};
    for (const l of parseLogs) {
      for (const desc of l.unrecognized || []) {
        unrecognizedCounts[desc] = (unrecognizedCounts[desc] || 0) + 1;
      }
    }
    const importHealth = {
      parseAttempts: parseLogs.length,
      parseSuccessRate: rate(parseLogs),   // % (null = no data yet)
      saveAttempts: saveLogs.length,
      saveSuccessRate: rate(saveLogs),
      failuresByBroker,
      topUnrecognized: Object.entries(unrecognizedCounts)
        .sort(([, a], [, b]) => b - a)
        .slice(0, 10)
        .map(([description, count]) => ({ description, count })),
    };

    return res.json({
      totalUsers:        totalUsers        ?? prefs_list.length,
      totalBrokers:      totalBrokers      ?? 0,
      totalTransactions: totalTx           ?? 0,
      activeUsers7d,
      callsToday,
      callsMonth,
      callsTotal,
      estimatedTokens,
      topUsers,
      plans,
      adoption: {
        usersWithBrokers,
        usersWithAI,
      },
      newUsersByDay,
      newUsersLast7d,
      newUsersLast30d,
      importHealth,
      generatedAt: new Date().toISOString(),
    });

  } catch (err) {
    if (err instanceof DeadlineError) {
      // Tipado y sin detalle interno: 504 upstream_timeout (spec E21).
      return res.status(504).json({ error: 'upstream_timeout' });
    }
    console.error('[adminStats] Unhandled error:', err.message, err.stack);
    return res.status(500).json({ error: 'Internal server error' });
  }
}
