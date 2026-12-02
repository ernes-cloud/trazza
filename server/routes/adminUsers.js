/**
 * GET  /api/admin/users?page=1&q=email
 * PATCH /api/admin/users/:userId/plan
 *
 * Admin-only user management endpoints.
 *
 * GET returns paginated users (20/page) joined with plan + total AI calls.
 * Supports optional ?q= filter by email (case-insensitive).
 *
 * PATCH updates the user's plan in user_preferences.
 * Allowed values: 'free', 'premium', 'admin'.
 *
 * ADMIN-USERS-TIMEOUT (2026-12-01): presupuesto total de 10 s por petición
 * (DeadlineError → 504 upstream_timeout), cancelación al cerrar el cliente y
 * plan + uso en paralelo. La búsqueda con ?q= tiene tope duro de páginas (50).
 */

import { supabaseAdmin } from '../lib/adminSupabase.js';
import { requireAdmin, invalidateAdminPlan } from '../lib/requireAdmin.js';
import { createDeadline, DeadlineError, remainingBudget } from '../lib/deadline.js';

const PER_PAGE     = 20;
const VALID_PLANS  = ['free', 'premium', 'admin'];
const BUDGET_MS    = 10_000;        // spec: presupuesto total de la petición
const SEARCH_PAGES = 50;            // spec: tope duro de páginas en ?q=

export async function adminListUsers(req, res) {
  const admin = await requireAdmin(req, res, supabaseAdmin);
  if (!admin) return;

  const page  = Math.max(1, parseInt(req.query.page) || 1);
  // ?q[]=… llega como array; .toLowerCase() lanzaría TypeError → 500.
  if (req.query.q != null && typeof req.query.q !== 'string') {
    return res.status(400).json({ error: 'Invalid query' });
  }
  const query = (req.query.q || '').toLowerCase().trim();

  // Presupuesto de la ruta: global menos lo ya gastado en requireAdmin
  // (extremo a extremo ≤ 10 s, spec).
  const deadline = createDeadline(remainingBudget(req, BUDGET_MS));
  const controller = new AbortController();
  // Si el cliente se va (recarga, cambio de pestaña, read-timeout de nginx),
  // abortamos las llamadas a Supabase en vuelo: no dejan handler zombi.
  if (typeof req.on === 'function') req.on('close', () => controller.abort());

  try {
    let users = [];
    let authTotal = 0;

    if (query) {
      // When searching, fetch users across pages to filter correctly.
      // The Supabase Auth API has no server-side email search, so we paginate
      // and filter locally. Acceptable for beta scale (<10k users) — SIEMPRE
      // con tope: sin tope, una búsqueda sin coincidencias pagina Auth entera.
      const all = [];
      let fetchPage = 1;
      while (fetchPage <= SEARCH_PAGES) {
        const { data, error } = await deadline.guard(
          supabaseAdmin.auth.admin.listUsers({ page: fetchPage, perPage: 1000 }),
        );
        if (error) {
          console.error('[adminUsers] listUsers error:', error.message);
          return res.status(500).json({ error: 'Internal server error' });
        }
        const chunk = data?.users || [];
        all.push(...chunk);
        const matches = all.filter(u => (u.email || '').toLowerCase().includes(query)).length;
        // Suficientes coincidencias para servir la página pedida, o última página.
        if (matches >= page * PER_PAGE || chunk.length < 1000) break;
        fetchPage++;
      }
      if (fetchPage > SEARCH_PAGES) {
        // Tope alcanzado sin coincidencias suficientes: respuesta tipada,
        // nunca un bucle infinito (spec E12).
        return res.status(500).json({ error: 'search_page_limit_exceeded' });
      }
      users = all.filter(u => (u.email || '').toLowerCase().includes(query));
      authTotal = users.length;
      // Paginate filtered results
      const offset = (page - 1) * PER_PAGE;
      users = users.slice(offset, offset + PER_PAGE);
    } else {
      // Normal pagination without search
      const { data: authData, error: authErr } = await deadline.guard(
        supabaseAdmin.auth.admin.listUsers({ page, perPage: PER_PAGE }),
      );
      if (authErr) {
        console.error('[adminUsers] listUsers error:', authErr.message);
        return res.status(500).json({ error: 'Internal server error' });
      }
      users = authData?.users || [];
      authTotal = authData?.total ?? 0;
    }

    if (users.length === 0) {
      return res.json({ users: [], page, perPage: PER_PAGE, total: authTotal });
    }

    const userIds = users.map(u => u.id);

    // Plan + uso por usuario, EN PARALELO (spec E11): hoy iban uno tras otro.
    // prefs va sin .in(): tabla chica (una fila por usuario, beta) y el
    // mapeado local no añade otro viaje. ai_usage sí se filtra por lote.
    const [prefsRes, usageRes] = await Promise.all([
      deadline.guard(supabaseAdmin.from('user_preferences')
        .select('user_id, plan, preferred_currency')
        .abortSignal(controller.signal)),
      deadline.guard(supabaseAdmin.from('ai_usage')
        .select('user_id, count')
        .in('user_id', userIds)
        .abortSignal(controller.signal)),
    ]);

    // Build lookup maps
    const prefs = prefsRes?.data || [];
    const usage = usageRes?.data || [];
    const prefsMap = Object.fromEntries(prefs.map(p => [p.user_id, p]));
    const usageMap = {};
    for (const r of usage) {
      usageMap[r.user_id] = (usageMap[r.user_id] || 0) + (r.count || 0);
    }

    const result = users.map(u => ({
      id:          u.id,
      email:       u.email || '',
      createdAt:   u.created_at,
      lastSignIn:  u.last_sign_in_at || null,
      plan:        prefsMap[u.id]?.plan || 'free',
      totalCalls:  usageMap[u.id] || 0,
    }));

    return res.json({
      users:   result,
      page,
      perPage: PER_PAGE,
      total:   authTotal,
    });

  } catch (err) {
    if (err instanceof DeadlineError) {
      // Tipado y sin detalle interno: 504 upstream_timeout (spec E21).
      return res.status(504).json({ error: 'upstream_timeout' });
    }
    console.error('[adminUsers] Unhandled error:', err.message);
    return res.status(500).json({ error: 'Internal server error' });
  }
}

export async function adminUpdateUserPlan(req, res) {
  const admin = await requireAdmin(req, res, supabaseAdmin);
  if (!admin) return;

  const { userId } = req.params;
  const { plan }   = req.body || {};

  if (!userId) {
    return res.status(400).json({ error: 'userId is required' });
  }
  if (!VALID_PLANS.includes(plan)) {
    return res.status(400).json({ error: `plan must be one of: ${VALID_PLANS.join(', ')}` });
  }

  // Presupuesto de la ruta: global menos lo ya gastado en requireAdmin.
  const deadline = createDeadline(remainingBudget(req, BUDGET_MS));

  try {
    // Verify the target user exists in auth
    const { data: { user: targetUser }, error: lookupErr } = await deadline.guard(
      supabaseAdmin.auth.admin.getUserById(userId),
    );
    if (lookupErr || !targetUser) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Upsert user_preferences so this works even if the row doesn't exist yet
    const { error: updateErr } = await deadline.guard(
      supabaseAdmin.from('user_preferences').upsert({ user_id: userId, plan }, { onConflict: 'user_id' }),
    );

    if (updateErr) {
      console.error('[adminUsers] plan update error:', updateErr.message);
      // Genérico, sin detalle de Supabase (spec E21): el detalle queda en el log.
      return res.status(500).json({ error: 'plan_update_failed' });
    }

    // El plan cambió: la caché de 30 s de requireAdmin no puede servir el viejo.
    invalidateAdminPlan(supabaseAdmin, userId);

    console.log(`[adminUsers] ${admin.id} changed ${userId} plan → ${plan}`);

    return res.json({ ok: true, userId, plan });

  } catch (err) {
    if (err instanceof DeadlineError) {
      return res.status(504).json({ error: 'upstream_timeout' });
    }
    console.error('[adminUsers] Unhandled error:', err.message);
    return res.status(500).json({ error: 'Internal server error' });
  }
}
