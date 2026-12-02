import { describe, it, expect, beforeEach } from 'vitest';

/**
 * Única fuente de verdad de la disponibilidad de EODHD en el cliente.
 *
 * La matriz es pequeña pero cada rama evita (o permite) una petición que el
 * proxy contestaría con 403. Se fija aquí para que nadie la "simplifique" a un
 * booleano y reintroduzca los 403 especulativos del Dashboard.
 */

let module = null;
try {
  module = await import('./eodhdAvailability.js');
} catch {
  module = null;
}

const {
  setPlatformEodhdConfigured,
  setUserEodhdKeyConfigured,
  canUseEodhdCalendar,
  markEodhdCalendarUnavailable,
  resetEodhdAvailability,
} = module ?? {};

beforeEach(() => {
  resetEodhdAvailability?.();
});

describe('canUseEodhdCalendar — matriz de decisión', () => {
  it('sin señal de plataforma se permite el sondeo único (dev, 503, ruta sin desplegar)', () => {
    setUserEodhdKeyConfigured(false);
    expect(canUseEodhdCalendar('dividends')).toBe(true);
    expect(canUseEodhdCalendar('earnings')).toBe(true);
  });

  it('plataforma sin key y usuario sin key → false: el 403 es seguro, no se pregunta', () => {
    setPlatformEodhdConfigured(false);
    setUserEodhdKeyConfigured(false);
    expect(canUseEodhdCalendar('dividends')).toBe(false);
    expect(canUseEodhdCalendar('earnings')).toBe(false);
  });

  it('la key del usuario habilita aunque la plataforma no tenga key', () => {
    setPlatformEodhdConfigured(false);
    setUserEodhdKeyConfigured(true);
    expect(canUseEodhdCalendar('dividends')).toBe(true);
    expect(canUseEodhdCalendar('earnings')).toBe(true);
  });

  it('la key de plataforma habilita aunque el usuario no tenga key', () => {
    setPlatformEodhdConfigured(true);
    setUserEodhdKeyConfigured(false);
    expect(canUseEodhdCalendar('dividends')).toBe(true);
    expect(canUseEodhdCalendar('earnings')).toBe(true);
  });

  it('volver a null la señal de plataforma recupera el sondeo único', () => {
    setPlatformEodhdConfigured(false);
    setUserEodhdKeyConfigured(false);
    expect(canUseEodhdCalendar('dividends')).toBe(false);
    setPlatformEodhdConfigured(null);
    expect(canUseEodhdCalendar('dividends')).toBe(true);
  });

  it('el usuario que borra su key vuelve a quedar bloqueado si la plataforma no tiene', () => {
    setPlatformEodhdConfigured(false);
    setUserEodhdKeyConfigured(true);
    expect(canUseEodhdCalendar('dividends')).toBe(true);
    setUserEodhdKeyConfigured(false);
    expect(canUseEodhdCalendar('dividends')).toBe(false);
  });
});

describe('markEodhdCalendarUnavailable — degradación por sesión y por calendario', () => {
  it('un 403 upstream corta solo el calendario afectado', () => {
    setPlatformEodhdConfigured(true);
    setUserEodhdKeyConfigured(false);
    markEodhdCalendarUnavailable('dividends');
    expect(canUseEodhdCalendar('dividends')).toBe(false);
    expect(canUseEodhdCalendar('earnings')).toBe(true);
  });

  it('el corte por sesión gana a una key de plataforma presente', () => {
    setPlatformEodhdConfigured(true);
    setUserEodhdKeyConfigured(false);
    markEodhdCalendarUnavailable('earnings');
    expect(canUseEodhdCalendar('earnings')).toBe(false);
  });

  it('E8 · guardar la key en Ajustes reactiva ambos calendarios sin recargar', () => {
    setPlatformEodhdConfigured(false);
    setUserEodhdKeyConfigured(false);
    markEodhdCalendarUnavailable('dividends');
    markEodhdCalendarUnavailable('earnings');
    expect(canUseEodhdCalendar('dividends')).toBe(false);
    expect(canUseEodhdCalendar('earnings')).toBe(false);

    setUserEodhdKeyConfigured(true);

    expect(canUseEodhdCalendar('dividends')).toBe(true);
    expect(canUseEodhdCalendar('earnings')).toBe(true);
  });
});

describe('resetEodhdAvailability', () => {
  it('devuelve el módulo al estado inicial de sesión', () => {
    setPlatformEodhdConfigured(false);
    setUserEodhdKeyConfigured(true);
    markEodhdCalendarUnavailable('dividends');
    markEodhdCalendarUnavailable('earnings');

    resetEodhdAvailability();
    setUserEodhdKeyConfigured(false);

    // Sesión nueva sin señal de plataforma: sondeo único permitido otra vez.
    expect(canUseEodhdCalendar('dividends')).toBe(true);
    expect(canUseEodhdCalendar('earnings')).toBe(true);
  });
});
