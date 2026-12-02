/**
 * P1-1a — CSV genérico (fixtures sintéticos; nada de extractos reales).
 *
 * Contrato (plan P1-1 §3 y §8). El módulo no existe aún: el fallo debe ser
 * de producto (falta el fichero o las exportaciones), no de entorno.
 * Se importa de forma dinámica para que el resto de la suite se recoja.
 *
 * Firmas:
 *   sniffCsv(text) → { delimiter: ';'|',', headers: string[] }
 *   suggestMapping(headers) → {
 *     date, amount, debit, credit, concept, currency: string|null,
 *     decimalSeparator: ','|'.',
 *   }
 *   parseGenericCsv(text, mapping) → { movements: BankMovement[], errors: { row, code }[] }
 *
 * mapping: {
 *   delimiter, decimalSeparator,
 *   date, amount?, debit?, credit?, concept, currency?,
 * }
 *
 * parseGenericCsv no infiere kind: siempre 'other'. Fechas a 'YYYY-MM-DD'
 * (parseDmyDate / parseIsoDateTime de bankCsv.js). Importe con
 * parseAmountWithDecimal(raw, mapping.decimalSeparator), nunca adivinando
 * el separador por el valor. source: 'generic'. Fila sin fecha válida →
 * errors y no se incluye en movements.
 */
import { describe, it, expect } from 'vitest';

const SPEC = './genericCsvParser.js';

async function loadParser() {
  try {
    return await import(SPEC);
  } catch (err) {
    return { __missing: err };
  }
}

const CSV_ES = [
  'Fecha;Importe;Concepto;Divisa',
  '15/03/2026;-12,50;Comercio Alfa;EUR',
  '16/03/2026;1.234,00;Persona Uno;EUR',
].join('\n');

const CSV_EN = [
  'Date,Amount,Description,Currency',
  '2026-03-15,-12.50,Comercio Alfa,USD',
].join('\n');

const CSV_CARGO_ABONO = [
  'Fecha;Cargo;Abono;Concepto',
  '15/03/2026;12,50;;Comercio Alfa',
  '16/03/2026;;100,00;Persona Uno',
].join('\n');

describe('P1-1a genericCsvParser — sniff, mapeo y parseo', () => {
  it('exporta sniffCsv, suggestMapping y parseGenericCsv', async () => {
    const mod = await loadParser();
    expect(
      mod.__missing,
      `falta src/lib/parsers/bank/genericCsvParser.js: ${mod.__missing?.message || ''}`,
    ).toBeUndefined();
    expect(typeof mod.sniffCsv).toBe('function');
    expect(typeof mod.suggestMapping).toBe('function');
    expect(typeof mod.parseGenericCsv).toBe('function');
  });

  it('sniffCsv distingue delimitador ; y , y lee cabeceras es/en', async () => {
    const { sniffCsv } = await loadParser();
    expect(sniffCsv(CSV_ES)).toMatchObject({ delimiter: ';', headers: ['Fecha', 'Importe', 'Concepto', 'Divisa'] });
    expect(sniffCsv(CSV_EN)).toMatchObject({ delimiter: ',', headers: ['Date', 'Amount', 'Description', 'Currency'] });
  });

  it('suggestMapping reconoce cabeceras en es y en', async () => {
    const { sniffCsv, suggestMapping } = await loadParser();
    const es = suggestMapping(sniffCsv(CSV_ES).headers);
    expect(es).toMatchObject({
      date: 'Fecha', amount: 'Importe', concept: 'Concepto', currency: 'Divisa',
      decimalSeparator: ',',
    });
    const en = suggestMapping(sniffCsv(CSV_EN).headers);
    expect(en).toMatchObject({
      date: 'Date', amount: 'Amount', concept: 'Description', currency: 'Currency',
      decimalSeparator: '.',
    });
  });

  it('parseGenericCsv con ; y decimal , devuelve importes y fechas ISO', async () => {
    const { sniffCsv, suggestMapping, parseGenericCsv } = await loadParser();
    const sniffed = sniffCsv(CSV_ES);
    const mapping = { ...suggestMapping(sniffed.headers), delimiter: sniffed.delimiter };
    const { movements, errors } = parseGenericCsv(CSV_ES, mapping);
    expect(errors).toEqual([]);
    expect(movements).toHaveLength(2);
    expect(movements[0]).toMatchObject({
      date: '2026-03-15', amount: -12.5, merchant: 'Comercio Alfa',
      currency: 'EUR', kind: 'other', source: 'generic',
    });
    expect(movements[1]).toMatchObject({
      date: '2026-03-16', amount: 1234, merchant: 'Persona Uno', currency: 'EUR', kind: 'other',
    });
  });

  it('parseGenericCsv con , y decimal . y fecha ISO', async () => {
    const { sniffCsv, suggestMapping, parseGenericCsv } = await loadParser();
    const sniffed = sniffCsv(CSV_EN);
    const mapping = { ...suggestMapping(sniffed.headers), delimiter: sniffed.delimiter };
    const { movements } = parseGenericCsv(CSV_EN, mapping);
    expect(movements[0]).toMatchObject({
      date: '2026-03-15', amount: -12.5, merchant: 'Comercio Alfa', currency: 'USD', kind: 'other',
    });
  });

  it('columnas Cargo/Abono separadas: cargo negativo, abono positivo', async () => {
    const { sniffCsv, suggestMapping, parseGenericCsv } = await loadParser();
    const sniffed = sniffCsv(CSV_CARGO_ABONO);
    const suggested = suggestMapping(sniffed.headers);
    expect(suggested.debit).toBe('Cargo');
    expect(suggested.credit).toBe('Abono');
    const { movements } = parseGenericCsv(CSV_CARGO_ABONO, { ...suggested, delimiter: sniffed.delimiter });
    expect(movements[0]).toMatchObject({ date: '2026-03-15', amount: -12.5, merchant: 'Comercio Alfa' });
    expect(movements[1]).toMatchObject({ date: '2026-03-16', amount: 100, merchant: 'Persona Uno' });
  });

  it('fecha inválida se descarta y se reporta en errors; no lanza', async () => {
    const { parseGenericCsv } = await loadParser();
    const text = 'Fecha;Importe;Concepto\n99/99/2026;10,00;Comercio Alfa\n15/03/2026;10,00;Persona Uno';
    const mapping = {
      delimiter: ';', decimalSeparator: ',', date: 'Fecha', amount: 'Importe', concept: 'Concepto',
    };
    const { movements, errors } = parseGenericCsv(text, mapping);
    expect(movements).toHaveLength(1);
    expect(movements[0].merchant).toBe('Persona Uno');
    expect(errors.length).toBeGreaterThanOrEqual(1);
    expect(errors[0]).toMatchObject({ row: expect.any(Number), code: expect.any(String) });
  });

  it('celda entrecomillada puede contener ; y salto de línea', async () => {
    const { parseGenericCsv } = await loadParser();
    const text = [
      'Fecha;Importe;Concepto',
      '"15/03/2026";"-1,00";"Comercio Alfa; sucursal\nPersona Uno"',
    ].join('\n');
    const mapping = {
      delimiter: ';', decimalSeparator: ',', date: 'Fecha', amount: 'Importe', concept: 'Concepto',
    };
    const { movements, errors } = parseGenericCsv(text, mapping);
    expect(errors).toEqual([]);
    expect(movements).toHaveLength(1);
    expect(movements[0].amount).toBe(-1);
    expect(movements[0].merchant).toMatch(/Comercio Alfa; sucursal/);
    expect(movements[0].merchant).toMatch(/Persona Uno/);
  });

  it('filas basura (sin columnas de datos) no se convierten en movimientos', async () => {
    const { parseGenericCsv } = await loadParser();
    const text = 'Fecha;Importe;Concepto\n\n15/03/2026;10,00;Comercio Alfa\nSaldo total;;';
    const mapping = {
      delimiter: ';', decimalSeparator: ',', date: 'Fecha', amount: 'Importe', concept: 'Concepto',
    };
    const { movements } = parseGenericCsv(text, mapping);
    expect(movements).toHaveLength(1);
    expect(movements[0].merchant).toBe('Comercio Alfa');
  });
});
