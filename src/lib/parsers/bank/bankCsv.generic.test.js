/**
 * P1-1a — primitivas nuevas en bankCsv.js (el módulo ya existe).
 *
 * Firmas:
 *   splitCsvRecords(text, delimiter) → string[][]
 *     Registros quote-aware, incluida celda con salto de línea.
 *   parseAmountWithDecimal(raw, decimalSeparator) → number
 *     El separador lo fija el mapeo, nunca se adivina por el valor
 *     (14,8 con sep '.' no debe volverse 148).
 *
 * parseBankAmount permanece intacto (sigue decidiendo por presencia de coma).
 */
import { describe, it, expect } from 'vitest';
import * as bankCsv from './bankCsv.js';
/* eslint-disable import/namespace -- P1-1a añade splitCsvRecords y parseAmountWithDecimal */

describe('P1-1a bankCsv — splitCsvRecords y parseAmountWithDecimal', () => {
  it('exporta splitCsvRecords y parseAmountWithDecimal', () => {
    expect(typeof bankCsv['splitCsvRecords'], 'bankCsv.js debe exportar splitCsvRecords').toBe('function');
    expect(typeof bankCsv['parseAmountWithDecimal'], 'bankCsv.js debe exportar parseAmountWithDecimal').toBe('function');
  });

  it('splitCsvRecords respeta comillas con ; y salto de línea', () => {
    const rows = bankCsv['splitCsvRecords'](
      'Fecha;Concepto\n"15/03/2026";"Comercio Alfa; sucursal\nPersona Uno"',
      ';',
    );
    expect(rows).toHaveLength(2);
    expect(rows[1][0]).toBe('15/03/2026');
    expect(rows[1][1]).toMatch(/Comercio Alfa; sucursal/);
    expect(rows[1][1]).toMatch(/Persona Uno/);
  });

  it('parseAmountWithDecimal usa el separador del mapeo, no adivina', () => {
    expect(bankCsv['parseAmountWithDecimal']('14,8', ',')).toBeCloseTo(14.8, 5);
    expect(bankCsv['parseAmountWithDecimal']('1.234,56', ',')).toBeCloseTo(1234.56, 5);
    expect(bankCsv['parseAmountWithDecimal']('1,234.56', '.')).toBeCloseTo(1234.56, 5);
    expect(bankCsv['parseAmountWithDecimal']('14.8', '.')).toBeCloseTo(14.8, 5);
    // Con sep ',', un "14.8" estilo inglés no se interpreta como 148.
    const ambiguous = bankCsv['parseAmountWithDecimal']('14.8', ',');
    expect(Number.isNaN(ambiguous) || ambiguous === 14.8).toBe(true);
    expect(ambiguous).not.toBe(148);
    expect(bankCsv['parseAmountWithDecimal']('-12,50', ',')).toBeCloseTo(-12.5, 5);
  });

  it('parseBankAmount sigue intacto (coma ⇒ decimal europeo)', () => {
    expect(bankCsv.parseBankAmount('1.234,56')).toBeCloseTo(1234.56, 5);
    expect(bankCsv.parseBankAmount('-12,50')).toBeCloseTo(-12.5, 5);
  });
});
