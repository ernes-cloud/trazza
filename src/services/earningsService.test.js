import { describe, it, expect, vi, afterEach } from 'vitest';

/**
 * Espejo del 403 en el calendario de RESULTADOS: `earningsService` tenía el
 * mismo `fetch` especulativo a `/api/eodhd-secure/calendar/earnings`. Sin key
 * configurada el resultado es el mismo 403 inútil en cada carga del Dashboard.
 */

vi.mock('@/lib/authHeaders', () => ({
  authHeaders: async () => ({ Authorization: 'Bearer test-jwt' }),
}));

const NASDAQ_ROW = { symbol: 'AAPL', date: '2026-12-10', name: 'Apple Demo' };

const jsonResponse = (body, status = 200) => ({
  ok: status < 400,
  status,
  json: async () => body,
});

async function loadEarningsService({ platformConfigured, eodhdStatus = 200 } = {}) {
  vi.resetModules();

  let availability = null;
  try {
    availability = await import('@/lib/eodhdAvailability');
    availability.resetEodhdAvailability();
  } catch {
    availability = null;
  }

  const fetchImpl = vi.fn(async (url) => {
    const target = String(url);
    if (target.includes('/api/market-calendar/earnings')) {
      return jsonResponse({
        rows: [NASDAQ_ROW],
        generatedAt: '2026-12-01T00:00:00.000Z',
        eodhdPlatformConfigured: platformConfigured,
      });
    }
    if (target.includes('/api/eodhd-secure/calendar/earnings')) {
      return jsonResponse({ earnings: [] }, eodhdStatus);
    }
    return jsonResponse({}, 404); // Yahoo profile y todo lo demás
  });
  globalThis.fetch = fetchImpl;

  const { earningsService } = await import('@/services/earningsService');
  return { availability, earningsService, fetchImpl };
}

const urlsOf = (fetchImpl) => fetchImpl.mock.calls.map(([url]) => String(url));
const eodhdCalls = (fetchImpl) => urlsOf(fetchImpl)
  .filter((url) => url.includes('/api/eodhd-secure/calendar/earnings'));

afterEach(() => {
  delete globalThis.fetch;
});

describe('earningsService · sin key configurada no hay 403 espejo', () => {
  it('E9 · no consulta el calendario EODHD de resultados y cae a Yahoo', async () => {
    const { availability, earningsService, fetchImpl } = await loadEarningsService({ platformConfigured: false });
    availability?.setUserEodhdKeyConfigured(false);

    await earningsService.getEarnings('ASML.AS');

    expect(eodhdCalls(fetchImpl)).toHaveLength(0);
    expect(urlsOf(fetchImpl).some((url) => url.includes('/api/yahoo-profile/ASML.AS'))).toBe(true);
  });

  it('sigue consultando EODHD cuando la plataforma sí tiene key', async () => {
    const { availability, earningsService, fetchImpl } = await loadEarningsService({ platformConfigured: true });
    if (!availability) throw new Error('falta src/lib/eodhdAvailability.js');
    availability.setUserEodhdKeyConfigured(false);

    await earningsService.getEarnings('ASML.AS');

    expect(eodhdCalls(fetchImpl)).toHaveLength(1);
  });
});
