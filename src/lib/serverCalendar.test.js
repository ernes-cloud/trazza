import { describe, it, expect, vi } from 'vitest';
import { fetchServerCalendar } from './serverCalendar';

const respond = (status, body) => vi.fn(async () => ({ ok: status < 400, status, json: async () => body }));

describe('fetchServerCalendar', () => {
  it('devuelve las filas del server', async () => {
    const fetchImpl = respond(200, { rows: [{ symbol: 'AAPL' }] });
    expect(await fetchServerCalendar('dividends', { fetchImpl })).toEqual([{ symbol: 'AAPL' }]);
    expect(fetchImpl.mock.calls[0][0]).toBe('/api/market-calendar/dividends');
  });

  it('null ante un error HTTP, un cuerpo vacío o un fallo de red (el llamante cae al día a día)', async () => {
    expect(await fetchServerCalendar('earnings', { fetchImpl: respond(503, {}) })).toBeNull();
    expect(await fetchServerCalendar('earnings', { fetchImpl: respond(200, { rows: [] }) })).toBeNull();
    expect(await fetchServerCalendar('earnings', { fetchImpl: respond(200, null) })).toBeNull();
    expect(await fetchServerCalendar('earnings', { fetchImpl: vi.fn(async () => { throw new TypeError('network'); }) })).toBeNull();
  });
});

/**
 * E3 · `fetchServerCalendar` sigue devolviendo SOLO las filas (object[] | null),
 * y de paso registra la señal `eodhdPlatformConfigured` que decide si el
 * cliente puede pedir a EODHD. El valor de retorno no cambia.
 */
describe('fetchServerCalendar — señal de EODHD para el cliente', () => {
  const loadAvailability = async () => {
    const availability = await import('./eodhdAvailability.js');
    availability.resetEodhdAvailability();
    return availability;
  };

  it('E3 · devuelve las filas y registra platformConfigured=false', async () => {
    const availability = await loadAvailability();
    availability.setUserEodhdKeyConfigured(false);
    expect(availability.canUseEodhdCalendar('dividends')).toBe(true); // sondeo único

    const fetchImpl = respond(200, { rows: [{ symbol: 'AAPL' }], eodhdPlatformConfigured: false });
    expect(await fetchServerCalendar('dividends', { fetchImpl })).toEqual([{ symbol: 'AAPL' }]);
    expect(availability.canUseEodhdCalendar('dividends')).toBe(false);
  });

  it('E3 · platformConfigured=true habilita EODHD aunque el usuario no tenga key', async () => {
    const availability = await loadAvailability();
    availability.setUserEodhdKeyConfigured(false);

    const fetchImpl = respond(200, { rows: [{ symbol: 'AAPL' }], eodhdPlatformConfigured: true });
    await fetchServerCalendar('dividends', { fetchImpl });
    expect(availability.canUseEodhdCalendar('dividends')).toBe(true);
  });
});
