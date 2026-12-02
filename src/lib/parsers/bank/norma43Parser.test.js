import { describe, it, expect } from 'vitest';
import { BANK_MOVEMENT_KINDS } from './bankCsv';
import * as bankCsvModule from './bankCsv';

/**
 * FIXTURES 100% SINTÉTICOS — ni un dato procede de un extracto real.
 *
 * Un extracto bancario contiene datos de TERCEROS (contrapartes), la
 * trayectoria del patrimonio del titular y su geolocalización inferible por los
 * comercios. `docs de desarrollo` prohíbe usarlos como fixture (RGPD), así
 * que aquí se construyen los registros de ancho fijo 80 del estándar AEB
 * (Cuaderno 43 / CSB43) con comercios, titulares, importes y saldos inventados.
 *
 * Los helpers codifican las POSICIONES de la especificación (1-based) para que
 * un fixture torcido falle aquí y no parezca un fallo del parser.
 */

let norma43 = {};
try {
  norma43 = await import('./norma43Parser.js');
} catch {
  norma43 = {};
}
const { parseNorma43Statement, auditNorma43Statement, Norma43ParseError } = norma43;
// La especificación admite el helper en bankCsv.js o en norma43Parser.js.
const pick = (mod, key) => (mod && typeof mod[key] === 'function' ? mod[key] : undefined);
const decodeStatementBuffer = norma43.decodeStatementBuffer
  ?? pick(bankCsvModule, 'decodeStatementBuffer');

const padRight = (value, len) => String(value ?? '').padEnd(len, ' ');
const amountField = (value) => String(Math.round(Math.abs(Number(value)) * 100)).padStart(14, '0');
const line = (parts) => padRight(parts.join(''), 80);

/** Registro 11 — cabecera de cuenta. */
function header11({
  entity = '0182', office = '1234', account = '0012345678',
  from = '260101', to = '260131', initialSign = '2', initial = 1000,
  currency = '978', holder = 'TITULAR DEMO',
} = {}) {
  return line([
    '11', entity, office, padRight(account, 10), from, to, initialSign,
    amountField(initial), currency, '1', padRight(holder, 26), '   ',
  ]);
}

/** Registro 22 — movimiento principal. `sign`: 1 = Debe (-), 2 = Haber (+). */
function movement22({
  entity = '0182', office = '1234', opDate = '260110', valueDate = '260109',
  common = '12', own = '000', sign = '1', amount = 45.5,
  doc = '', ref1 = '', ref2 = '',
} = {}) {
  return line([
    '22', entity, office, opDate, valueDate, common, padRight(own, 3), sign,
    amountField(amount), padRight(doc, 10), padRight(ref1, 12), padRight(ref2, 16),
  ]);
}

/** Registro 23 — concepto complementario (0..5 por cada 22). */
function concept23(code = '01', concept1 = '', concept2 = '') {
  return line(['23', code, padRight(concept1, 38), padRight(concept2, 38)]);
}

/** Registro 24 — equivalencia de divisa origen. */
function currency24(code = '01', currency = '840', amount = 25) {
  return line(['24', code, currency, amountField(amount)]);
}

/** Registro 33 — final de cuenta con sus totales. */
function footer33({
  entity = '0182', office = '1234', account = '0012345678',
  debitCount = 0, debitTotal = 0, creditCount = 0, creditTotal = 0,
  finalSign = '2', balance = 0, currency = '978',
} = {}) {
  return line([
    '33', padRight(entity + office + account, 18),
    String(debitCount).padStart(5, '0'), amountField(debitTotal),
    String(creditCount).padStart(5, '0'), amountField(creditTotal),
    finalSign, amountField(balance), currency,
  ]);
}

/** Registro 88 — fin de fichero, con el recuento de registros previos. */
function end88(count) {
  return line(['88', '9'.repeat(18), String(count).padStart(6, '0')]);
}

/**
 * Bloque completo 11..33 de una cuenta. Los totales y el saldo final se
 * calculan a partir de los movimientos, así que un fixture "válido" lo es por
 * construcción; `footer` permite torcerlo a propósito (E6).
 */
function block({
  entity = '0182', office = '1234', account = '0012345678',
  from = '260101', to = '260131', initial = 1000, currency = '978',
  holder = 'TITULAR DEMO', movements = [], footer = {},
} = {}) {
  const lines = [header11({ entity, office, account, from, to, initial, currency, holder })];
  let debitCount = 0; let debitTotal = 0; let creditCount = 0; let creditTotal = 0;

  for (const movement of movements) {
    const main = { entity, office, ...movement.main };
    lines.push(movement22(main));
    for (const concept of movement.concepts ?? []) {
      lines.push(concept23(concept.code ?? '01', concept.concept1 ?? '', concept.concept2 ?? ''));
    }
    for (const extra of movement.currencies ?? []) {
      lines.push(currency24(extra.code ?? '01', extra.currency ?? '840', extra.amount ?? 0));
    }
    const amount = Math.abs(Number(main.amount ?? 0));
    if (main.sign === '1') { debitCount += 1; debitTotal += amount; }
    else { creditCount += 1; creditTotal += amount; }
  }

  const balance = Number((initial + creditTotal - debitTotal).toFixed(2));
  lines.push(footer33({
    entity, office, account, debitCount, debitTotal, creditCount, creditTotal, balance, currency,
    ...footer,
  }));
  return lines;
}

const withEnd88 = (lines) => [...lines, end88(lines.length)];
const text = (lines) => lines.join('\r\n');

const captureError = (fn) => {
  try { fn(); } catch (error) { return error; }
  return null;
};

// ─────────────────────────────────────────────────────────────────────────────

describe('E1 · cuenta única estándar en EUR', () => {
  const file = text(withEnd88(block({
    initial: 1000,
    movements: [
      {
        main: { common: '12', sign: '1', amount: 45.5, opDate: '260110', valueDate: '260109' },
        concepts: [{ code: '01', concept1: 'COMPRA TARJETA DEMO' }],
      },
      {
        main: { common: '15', sign: '2', amount: 2000, opDate: '260115', valueDate: '260115' },
        concepts: [{ code: '01', concept1: 'NOMINA EMPRESA DEMO' }],
      },
    ],
  })));

  it('emite los dos movimientos en orden de fichero', () => {
    const movements = parseNorma43Statement(file);
    expect(movements).toHaveLength(2);
    expect(movements[0].merchant).toContain('COMPRA TARJETA DEMO');
    expect(movements[1].merchant).toContain('NOMINA EMPRESA DEMO');
  });

  it('la fecha del movimiento es la de VALOR y guarda la de operación', () => {
    const movements = parseNorma43Statement(file);
    expect(movements[0]).toMatchObject({
      date: '2026-01-09',
      bookedDate: '2026-01-10',
      amount: -45.5,
      fee: 0,
      currency: 'EUR',
      account: '0182-1234-0012345678',
      source: 'norma43',
    });
  });

  it('el Haber es positivo y el debe negativo, con 2 decimales', () => {
    const movements = parseNorma43Statement(file);
    expect(movements[1]).toMatchObject({ amount: 2000, fee: 0, currency: 'EUR' });
    expect(movements[0].amount).toBe(-45.5);
  });

  it('la auditoría cuadra contra 11/33 y el 88', () => {
    const audit = auditNorma43Statement(file);
    expect(audit.ok).toBe(true);
    expect(audit.checked).toBeGreaterThan(0);
    expect(audit.mismatches).toEqual([]);
  });
});

describe('E2 · varios registros 23 en un movimiento', () => {
  const file = text(withEnd88(block({
    movements: [{
      main: { common: '04', sign: '2', amount: 900, opDate: '260120', valueDate: '260120' },
      concepts: [
        { code: '01', concept1: 'TRANSFERENCIA   RECIBIDA  ', concept2: 'DE EMPRESA DEMO SL' },
        { code: '02', concept1: 'NOMINA', concept2: 'MES DE ENERO' },
        { code: '03', concept1: 'REFERENCIA', concept2: '0001' },
      ],
    }],
  })));

  it('no inventa movimientos: tres 23 siguen siendo un 22', () => {
    expect(parseNorma43Statement(file)).toHaveLength(1);
  });

  it('merchant es el primer segmento limpio y detail concatena en orden', () => {
    const [movement] = parseNorma43Statement(file);
    expect(movement.merchant).toBe('TRANSFERENCIA RECIBIDA');
    expect(movement.detail).toBe(
      'TRANSFERENCIA RECIBIDA DE EMPRESA DEMO SL NOMINA MES DE ENERO REFERENCIA 0001',
    );
  });
});

describe('E3 · conceptos comunes AEB', () => {
  const file = text(withEnd88(block({
    initial: 0,
    movements: [
      { main: { common: '15', sign: '2', amount: 1500 }, concepts: [{ concept1: 'NOMINA DEMO' }] },
      { main: { common: '15', sign: '1', amount: 120 }, concepts: [{ concept1: 'SEGURO SOCIAL DEMO' }] },
      { main: { common: '03', sign: '1', amount: 30 }, concepts: [{ concept1: 'RECIBO LUZ DEMO' }] },
      { main: { common: '12', sign: '1', amount: 12 }, concepts: [{ concept1: 'COMPRA TARJETA DEMO' }] },
      { main: { common: '12', sign: '2', amount: 5 }, concepts: [{ concept1: 'DEVOLUCION TARJETA DEMO' }] },
      { main: { common: '17', sign: '1', amount: 2 }, concepts: [{ concept1: 'COMISION DEMO' }] },
      { main: { common: '17', sign: '2', amount: 1 }, concepts: [{ concept1: 'INTERESES DEMO' }] },
      { main: { common: '04', sign: '1', amount: 50 }, concepts: [{ concept1: 'TRANSFERENCIA A TERCERO DEMO' }] },
      { main: { common: '04', sign: '2', amount: 60 }, concepts: [{ concept1: 'TRANSFERENCIA DE TERCERO DEMO' }] },
      { main: { common: '04', sign: '1', amount: 7 }, concepts: [{ concept1: 'BIZUM ENVIADO DEMO' }] },
      { main: { common: '04', sign: '2', amount: 8 }, concepts: [{ concept1: 'BIZUM RECIBIDO DEMO' }] },
      { main: { common: '99', sign: '1', amount: 3 }, concepts: [{ concept1: 'CARGO SIN CLASIFICAR DEMO' }] },
    ],
  })));

  const kindsOf = () => parseNorma43Statement(file).map((movement) => movement.kind);

  it('mapea cada concepto AEB a su clase estructural', () => {
    expect(kindsOf()).toEqual([
      'payroll', 'direct_debit', 'direct_debit', 'card', 'card_refund',
      'fee', 'fee_refund', 'transfer_out', 'transfer_in',
      'bizum_out', 'bizum_in', 'other',
    ]);
  });

  it('todos los kind pertenecen al vocabulario cerrado', () => {
    expect(kindsOf().every((kind) => BANK_MOVEMENT_KINDS.includes(kind))).toBe(true);
  });
});

describe('E4 · registro 24 de divisa origen', () => {
  const file = text(withEnd88(block({
    initial: 500,
    currency: '978',
    movements: [{
      main: { common: '12', sign: '1', amount: 23.1, opDate: '260125', valueDate: '260125' },
      concepts: [{ concept1: 'COMPRA EN DIVISA DEMO' }],
      currencies: [{ code: '01', currency: '840', amount: 25 }],
    }],
  })));

  it('no rompe el parseo y no convierte el importe de la cuenta', () => {
    const [movement] = parseNorma43Statement(file);
    expect(movement.amount).toBe(-23.1);
    expect(movement.currency).toBe('EUR');
  });

  it('la auditoría sigue cuadrando', () => {
    expect(auditNorma43Statement(file).ok).toBe(true);
  });
});

describe('E5 · fichero multicuenta', () => {
  const file = text(withEnd88([
    ...block({
      account: '0000000001', initial: 100,
      movements: [{
        main: { common: '12', sign: '1', amount: 20, opDate: '260201', valueDate: '260201' },
        concepts: [{ concept1: 'COMPRA CUENTA UNO DEMO' }],
      }],
    }),
    ...block({
      entity: '2100', office: '5678', account: '0000000002', initial: 500,
      movements: [
        {
          main: { common: '04', sign: '2', amount: 100, opDate: '260202', valueDate: '260202' },
          concepts: [{ concept1: 'TRANSFERENCIA CUENTA DOS DEMO' }],
        },
        {
          main: { common: '03', sign: '1', amount: 30, opDate: '260203', valueDate: '260203' },
          concepts: [{ concept1: 'RECIBO CUENTA DOS DEMO' }],
        },
      ],
    }),
  ]));

  it('cada movimiento lleva la cuenta de su bloque, en orden de fichero', () => {
    const movements = parseNorma43Statement(file);
    expect(movements.map((movement) => movement.account)).toEqual([
      '0182-1234-0000000001',
      '2100-5678-0000000002',
      '2100-5678-0000000002',
    ]);
  });

  it('audita por cuenta: cambiar de cuenta no es un descuadre', () => {
    const audit = auditNorma43Statement(file);
    expect(audit.ok).toBe(true);
    expect(audit.mismatches).toEqual([]);
  });
});

describe('E6 · descuadre en la auditoría', () => {
  const base = {
    initial: 1000,
    movements: [{
      main: { common: '12', sign: '1', amount: 10, opDate: '260210', valueDate: '260210' },
      concepts: [{ concept1: 'COMPRA DEMO' }],
    }],
  };

  it('detecta un saldo final de 33 que no cuadra', () => {
    const file = text(withEnd88(block({ ...base, footer: { balance: 991 } })));
    const audit = auditNorma43Statement(file);
    expect(audit.ok).toBe(false);
    expect(audit.mismatches.length).toBeGreaterThanOrEqual(1);
    expect(audit.mismatches.some(
      (mismatch) => typeof mismatch.expected === 'number' && typeof mismatch.found === 'number',
    )).toBe(true);
  });

  it('detecta un recuento de apuntes de 33 que no cuadra', () => {
    const file = text(withEnd88(block({ ...base, footer: { debitCount: 2 } })));
    expect(auditNorma43Statement(file).ok).toBe(false);
    expect(auditNorma43Statement(file).mismatches.length).toBeGreaterThanOrEqual(1);
  });
});

describe('E7 · decodificación UTF-8 y Latin-1', () => {
  const latin1Bytes = Uint8Array.from([
    0x45, 0x53, 0x50, 0x41, 0xd1, 0x41, // ESPAÑA (Ñ = 0xD1)
    0x20,
    0x4e, 0xd3, 0x4d, 0x49, 0x4e, 0x41, // NÓMINA (Ó = 0xD3)
  ]);
  const utf8Bytes = new TextEncoder().encode('ESPAÑA NÓMINA');

  it('decodifica Latin-1 sin perder Ñ ni Ó', () => {
    const decoded = decodeStatementBuffer(latin1Bytes.buffer);
    expect(decoded).toBe('ESPAÑA NÓMINA');
    expect(decoded).not.toContain('\uFFFD');
  });

  it('decodifica UTF-8 con el mismo resultado', () => {
    const decoded = decodeStatementBuffer(utf8Bytes.buffer);
    expect(decoded).toBe('ESPAÑA NÓMINA');
    expect(decoded).not.toContain('\uFFFD');
  });
});

describe('E8 · variaciones reales del formato', () => {
  const lines = block({
    movements: [
      {
        main: { common: '12', sign: '1', amount: 15, opDate: '260301', valueDate: '260301' },
        concepts: [{ concept1: 'COMPRA DEMO' }],
      },
      {
        main: { common: '15', sign: '2', amount: 40, opDate: '260302', valueDate: '260302' },
        concepts: [{ concept1: 'ABONO DEMO' }],
      },
    ],
  });
  // Algunos editores recortan los espacios finales de las líneas 23.
  const trimmed = lines.map((row) => (row.startsWith('23') ? row.trimEnd() : row));
  const file = `${trimmed.join('\r\n')}\r\n\r\n   \r\n`; // CRLF, vacías al final, sin 88

  it('parsea todas las líneas aunque vengan recortadas y sin 88', () => {
    expect(parseNorma43Statement(file)).toHaveLength(2);
  });

  it('audita en verde sin registro 88', () => {
    const audit = auditNorma43Statement(file);
    expect(audit.ok).toBe(true);
    expect(audit.mismatches).toEqual([]);
  });
});

describe('E9 · ficheros inválidos', () => {
  const expectParseError = (raw) => {
    expect(typeof Norma43ParseError).toBe('function');
    const error = captureError(() => parseNorma43Statement(raw));
    expect(error).toBeInstanceOf(Norma43ParseError);
    expect(error.code).toBeTruthy();
  };

  it('rechaza un texto vacío', () => {
    expectParseError('');
  });

  it('rechaza un CSV genérico', () => {
    expectParseError('fecha;importe\n2026-01-01;-10,00');
  });

  it('rechaza un 22 sin cabecera 11 previa', () => {
    expectParseError([
      movement22({ common: '12', sign: '1', amount: 10 }),
      concept23('01', 'COMPRA DEMO'),
    ].join('\r\n'));
  });

  it('rechaza un mes imposible (261301)', () => {
    expectParseError(text(block({
      movements: [{
        main: { common: '12', sign: '1', amount: 10, opDate: '261301', valueDate: '261301' },
        concepts: [{ concept1: 'COMPRA DEMO' }],
      }],
    })));
  });

  it('rechaza un 30 de febrero (260230)', () => {
    expectParseError(text(block({
      movements: [{
        main: { common: '12', sign: '1', amount: 10, opDate: '260230', valueDate: '260230' },
        concepts: [{ concept1: 'COMPRA DEMO' }],
      }],
    })));
  });

  it('rechaza una clave Debe/Haber distinta de 1 y 2', () => {
    expectParseError(text(block({
      movements: [{
        main: { common: '12', sign: '3', amount: 10 },
        concepts: [{ concept1: 'COMPRA DEMO' }],
      }],
    })));
  });
});

describe('E12 · pivote de siglo y divisas ISO 4217', () => {
  const file = text(withEnd88([
    ...block({
      account: '0000000001', initial: 0, currency: '978', from: '990101', to: '991231',
      movements: [{
        main: { common: '12', sign: '1', amount: 10, opDate: '991231', valueDate: '991231' },
        concepts: [{ concept1: 'COMPRA SIGLO XX DEMO' }],
      }],
    }),
    ...block({
      account: '0000000002', initial: 0, currency: '840',
      movements: [{
        main: { common: '12', sign: '1', amount: 20, opDate: '260315', valueDate: '260315' },
        concepts: [{ concept1: 'COMPRA DOLARES DEMO' }],
      }],
    }),
    ...block({
      account: '0000000003', initial: 0, currency: '826', from: '990101', to: '991231',
      movements: [{
        main: { common: '12', sign: '1', amount: 30, opDate: '991231', valueDate: '991231' },
        concepts: [{ concept1: 'COMPRA LIBRAS DEMO' }],
      }],
    }),
    ...block({
      account: '0000000004', initial: 0, currency: '756',
      movements: [{
        main: { common: '12', sign: '1', amount: 40, opDate: '260315', valueDate: '260315' },
        concepts: [{ concept1: 'COMPRA FRANCOS DEMO' }],
      }],
    }),
  ]));

  const movementsOf = () => parseNorma43Statement(file);

  it('99 se lee como 1999 y 26 como 2026', () => {
    expect(movementsOf().map((movement) => movement.date)).toEqual([
      '1999-12-31', '2026-03-15', '1999-12-31', '2026-03-15',
    ]);
  });

  it('traduce los códigos numéricos de divisa', () => {
    expect(movementsOf().map((movement) => movement.currency)).toEqual(['EUR', 'USD', 'GBP', 'CHF']);
  });
});

describe('E13 · limpieza de referencias', () => {
  const file = text(withEnd88(block({
    movements: [
      {
        main: {
          common: '04', sign: '1', amount: 15,
          ref1: '000000000000', ref2: '                ',
        },
        concepts: [{ concept1: 'TRANSFERENCIA SIN REFERENCIA DEMO' }],
      },
      {
        main: {
          common: '04', sign: '2', amount: 25,
          ref1: '000012345678', ref2: 'FACTURA-01      ',
        },
        concepts: [{ concept1: 'TRANSFERENCIA CON REFERENCIA DEMO' }],
      },
    ],
  })));

  it('una referencia solo de ceros y espacios es null', () => {
    const [sinReferencia] = parseNorma43Statement(file);
    expect(sinReferencia.reference).toBeNull();
  });

  it('conserva el texto útil sin espacios sobrantes', () => {
    const [, conReferencia] = parseNorma43Statement(file);
    expect(typeof conReferencia.reference).toBe('string');
    expect(conReferencia.reference).toContain('12345678');
    expect(conReferencia.reference).toContain('FACTURA-01');
    expect(conReferencia.reference).toBe(conReferencia.reference.trim());
    expect(conReferencia.reference).not.toMatch(/\s{2,}/);
  });
});
