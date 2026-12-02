import { describe, it, expect, vi, afterEach } from 'vitest';

/**
 * ADMIN-USERS-TIMEOUT · /api/admin/funnel: el payload completo (RPC + paginación
 * de Auth) se cachea 60 s. Hoy cada GET ejecuta el RPC y pagina Auth de nuevo.
 */

const h = vi.hoisted(() => {
  const client = {
    rpc: vi.fn(),
    from: vi.fn(),
  };
  return {
    client,
    requireAdmin: vi.fn(async () => ({ user: { id: 'admin-1' }, plan: 'admin' })),
    listAllAuthUsers: vi.fn(),
  };
});

vi.mock('../lib/adminSupabase.js', () => ({ supabaseAdmin: h.client }));
vi.mock('../lib/requireAdmin.js', () => ({ requireAdmin: h.requireAdmin }));
vi.mock('../lib/authUsers.js', () => ({ listAllAuthUsers: h.listAllAuthUsers }));

const { adminFunnel } = await import('./adminFunnel.js');

function fakeRes() {
  const res = { statusCode: 200, body: null };
  res.status = (c) => { res.statusCode = c; return res; };
  res.json = (b) => { res.body = b; return res; };
  return res;
}

const req = () => ({ headers: { authorization: 'Bearer t' }, query: {} });

const funnelRows = [
  { user_id: 'u1', has_broker: true, positions: 2, active_30: true },
  { user_id: 'u2', has_broker: false, positions: 0, active_30: false },
];

function install({ rows = funnelRows } = {}) {
  h.client.rpc.mockResolvedValue({ data: rows, error: null });
  h.client.from.mockImplementation(() => {
    const q = {
      select: () => q,
      gte: () => q,
      order: () => Promise.resolve({ data: [], error: null }),
    };
    return q;
  });
  h.listAllAuthUsers.mockResolvedValue([{ id: 'u1', email: 'a@example.test', created_at: '2026-11-01T00:00:00Z' }]);
}

afterEach(() => { vi.useRealTimers(); vi.clearAllMocks(); });

describe('adminFunnel (caché 60 s)', () => {
  it('E14: dos GET en 10 s ejecutan el RPC una sola vez y devuelven el mismo JSON', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-01T10:00:00Z'));
    install();

    const res1 = fakeRes();
    await adminFunnel(req(), res1);
    vi.setSystemTime(new Date('2026-12-01T10:00:10Z'));
    const res2 = fakeRes();
    await adminFunnel(req(), res2);

    expect(res1.statusCode).toBe(200);
    expect(h.client.rpc).toHaveBeenCalledTimes(1);
    expect(h.listAllAuthUsers).toHaveBeenCalledTimes(1);
    expect(res2.body).toEqual(res1.body);
  });

  it('E15: a los 61 s el RPC se ejecuta de nuevo (2 en total)', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-01T10:00:00Z'));
    install();

    await adminFunnel(req(), fakeRes());
    vi.setSystemTime(new Date('2026-12-01T10:01:01Z'));
    const res2 = fakeRes();
    await adminFunnel(req(), res2);

    expect(h.client.rpc).toHaveBeenCalledTimes(2);
    expect(res2.statusCode).toBe(200);
  });

  it('Paginación de Auth que nunca responde → 200 con sources:null y sin colgarse (presupuesto corto)', async () => {
    // Reloj muy por delante del payload cacheado por E15: fuerza una pasada limpia.
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-01T13:00:00Z'));
    install();
    h.listAllAuthUsers.mockReturnValue(new Promise(() => {})); // nunca resuelve

    // Quedan 100 ms del presupuesto global de 10 s.
    const res = fakeRes();
    const request = adminFunnel({ ...req(), adminUsedMs: 9_900 }, res);
    await vi.advanceTimersByTimeAsync(200);
    await request;

    expect(h.listAllAuthUsers).toHaveBeenCalledTimes(1);
    expect(res.statusCode).toBe(200);
    expect(res.body.sources).toBeNull();
    expect(Array.isArray(res.body.steps)).toBe(true);
  });
});
