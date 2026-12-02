import { describe, it, expect, vi, afterEach } from 'vitest';
import { createCalendarStore, buildCalendarPayload } from './marketCalendar.js';

const ROWS = [{ symbol: 'AAPL', exDate: '2026-11-10' }];

function setup(fetchImpl, { ttlMs = 1000, failTtlMs = 100 } = {}) {
  let t = 0;
  const fetcher = vi.fn(fetchImpl);
  const get = createCalendarStore({ fetchers: { dividends: fetcher }, ttlMs, failTtlMs, now: () => t });
  return { get, fetcher, advance: (ms) => { t += ms; } };
}

describe('createCalendarStore', () => {
  it('construye una vez y sirve de caché mientras está fresco', async () => {
    const { get, fetcher, advance } = setup(async () => ROWS);
    expect(await get('dividends')).toMatchObject({ status: 200, rows: ROWS });
    advance(999);
    await get('dividends');
    expect(fetcher).toHaveBeenCalledTimes(1);
    advance(2);
    await get('dividends');
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('las peticiones simultáneas comparten UNA construcción', async () => {
    let release;
    const { get, fetcher } = setup(() => new Promise((r) => { release = () => r(ROWS); }));
    const all = Promise.all([get('dividends'), get('dividends'), get('dividends')]);
    release();
    const results = await all;
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(results.every((r) => r.status === 200)).toBe(true);
  });

  it('un calendario vacío no se guarda: 503 y no se reintenta hasta pasado failTtl', async () => {
    const { get, fetcher, advance } = setup(async () => []);
    expect((await get('dividends')).status).toBe(503);
    advance(50);
    expect((await get('dividends')).status).toBe(503);
    expect(fetcher).toHaveBeenCalledTimes(1);
    advance(60);
    await get('dividends');
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('si la renovación falla, sirve los datos anteriores', async () => {
    let fail = false;
    const { get, advance } = setup(async () => { if (fail) throw new Error('nasdaq 403'); return ROWS; });
    await get('dividends');
    fail = true;
    advance(2000); // caducado
    expect(await get('dividends')).toMatchObject({ status: 200, rows: ROWS });
  });

  it('un tipo desconocido es 404 y no llama a nada', async () => {
    const { get, fetcher } = setup(async () => ROWS);
    expect((await get('splits')).status).toBe(404);
    expect(fetcher).not.toHaveBeenCalled();
  });
});

/**
 * E1/E2 · La respuesta de /api/market-calendar/:kind declara si la PLATAFORMA
 * tiene EODHD configurado (`EODHD_PLATFORM_KEY`). El cliente necesita ese dato
 * para no disparar un fetch condenado a 403; la clave, obviamente, no viaja.
 */
describe('buildCalendarPayload — señal de plataforma EODHD', () => {
  const ROWS = [{ symbol: 'AAPL', exDate: '2026-11-10' }];
  const generatedAt = Date.UTC(2026, 11, 1, 8, 0, 0);
  const originalKey = process.env.EODHD_PLATFORM_KEY;

  afterEach(() => {
    if (originalKey === undefined) delete process.env.EODHD_PLATFORM_KEY;
    else process.env.EODHD_PLATFORM_KEY = originalKey;
  });

  it('E1 · sin EODHD_PLATFORM_KEY informa false junto a rows y generatedAt', () => {
    delete process.env.EODHD_PLATFORM_KEY;
    const payload = buildCalendarPayload({ rows: ROWS, generatedAt });
    expect(payload.rows).toEqual(ROWS);
    expect(payload.generatedAt).toBe(new Date(generatedAt).toISOString());
    expect(payload.eodhdPlatformConfigured).toBe(false);
  });

  it('E2 · con EODHD_PLATFORM_KEY informa true y no filtra la clave', () => {
    process.env.EODHD_PLATFORM_KEY = 'test-key-123';
    const payload = buildCalendarPayload({ rows: ROWS, generatedAt });
    expect(payload.eodhdPlatformConfigured).toBe(true);
    expect(JSON.stringify(payload)).not.toContain('test-key-123');
    expect(Object.keys(payload).sort()).toEqual(['eodhdPlatformConfigured', 'generatedAt', 'rows']);
  });
});
