/**
 * Validates the incoming request as an authenticated admin user.
 * Returns the admin's user (con sus campos al ras, para compatibilidad con las
 * vistas del panel) más `{ user, plan }`, or calls res.status().json() and returns null.
 *
 * Usage:
 *   const admin = await requireAdmin(req, res, supabaseAdmin);
 *   if (!admin) return; // response already sent
 *
 * ADMIN-USERS-TIMEOUT (2026-12-01):
 *  - El plan se lee con un presupuesto propio y se cachea por user.id 30 s:
 *    dos peticiones del mismo admin en medio minuto hacen UNA consulta a
 *    user_preferences. La caché vive junto al cliente de Supabase (WeakMap),
 *    así que cada handler con su cliente falso empieza limpia.
 *  - auth.getUser se mantiene (única validación real del token) pero con
 *    presupuesto de 4 s: si pasa, 504 upstream_timeout, no una espera eterna.
 *  - El propio user se apunta en req.adminUserId para el log de duración
 *    (server/lib/adminTiming.js).
 *  - El PATCH de plan (adminUsers) invalida la entrada con invalidateAdminPlan.
 */

import { createDeadline, DeadlineError } from './deadline.js';
import { createTtlCache } from './ttlCache.js';

const GET_USER_BUDGET_MS = 4_000;
const PLAN_BUDGET_MS = 4_000;
const PLAN_TTL_MS = 30_000;

/** Caché de plan por instancia de cliente: cada cliente arranca sin estado. */
const planCaches = new WeakMap();

function planCacheFor(client) {
  let cache = planCaches.get(client);
  if (!cache) {
    cache = createTtlCache({ ttlMs: PLAN_TTL_MS });
    planCaches.set(client, cache);
  }
  return cache;
}

export function invalidateAdminPlan(client, userId) {
  planCaches.get(client)?.delete(userId);
}

export async function requireAdmin(req, res, supabaseAdmin) {
  // Contabilidad del presupuesto (ADMIN-USERS-TIMEOUT): el reloj arranca al
  // ENTRAR, antes de auth.getUser, para que las rutas descuenten todo el
  // tiempo ya gastado aquí (requiere 4 s + plan 4 s en el peor caso).
  if (req && typeof req === 'object' && typeof req.adminStartedAt !== 'number') {
    req.adminStartedAt = Date.now();
  }

  if (!supabaseAdmin) {
    res.status(503).json({ error: 'Supabase not configured on server' });
    return null;
  }

  const authHeader = req.headers['authorization'] || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing Authorization header' });
    return null;
  }

  const deadline = createDeadline(GET_USER_BUDGET_MS);

  let data;
  let authErr;
  try {
    ({ data, error: authErr } = await deadline.guard(supabaseAdmin.auth.getUser(authHeader.slice(7))));
  } catch (err) {
    if (err instanceof DeadlineError) {
      res.status(504).json({ error: 'upstream_timeout' });
      return null;
    }
    throw err;
  }
  const user = data?.user;
  if (authErr || !user) {
    res.status(401).json({ error: 'Invalid or expired token' });
    return null;
  }
  if (req && typeof req === 'object') req.adminUserId = user.id;

  const cache = planCacheFor(supabaseAdmin);
  let plan = cache.get(user.id);
  if (plan === undefined) {
    const planDeadline = createDeadline(PLAN_BUDGET_MS);
    let prefs;
    let prefsErr;
    try {
      ({ data: prefs, error: prefsErr } = await planDeadline.guard(
        supabaseAdmin.from('user_preferences').select('plan').eq('user_id', user.id).maybeSingle(),
      ));
    } catch (err) {
      if (err instanceof DeadlineError) {
        res.status(504).json({ error: 'upstream_timeout' });
        return null;
      }
      throw err;
    }
    if (prefsErr) {
      // Genérico, sin detalle de Supabase (spec E21): el detalle queda en el log.
      console.error('[requireAdmin] user_preferences:', prefsErr.message);
      res.status(500).json({ error: 'Could not read user plan' });
      return null;
    }
    plan = prefs?.plan ?? null; // null (sin fila) también se cachea: evita reconsultar a cada petición.
    cache.set(user.id, plan);
  }

  if (req && typeof req === 'object') {
    req.adminUsedMs = Date.now() - (typeof req.adminStartedAt === 'number' ? req.adminStartedAt : Date.now());
  }

  if (plan !== 'admin') {
    res.status(403).json({ error: 'Admin access required', plan: plan ?? null });
    return null;
  }

  // Campos del user al ras ( backward-compat: admin.id, admin.email… ) + { user, plan }.
  return { ...user, user, plan };
}
