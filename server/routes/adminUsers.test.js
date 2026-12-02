import { describe, it, expect, vi, beforeEach } from 'vitest';
import { EventEmitter } from 'node:events';

/**
 * ADMIN-USERS-TIMEOUT · /api/admin/users.
 * El cliente de Supabase es falso: cuenta llamadas, mide concurrencia y
 * registra cuándo se le pasa la señal de cancelación.
 */

const h = vi.hoisted(() => {
  const client = {
    auth: { admin: { listUsers: vi.fn(), getUserById: vi.fn() } },
    from: vi.fn(),
  };
  return {
    client,
    requireAdmin: vi.fn(async () => ({ user: { id: 'admin-1' }, plan: 'admin' })),
  };
});

vi.mock('../lib/adminSupabase.js', () => ({ supabaseAdmin: h.client }));
vi.mock('../lib/requireAdmin.js', () => ({ requireAdmin: h.requireAdmin }));

const { adminListUsers, adminUpdateUserPlan } = await import('./adminUsers.js');

function fakeRes() {
  const res = { statusCode: 200, body: null, headersSent: false };
  res.status = (c) => { res.statusCode = c; return res; };
  res.json = (b) => { res.body = b; res.headersSent = true; return res; };
  return res;
}

const req = (query = {}) => ({ headers: { authorization: 'Bearer t' }, query, on: () => {} });

/** 16 usuarios sintéticos: ids u0…u15. */
const sixteenUsers = () => Array.from({ length: 16 }, (_, i) => ({
  id: `u${i}`, email: `user${i}@example.test`, created_at: '2026-11-01T00:00:00Z', last_sign_in_at: null,
}));

/** Constructor de consulta encadenable con `.in()` y `.abortSignal()`. */
function query(handler) {
  const q = {
    select: () => q,
    in: () => q,
    abortSignal: (signal) => { q.signal = signal; return q; },
  };
  q.then = (resolve, reject) => Promise.resolve().then(() => handler(q)).then(resolve, reject);
  return q;
}

beforeEach(() => {
  vi.clearAllMocks();
  h.requireAdmin.mockResolvedValue({ user: { id: 'admin-1' }, plan: 'admin' });
  h.client.from.mockReset();
  h.client.auth.admin.listUsers.mockReset();
});

describe('adminListUsers', () => {
  it('E11: user_preferences y ai_usage se lanzan en paralelo, no una tras otra', async () => {
    h.client.auth.admin.listUsers.mockResolvedValue({
      data: { users: sixteenUsers(), total: 16 }, error: null,
    });

    const events = [];
    h.client.from.mockImplementation((table) => query(() => {
      events.push(`start:${table}`);
      if (table === 'user_preferences') {
        return new Promise((resolve) => setTimeout(() => {
          events.push('resolved:user_preferences');
          resolve({ data: [], error: null });
        }, 25));
      }
      return { data: [], error: null };
    }));

    const res = fakeRes();
    await adminListUsers(req(), res);

    expect(events).toContain('start:user_preferences');
    expect(events).toContain('start:ai_usage');
    // La segunda consulta arranca ANTES de que la primera resuelva.
    expect(events.indexOf('start:ai_usage')).toBeLessThan(events.indexOf('resolved:user_preferences'));
    expect(res.statusCode).toBe(200);
  });

  it('E12: con páginas siempre llenas y sin coincidencias corta en el tope (no bucle infinito)', async () => {
    const thousand = Array.from({ length: 1000 }, (_, i) => ({
      id: `z${i}`, email: `zz${i}@example.test`, created_at: '2026-11-01T00:00:00Z',
    }));
    // Las primeras 60 páginas ceden el turno (setTimeout 0) para que el timeout
    // del test pueda cortar un bucle infinito; a partir de ahí se queda colgado.
    let calls = 0;
    h.client.auth.admin.listUsers.mockImplementation(() => {
      calls += 1;
      if (calls > 60) return new Promise(() => {});
      return new Promise((resolve) => setTimeout(
        () => resolve({ data: { users: thousand, total: 100_000 }, error: null }), 0,
      ));
    });
    h.client.from.mockImplementation(() => query(() => ({ data: [], error: null })));

    const res = fakeRes();
    await adminListUsers(req({ q: 'no-existe@example.test' }), res);

    expect([500, 504]).toContain(res.statusCode);
    expect(h.client.auth.admin.listUsers.mock.calls.length).toBeLessThanOrEqual(50);
  }, 5000);

  it('E13: 16 usuarios, total 16 y plan free por defecto para quien no tiene fila', async () => {
    h.client.auth.admin.listUsers.mockResolvedValue({
      data: { users: sixteenUsers(), total: 16 }, error: null,
    });
    h.client.from.mockImplementation((table) => {
      if (table === 'user_preferences') {
        return query(() => ({ data: [{ user_id: 'u0', plan: 'admin', preferred_currency: 'EUR' }], error: null }));
      }
      return query(() => ({ data: [{ user_id: 'u0', count: 7 }], error: null }));
    });

    const res = fakeRes();
    await adminListUsers(req({ page: '1' }), res);

    expect(res.statusCode).toBe(200);
    expect(res.body.users).toHaveLength(16);
    expect(res.body.total).toBe(16);
    expect(res.body.users.find((u) => u.id === 'u0').plan).toBe('admin');
    expect(res.body.users.filter((u) => u.id !== 'u0').every((u) => u.plan === 'free')).toBe(true);
  });

  it('E20: al cerrar la conexión se aborta la consulta y no queda ninguna en vuelo', async () => {
    h.client.auth.admin.listUsers.mockResolvedValue({
      data: { users: sixteenUsers(), total: 16 }, error: null,
    });

    let inFlight = 0;
    h.client.from.mockImplementation(() => {
      let fail;
      const q = {
        select: () => q,
        in: () => {
          inFlight += 1;
          return q;
        },
        abortSignal: (signal) => {
          q.aborted = signal;
          signal.addEventListener('abort', () => {
            if (inFlight > 0) {
              inFlight -= 1;
              fail(Object.assign(new Error('aborted'), { name: 'AbortError' }));
            }
          }, { once: true });
          return q;
        },
      };
      const pending = new Promise((_, reject) => { fail = reject; });
      q.then = (resolve, reject) => pending.then(resolve, reject);
      return q;
    });

    const reqClose = new EventEmitter();
    reqClose.headers = { authorization: 'Bearer t' };
    reqClose.query = {};
    const res = fakeRes();

    const request = adminListUsers(reqClose, res).catch(() => {});
    await new Promise((resolve) => setTimeout(resolve, 25));
    expect(inFlight).toBe(1); // está esperando a Supabase

    reqClose.emit('close');
    await Promise.race([request, new Promise((resolve) => setTimeout(resolve, 250))]);

    expect(inFlight).toBe(0);
  });

  it('E21: DeadlineError → 504 upstream_timeout sin message ni stack; un error normal sigue en 500 genérico', async () => {
    let DeadlineError;
    try { ({ DeadlineError } = await import('../lib/deadline.js')); } catch { DeadlineError = undefined; }
    const timedOut = DeadlineError
      ? new DeadlineError(10_000)
      : Object.assign(new Error('deadline 10000ms'), { name: 'DeadlineError', code: 'upstream_timeout' });

    h.client.auth.admin.listUsers.mockRejectedValue(timedOut);
    h.client.from.mockImplementation(() => query(() => ({ data: [], error: null })));
    const resTimeout = fakeRes();
    await adminListUsers(req(), resTimeout);

    expect(resTimeout.statusCode).toBe(504);
    expect(resTimeout.body).toEqual({ error: 'upstream_timeout' });
    expect(JSON.stringify(resTimeout.body)).not.toContain('deadline');
    expect(resTimeout.body).not.toHaveProperty('stack');

    h.client.auth.admin.listUsers.mockRejectedValue(new Error('boom interno'));
    const resError = fakeRes();
    await adminListUsers(req(), resError);

    expect(resError.statusCode).toBe(500);
    expect(JSON.stringify(resError.body)).not.toContain('boom');
  });
});

describe('adminUpdateUserPlan', () => {
  it('si Supabase falla al guardar el plan → 500 genérico, sin message ni detail interno', async () => {
    h.client.auth.admin.getUserById.mockResolvedValue({
      data: { user: { id: 'u9', email: 'u9@example.test' } }, error: null,
    });
    h.client.from.mockImplementation(() => ({
      upsert: async () => ({
        error: { message: 'duplicate key value violates unique constraint "user_preferences_pkey" (detalle interno)' },
      }),
    }));

    const res = fakeRes();
    await adminUpdateUserPlan(
      { headers: { authorization: 'Bearer t' }, params: { userId: 'u9' }, body: { plan: 'premium' }, query: {}, on: () => {} },
      res,
    );

    expect(res.statusCode).toBe(500);
    expect(res.body).toEqual({ error: 'plan_update_failed' });
    expect(res.body).not.toHaveProperty('detail');
    const serialized = JSON.stringify(res.body);
    expect(serialized).not.toContain('duplicate key');
    expect(serialized).not.toContain('pkey');
  });
});
