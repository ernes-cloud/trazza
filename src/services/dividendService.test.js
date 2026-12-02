import { describe, it, expect, vi, afterEach } from 'vitest';

/**
 * Puerta de EODHD en el calendario de dividendos del Dashboard.
 *
 * La regresión que se fija: con el servidor sin `EODHD_PLATFORM_KEY` y el
 * usuario sin key en Ajustes, el cliente hacía SIEMPRE un `GET
 * /api/eodhd-secure/calendar/dividends` que el proxy contesta 403 (fail-closed
 * deliberado, cubierto en marketProxy.eodhd.test.js). Ese 403 no es un fallo
 * transitorio: no debe pedirse.
 *
 * Los caches del servicio son module-level, así que cada caso reimporta el
 * módulo (`vi.resetModules`) para partir de cero.
 */

vi.mock('@/lib/authHeaders', () => ({
  authHeaders: async () => ({ Authorization: 'Bearer test-jwt' }),
}));

const NASDAQ_ROW = { symbol: 'AAPL', exDate: '2026-12-10', name: 'Apple Demo', amount: 0.25 };

const jsonResponse = (body, status = 200) => ({
  ok: status < 400,
  status,
  json: async () => body,
});

async function loadDividendService({ platformConfigured, eodhdStatus = 200 } = {}) {
  vi.resetModules();

  let availability = null;
  try {
    availability = await import('@/lib/eodhdAvailability');
    availability.resetEodhdAvailability();
  } catch {
    availability = null; // todavía no existe: el servicio deberá comportarse igual
  }

  const fetchImpl = vi.fn(async (url) => {
    const target = String(url);
    if (target.includes('/api/market-calendar/dividends')) {
      return jsonResponse({
        rows: [NASDAQ_ROW],
        generatedAt: '2026-12-01T00:00:00.000Z',
        eodhdPlatformConfigured: platformConfigured,
      });
    }
    if (target.includes('/api/eodhd-secure/calendar/dividends')) {
      return jsonResponse({ dividends: [] }, eodhdStatus);
    }
    return jsonResponse({}, 404); // Yahoo y todo lo demás
  });
  globalThis.fetch = fetchImpl;

  const { dividendService } = await import('@/services/dividendService');
  return { availability, dividendService, fetchImpl };
}

const urlsOf = (fetchImpl) => fetchImpl.mock.calls.map(([url]) => String(url));
const eodhdCalls = (fetchImpl) => urlsOf(fetchImpl)
  .filter((url) => url.includes('/api/eodhd-secure/calendar/dividends'));

afterEach(() => {
  delete globalThis.fetch;
});

describe('dividendService · calendario EODHD sin key configurada', () => {
  it('E4 · sin key de plataforma ni de usuario no consulta EODHD y cae a Yahoo', async () => {
    const { availability, dividendService, fetchImpl } = await loadDividendService({ platformConfigured: false });
    availability?.setUserEodhdKeyConfigured(false);

    await dividendService.getDividend('ASML.AS');

    expect(eodhdCalls(fetchImpl)).toHaveLength(0);
    expect(urlsOf(fetchImpl).some((url) => url.includes('/api/yahoo/v8/finance/chart/ASML.AS'))).toBe(true);
  });

  it('E5 · con key de usuario sí consulta EODHD aunque la plataforma no tenga key', async () => {
    const { availability, dividendService, fetchImpl } = await loadDividendService({ platformConfigured: false });
    if (!availability) throw new Error('falta src/lib/eodhdAvailability.js');
    availability.setUserEodhdKeyConfigured(true);

    await dividendService.getDividend('ASML.AS');

    expect(availability.canUseEodhdCalendar('dividends')).toBe(true);
    expect(eodhdCalls(fetchImpl)).toHaveLength(1);
  });

  it('E6 · con key de plataforma sí consulta EODHD aunque el usuario no tenga key', async () => {
    const { availability, dividendService, fetchImpl } = await loadDividendService({ platformConfigured: true });
    if (!availability) throw new Error('falta src/lib/eodhdAvailability.js');
    availability.setUserEodhdKeyConfigured(false);

    await dividendService.getDividend('ASML.AS');

    expect(availability.canUseEodhdCalendar('dividends')).toBe(true);
    expect(eodhdCalls(fetchImpl)).toHaveLength(1);
  });
});

describe('dividendService · 403 upstream con key configurada', () => {
  it('E7 · degrada a Yahoo, marca el calendario y no reintenta con el siguiente ticker', async () => {
    const { availability, dividendService, fetchImpl } = await loadDividendService({
      platformConfigured: true,
      eodhdStatus: 403,
    });
    if (!availability) throw new Error('falta src/lib/eodhdAvailability.js');
    availability.setUserEodhdKeyConfigured(false);

    await expect(dividendService.getDividend('ASML.AS')).resolves.toBeNull();
    expect(eodhdCalls(fetchImpl)).toHaveLength(1);
    expect(availability.canUseEodhdCalendar('dividends')).toBe(false);

    await dividendService.getDividend('SAP.DE');
    expect(eodhdCalls(fetchImpl)).toHaveLength(1);
  });
});
