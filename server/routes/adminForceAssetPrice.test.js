import { describe, it, expect, vi, beforeEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const maybeSingle = vi.fn();
const rpc = vi.fn(async () => ({ data: true, error: null }));
vi.mock('../lib/adminSupabase.js', () => ({
  supabaseAdmin: {
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle }) }),
      update: () => ({ eq: vi.fn(async () => ({ error: null })) }),
    }),
    rpc,
  },
}));
vi.mock('../lib/requireAdmin.js', () => ({
  requireAdmin: vi.fn(async (req, res) => {
    if (req.headers.authorization !== 'Bearer admin') {
      res.status(403).json({ error: 'no' });
      return null;
    }
    return { id: 'admin-1' };
  }),
}));
const addLog = vi.fn();
vi.mock('../lib/logBuffer.js', () => ({ addLog: (...a) => addLog(...a) }));

const { adminForceAssetPrice } = await import('./adminForceAssetPrice.js');

function fakeRes() {
  const res = { statusCode: 200, body: null };
  res.status = (c) => { res.statusCode = c; return res; };
  res.json = (b) => { res.body = b; return res; };
  return res;
}

const ROOT = path.resolve(import.meta.dirname, '../..');
const AID = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';

describe('POST /api/admin/force-asset-price', () => {
  beforeEach(() => {
    maybeSingle.mockReset();
    rpc.mockClear().mockResolvedValue({ data: true, error: null });
    addLog.mockClear();
  });

  it('sin admin: 403', async () => {
    const res = fakeRes();
    await adminForceAssetPrice({ headers: {}, body: { assetId: AID, price: 1, reason: 'x' } }, res);
    expect(res.statusCode).toBe(403);
    expect(rpc).not.toHaveBeenCalled();
  });

  it('rechaza body inválido (precio negativo / reason vacío o ausente / assetId no uuid)', async () => {
    const bad = [
      { assetId: AID, price: -1, reason: 'ok' },
      { assetId: AID, price: 10, reason: '' },
      { assetId: AID, price: 10, reason: '   ' },
      { assetId: AID, price: 10 },
      { assetId: AID, price: 10, reason: null },
      { assetId: 'aid', price: 10, reason: 'ok' },
      { assetId: 'not-a-uuid', price: 10, reason: 'ok' },
    ];
    for (const body of bad) {
      const res = fakeRes();
      await adminForceAssetPrice({ headers: { authorization: 'Bearer admin' }, body }, res);
      expect(res.statusCode).toBe(400);
      expect(rpc).not.toHaveBeenCalled();
    }
  });

  it('rechaza string/boolean aunque Number() los convertiría', async () => {
    for (const price of ['10', true, false, '1e2']) {
      const res = fakeRes();
      await adminForceAssetPrice(
        { headers: { authorization: 'Bearer admin' }, body: { assetId: AID, price, reason: 'split' } },
        res,
      );
      expect(res.statusCode).toBe(400);
    }
    expect(rpc).not.toHaveBeenCalled();
  });

  it('llama force_asset_price atómico con reason (no clear-NULL ni update_asset_market_data)', async () => {
    maybeSingle.mockResolvedValue({ data: { id: AID, ticker: 'ACME', current_price: 100 }, error: null });
    const res = fakeRes();
    await adminForceAssetPrice(
      { headers: { authorization: 'Bearer admin' }, body: { assetId: AID, price: 10, reason: 'split 10:1' } },
      res,
    );
    expect(res.statusCode).toBe(200);
    expect(res.body).toMatchObject({
      ok: true, ticker: 'ACME', previous: 100, price: 10, reason: 'split 10:1',
    });
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith('force_asset_price', {
      p_asset_id: AID,
      p_new_price: 10,
      p_reason: 'split 10:1',
      p_admin_user_id: 'admin-1',
    });
    expect(rpc.mock.calls[0][0]).not.toBe('update_asset_market_data');
    // addLog puede ir de paso, pero la auditoría real es la RPC (tabla).
    expect(addLog).toHaveBeenCalled();
  });

  it('404 si el asset no existe', async () => {
    maybeSingle.mockResolvedValue({ data: null, error: null });
    const res = fakeRes();
    await adminForceAssetPrice(
      { headers: { authorization: 'Bearer admin' }, body: { assetId: AID, price: 1, reason: 'x' } },
      res,
    );
    expect(res.statusCode).toBe(404);
    expect(rpc).not.toHaveBeenCalled();
  });

  it('500 si falla la lectura del asset (readErr), sin 404 ni RPC', async () => {
    maybeSingle.mockResolvedValue({ data: null, error: { message: 'read boom' } });
    const res = fakeRes();
    await adminForceAssetPrice(
      { headers: { authorization: 'Bearer admin' }, body: { assetId: AID, price: 10, reason: 'split' } },
      res,
    );
    expect(res.statusCode).toBe(500);
    expect(res.body).toEqual({ error: 'read boom' });
    expect(rpc).not.toHaveBeenCalled();
  });

  it('500 si la RPC falla (rpcErr)', async () => {
    maybeSingle.mockResolvedValue({ data: { id: AID, ticker: 'ACME', current_price: 100 }, error: null });
    rpc.mockResolvedValueOnce({ data: null, error: { message: 'rpc boom' } });
    const res = fakeRes();
    await adminForceAssetPrice(
      { headers: { authorization: 'Bearer admin' }, body: { assetId: AID, price: 10, reason: 'split' } },
      res,
    );
    expect(res.statusCode).toBe(500);
    expect(res.body).toEqual({ error: 'rpc boom' });
    expect(addLog).not.toHaveBeenCalled();
  });

  it('500 si applied === false (RPC rechaza el update)', async () => {
    maybeSingle.mockResolvedValue({ data: { id: AID, ticker: 'ACME', current_price: 100 }, error: null });
    rpc.mockResolvedValueOnce({ data: false, error: null });
    const res = fakeRes();
    await adminForceAssetPrice(
      { headers: { authorization: 'Bearer admin' }, body: { assetId: AID, price: 10, reason: 'split' } },
      res,
    );
    expect(res.statusCode).toBe(500);
    expect(res.body).toEqual({ error: 'force_asset_price rejected the update' });
    expect(addLog).not.toHaveBeenCalled();
  });
});

describe('migración 20261028000100_force_asset_price', () => {
  const sql = fs.readFileSync(
    path.join(ROOT, 'supabase/migrations/20261028000100_force_asset_price.sql'),
    'utf8',
  ).split('\n').map((l) => l.replace(/--.*$/, '')).join('\n');

  it('RPC atómica con reason, log de auditoría y EXECUTE solo service_role', () => {
    expect(sql).toMatch(/CREATE OR REPLACE FUNCTION public\.force_asset_price\s*\(/);
    expect(sql).toMatch(/p_reason\s+text/);
    expect(sql).toMatch(/reason required/);
    expect(sql).toMatch(/INSERT INTO public\.asset_price_force_log/);
    expect(sql).toMatch(/SET current_price = p_new_price/);
    expect(sql).not.toMatch(/current_price\s*=\s*NULL/i);
    expect(sql).toMatch(/ON DELETE SET NULL/);
    expect(sql).toMatch(/asset_price_force_log_asset_id_idx/);
    expect(sql).toMatch(/GRANT EXECUTE ON FUNCTION public\.force_asset_price\(uuid, numeric, text, uuid\) TO service_role/);
    expect(sql).toMatch(/REVOKE (ALL|EXECUTE) ON FUNCTION public\.force_asset_price/);
    expect(sql).toMatch(/REVOKE ALL ON public\.asset_price_force_log FROM PUBLIC, anon, authenticated/);
  });

  it('el handler no hace UPDATE null ni update_asset_market_data; valida uuid', () => {
    const src = fs.readFileSync(path.join(ROOT, 'server/routes/adminForceAssetPrice.js'), 'utf8');
    expect(src).toMatch(/force_asset_price/);
    expect(src).not.toMatch(/update_asset_market_data/);
    expect(src).not.toMatch(/current_price:\s*null/);
    expect(src).toMatch(/typeof price !== 'number'/);
    expect(src).toMatch(/!reason/);
    expect(src).toMatch(/UUID_RE/);
    expect(src).toMatch(/applied === false/);
    expect(src).toMatch(/rpcErr/);
  });
});
