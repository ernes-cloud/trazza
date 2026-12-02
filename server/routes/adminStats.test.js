import { describe, it, expect, vi, beforeEach } from 'vitest';

/**
 * ADMIN-USERS-TIMEOUT · /api/admin/stats: un fallo no tipado responde 500 con
 * mensaje genérico, nunca con el detalle de Supabase (spec E21). El cliente es
 * falso: cualquier consulta encadena y resuelve, salvo la tabla que se rompe.
 */

const h = vi.hoisted(() => {
  const client = {
    auth: { admin: { listUsers: vi.fn() } },
    from: vi.fn(),
  };
  return {
    client,
    requireAdmin: vi.fn(async () => ({ user: { id: 'admin-1' }, plan: 'admin' })),
  };
});

vi.mock('../lib/adminSupabase.js', () => ({ supabaseAdmin: h.client }));
vi.mock('../lib/requireAdmin.js', () => ({ requireAdmin: h.requireAdmin }));

const { adminStats } = await import('./adminStats.js');

function fakeRes() {
  const res = { statusCode: 200, body: null };
  res.status = (c) => { res.statusCode = c; return res; };
  res.json = (b) => { res.body = b; return res; };
  return res;
}

/** Consulta encadenable: resuelve vacía salvo la tabla marcada como rota. */
function table(table, brokenTable) {
  const result = table === brokenTable
    ? Promise.reject(new Error('ai_usage: connection reset by peer (detalle interno)'))
    : Promise.resolve({ data: [], error: null, count: 0 });
  const q = {};
  for (const method of ['select', 'gte', 'or', 'order', 'limit', 'eq']) q[method] = () => q;
  q.then = (resolve, reject) => result.then(resolve, reject);
  return q;
}

beforeEach(() => {
  vi.clearAllMocks();
  h.requireAdmin.mockResolvedValue({ user: { id: 'admin-1' }, plan: 'admin' });
  h.client.auth.admin.listUsers.mockResolvedValue({ data: { users: [] }, error: null });
});

describe('adminStats', () => {
  it('un error no tipado de Supabase → 500 genérico, sin message ni detail interno', async () => {
    h.client.from.mockImplementation((name) => table(name, 'ai_usage'));

    const res = fakeRes();
    await adminStats({ headers: { authorization: 'Bearer t' }, query: {} }, res);

    expect(res.statusCode).toBe(500);
    expect(res.body).toEqual({ error: 'Internal server error' });
    expect(res.body).not.toHaveProperty('detail');
    expect(res.body).not.toHaveProperty('message');
    expect(JSON.stringify(res.body)).not.toContain('connection reset');
  });
});
