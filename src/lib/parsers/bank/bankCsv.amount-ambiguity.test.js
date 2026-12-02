/**
 * Product — parseAmountWithDecimal rechaza ambigüedad coma/punto y parseGenericCsv reporta la fila.
 */
import { describe, it, expect } from 'vitest';
import { parseAmountWithDecimal } from './bankCsv.js';
import { parseGenericCsv } from './genericCsvParser.js';

describe('parseAmountWithDecimal — ambigüedad separador', () => {
  it("'14,8' con separador '.' es NaN, nunca 148", () => {
    const v = parseAmountWithDecimal('14,8', '.');
    expect(v).toBeNaN();
    expect(v).not.toBe(148);
  });

  it("'14.8' con separador ',' es NaN o 14.8, nunca 148", () => {
    const v = parseAmountWithDecimal('14.8', ',');
    expect(v === 14.8 || Number.isNaN(v)).toBe(true);
    expect(v).not.toBe(148);
  });

  it('casos válidos siguen parseando', () => {
    expect(parseAmountWithDecimal('14,8', ',')).toBe(14.8);
    expect(parseAmountWithDecimal('1.234,56', ',')).toBe(1234.56);
    expect(parseAmountWithDecimal('1,234.56', '.')).toBe(1234.56);
    expect(parseAmountWithDecimal('14.8', '.')).toBe(14.8);
    expect(parseAmountWithDecimal('-12,50', ',')).toBe(-12.5);
  });

  it('negativos entre paréntesis y signo final', () => {
    expect(parseAmountWithDecimal('(12,50)', ',')).toBe(-12.5);
    expect(parseAmountWithDecimal('12,50-', ',')).toBe(-12.5);
    expect(parseAmountWithDecimal('(12.50)', '.')).toBe(-12.5);
    expect(parseAmountWithDecimal('12.50-', '.')).toBe(-12.5);
    expect(parseAmountWithDecimal('(14,8)', '.')).toBeNaN();
  });
});

describe('parseGenericCsv — importe ambiguo con mapeo inglés', () => {
  const csv = [
    'Date,Amount,Description',
    '2024-03-01,"14,8",Shop',
    '2024-03-02,10.00,OK',
    'Saldo total;;',
  ].join('\n');

  const mapping = {
    delimiter: ',',
    date: 'Date',
    amount: 'Amount',
    concept: 'Description',
    decimalSeparator: '.',
  };

  it('emite invalid_amount y solo importa la fila con importe claro', () => {
    const { movements, errors } = parseGenericCsv(csv, mapping);
    expect(movements).toHaveLength(1);
    expect(movements[0].amount).toBe(10);
    expect(errors.some((e) => e.code === 'invalid_amount')).toBe(true);
  });
});
