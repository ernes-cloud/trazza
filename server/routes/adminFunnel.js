/**
 * GET /api/admin/funnel — embudo de activación + visitas de los últimos 30 días.
 *
 * Solo admin (requireAdmin). Cruza dos fuentes:
 *  - `admin_user_funnel()` (RPC solo-service-role, migración 20261003): una
 *    fila por usuario con broker/posiciones/actividad por SESIONES, sin emails.
 *  - `site_visits_daily`, que rellena el job siteVisits desde el log de nginx.
 * La decisión de qué cuenta en cada paso vive en lib/funnel.js (puro, testeado).
 *
 * FUNNEL_EXCLUDE_USER_IDS (coma) saca del embudo las cuentas de prueba que no
 * son admin ni están rechazadas en la beta.
 */

import { supabaseAdmin } from '../lib/adminSupabase.js';
import { requireAdmin } from '../lib/requireAdmin.js';
import { computeFunnel, computeSignupChannels } from '../lib/funnel.js';
import { listAllAuthUsers } from '../lib/authUsers.js';
import { classifySignupSource } from '../../src/lib/signupSource.js';
import { createTtlCache } from '../lib/ttlCache.js';
import { createDeadline, DeadlineError, remainingBudget } from '../lib/deadline.js';

const WINDOW_DAYS = 30;
const FUNNEL_TTL_MS = 60_000; // ADMIN-USERS-TIMEOUT: el embudo ya era un dato diario.

/** El payload (RPC + paginación de Auth) se cachea por instancia de cliente. */
const funnelCaches = new WeakMap();

function funnelCacheFor(client) {
  let cache = funnelCaches.get(client);
  if (!cache) {
    cache = createTtlCache({ ttlMs: FUNNEL_TTL_MS });
    funnelCaches.set(client, cache);
  }
  return cache;
}

const FUNNEL_CACHE_KEY = 'payload';

export async function adminFunnel(req, res) {
  const user = await requireAdmin(req, res, supabaseAdmin);
  if (!user) return;

  // Sin caché, cada visita al Resumen ejecuta el RPC Y pagina Auth de nuevo
  // (spec E14/E15): 60 s del mismo payload, como ya hace adminHealth.
  const cache = funnelCacheFor(supabaseAdmin);
  const cached = cache.get(FUNNEL_CACHE_KEY);
  if (cached !== undefined) {
    return res.json(cached);
  }

  // Presupuesto de la ruta: global menos lo ya gastado en requireAdmin.
  const deadline = createDeadline(remainingBudget(req, 10_000));

  try {
    const since = new Date(Date.now() - WINDOW_DAYS * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const [{ data: rows, error: funnelErr }, { data: visits, error: visitsErr }] = await Promise.all([
      deadline.guard(supabaseAdmin.rpc('admin_user_funnel')),
      deadline.guard(supabaseAdmin.from('site_visits_daily').select('day, visitors, app_users').gte('day', since).order('day')),
    ]);
    if (funnelErr) throw new Error(`admin_user_funnel: ${funnelErr.message}`);
    // Sin la tabla (migración pendiente) el embudo sigue sirviendo; las visitas, vacías.
    if (visitsErr) console.warn('[adminFunnel] site_visits_daily:', visitsErr.message);

    const excludeIds = (process.env.FUNNEL_EXCLUDE_USER_IDS || '').split(',').map(s => s.trim()).filter(Boolean);
    const funnel = computeFunnel(rows || [], { excludeIds, days: WINDOW_DAYS });

    // De dónde llegan las altas: el origen vive en los metadatos de cada
    // cuenta (lib/signupSource.js). Si Auth no responde o agota el
    // presupuesto, el resto del panel sigue sirviendo y esta parte llega a
    // null: guard + corte entre páginas (authUsers) impide el cuelgue eterno.
    let sources = null;
    try {
      const authUsers = await deadline.guard(listAllAuthUsers(supabaseAdmin, { deadline }));
      sources = computeSignupChannels(rows || [], authUsers, { excludeIds, classify: classifySignupSource });
    } catch (e) {
      console.warn('[adminFunnel] signup sources:', e.message);
    }

    // Una fila por día de la ventana, aunque no haya visitas ni altas: el
    // gráfico tiene que enseñar los días a cero, que es justo la señal.
    const visitsByDay = Object.fromEntries((visits || []).map(v => [v.day, v]));
    const daily = [];
    for (let i = WINDOW_DAYS - 1; i >= 0; i--) {
      const day = new Date(Date.now() - i * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
      daily.push({
        day,
        visitors: visitsByDay[day]?.visitors ?? null, // null = sin dato (fuera de los logs)
        appUsers: visitsByDay[day]?.app_users ?? null,
        signups: funnel.signupsByDay[day] || 0,
      });
    }

    const payload = {
      steps: funnel.steps,
      activeLast30: funnel.activeLast30,
      excluded: funnel.excluded,
      lastSignupAt: funnel.lastSignupAt,
      daily,
      sources,
    };
    cache.set(FUNNEL_CACHE_KEY, payload);
    return res.json(payload);
  } catch (e) {
    if (e instanceof DeadlineError) {
      // Tipado y sin detalle interno (spec E21).
      return res.status(504).json({ error: 'upstream_timeout' });
    }
    console.error('[adminFunnel]', e.message);
    return res.status(500).json({ error: 'funnel_failed' });
  }
}
