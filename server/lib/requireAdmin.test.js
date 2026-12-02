import { describe, it, expect, vi, afterEach } from 'vitest';
import { requireAdmin } from './requireAdmin.js';

/**
 * ADMIN-USERS-TIMEOUT · requireAdmin: plan cacheado 30 s y presupuesto para
 * `auth.getUser`. Hoy consulta user_preferences en CADA petición y devuelve
 * solo el user (sin plan), así que E8/E9/E10 están en rojo.
 */

function fakeRes() {
  const res = { statusCode: 200, body: null, headersSent: false };
  res.status = (c) => { res.statusCode = c; return res; };
  res.json = (b) => { res.body = b; res.headersSent = true; return res; };
  return res;
}

const req = () => ({ headers: { authorization: 'Bearer token-valido' }, query: {} });

function fakeClient({ getUser, plan = 'admin', prefsError = null } = {}) {
  const state = { prefsQueries: 0 };
  const client = {
    auth: {
      getUser: getUser || (async () => ({ data: { user: { id: 'u1', email: 'a@b.c' } }, error: null })),
    },
    from(table) {
      if (table !== 'user_preferences') throw new Error(`tabla inesperada: ${table}`);
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: async () => {
              state.prefsQueries += 1;
              if (prefsError) return { data: null, error: { message: prefsError } };
              return { data: { plan }, error: null };
            },
          }),
        }),
      };
    },
  };
  return { client, state };
}

afterEach(() => { vi.useRealTimers(); });

describe('requireAdmin', () => {
  it('E8: dos peticiones del mismo admin en 30 s consultan user_preferences una vez y reciben el plan', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-01T10:00:00Z'));
    const { client, state } = fakeClient();

    const first = await requireAdmin(req(), fakeRes(), client);
    const second = await requireAdmin(req(), fakeRes(), client);

    expect(state.prefsQueries).toBe(1);
    expect(first).toMatchObject({ user: { id: 'u1' }, plan: 'admin' });
    expect(second).toMatchObject({ user: { id: 'u1' }, plan: 'admin' });
  });

  it('E9: pasados 30 s la segunda petición vuelve a consultar el plan (2 en total)', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-01T10:00:00Z'));
    const { client, state } = fakeClient();

    await requireAdmin(req(), fakeRes(), client);
    vi.setSystemTime(new Date('2026-12-01T10:00:31Z'));
    await requireAdmin(req(), fakeRes(), client);

    expect(state.prefsQueries).toBe(2);
  });

  it('E10: si getUser pasa del presupuesto responde 504 upstream_timeout y no deja la promesa colgada', async () => {
    vi.useFakeTimers();
    const slow = () => new Promise((resolve) => {
      setTimeout(() => resolve({ data: { user: { id: 'u1' } }, error: null }), 5000);
    });
    const { client, state } = fakeClient({ getUser: slow });
    const res = fakeRes();

    const pending = requireAdmin(req(), res, client);
    await vi.advanceTimersByTimeAsync(4100);
    const result = await pending;

    expect(result).toBeNull();
    expect(res.statusCode).toBe(504);
    expect(res.body).toMatchObject({ error: 'upstream_timeout' });
    // No llegó a leer el plan: el presupuesto lo cortó antes.
    expect(state.prefsQueries).toBe(0);
  });

  it('fallo al leer user_preferences → 500 genérico, sin detail ni mensaje interno de Supabase', async () => {
    const { client } = fakeClient({
      prefsError: 'relation "user_preferences" does not exist (detalle interno)',
    });
    const res = fakeRes();

    const result = await requireAdmin(req(), res, client);

    expect(result).toBeNull();
    expect(res.statusCode).toBe(500);
    expect(res.body).toEqual({ error: 'Could not read user plan' });
    expect(res.body).not.toHaveProperty('detail');
    expect(JSON.stringify(res.body)).not.toContain('does not exist');
  });
});
