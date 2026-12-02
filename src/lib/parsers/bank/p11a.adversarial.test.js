/**
 * P1-1a — casos adversariales del parser (fixtures sintéticos).
 *
 * Contrato adicional tras revisar la impl de Develop:
 *  - parseDmyDate / parseIsoDateTime rechazan fechas de calendario inválidas
 *    (31/02/2026, 29/02/2026 no bisiesto). No basta con day<=31 y month<=12.
 *  - parseAmountWithDecimal('14,8', '.') es NaN, no 148: una coma con un
 *    solo dígito no es agrupación de miles válida cuando el decimal es '.'.
 *  - '1.234,56' con decimal ',' y '1,234.56' con decimal '.' siguen siendo
 *    1234.56 (miles bien formados).
 */
import { describe, it, expect } from 'vitest';
import * as bankCsv from './bankCsv.js';
/* eslint-disable import/namespace -- parseAmountWithDecimal es export P1-1a */
const PARSER_SPEC = './genericCsvParser.js';
async function loadParser() {
  try { return await import(PARSER_SPEC); }
  catch (err) { return { __missing: err }; }
}

const parseAmountWithDecimal = bankCsv['parseAmountWithDecimal'];
const { parseDmyDate, parseIsoDateTime } = bankCsv;

describe('P1-1a adversarial — fechas de calendario', () => {
  it('parseDmyDate rechaza 31/02/2026 y 29/02/2026 (2026 no es bisiesto)', () => {
    expect(parseDmyDate('31/02/2026')).toBeNull();
    expect(parseDmyDate('29/02/2026')).toBeNull();
    expect(parseDmyDate('29/02/2028')).toBe('2028-02-29');
    expect(parseDmyDate('15/01/2026')).toBe('2026-01-15');
  });

  it('parseIsoDateTime rechaza 2026-02-31', () => {
    expect(parseIsoDateTime('2026-02-31')).toBeNull();
    expect(parseIsoDateTime('2026-02-29')).toBeNull();
    expect(parseIsoDateTime('2026-01-15')).toBe('2026-01-15');
  });

  it('parseGenericCsv no convierte 31/02/2026 en movimiento; lo reporta en errors', async () => {
    const mod = await loadParser();
    expect(mod.__missing, `falta genericCsvParser.js: ${mod.__missing?.message || ''}`).toBeUndefined();
    const { parseGenericCsv } = mod;
    expect(typeof parseGenericCsv).toBe('function');
    const { movements, errors } = parseGenericCsv(
      'Fecha;Importe;Concepto\n31/02/2026;-10,00;Comercio Alfa',
      {
        delimiter: ';',
        date: 'Fecha',
        amount: 'Importe',
        concept: 'Concepto',
        decimalSeparator: ',',
      },
    );
    expect(movements).toHaveLength(0);
    expect(errors.some((e) => e.code === 'invalid_date')).toBe(true);
  });
});

describe('P1-1a adversarial — parseAmountWithDecimal', () => {
  it('exporta parseAmountWithDecimal', () => {
    expect(typeof parseAmountWithDecimal).toBe('function');
  });

  it("'14,8' con decimal '.' no es 148; es NaN (coma no es miles de un dígito)", () => {
    expect(parseAmountWithDecimal('14,8', '.')).toBeNaN();
  });

  it('miles bien formados y 14,8 con decimal coma', () => {
    expect(parseAmountWithDecimal('1.234,56', ',')).toBe(1234.56);
    expect(parseAmountWithDecimal('1,234.56', '.')).toBe(1234.56);
    expect(parseAmountWithDecimal('14,8', ',')).toBe(14.8);
  });
});
