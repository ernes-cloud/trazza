/**
 * P1-1a — prefijo anti-fórmula tras espacios iniciales (Reviewer, hallazgo MEDIA).
 *
 * expensesToCsv debe anteponer `'` a notas y categoría cuando, recortando
 * espacios / tabs iniciales, la celda empezaría por `=`, `+`, `-`, `@`,
 * tab o CR. Los programas de hoja de cálculo recortan espacios antes de
 * evaluar, así que ` =CMD()` se interpreta igual que `=CMD()`.
 *
 * La columna numérica convertida (solo un decimal generado por la app)
 * se deja SIN prefijo: decisión aceptada (P0-3 / 01eb234c).
 *
 * Fixtures sintéticos. No toca entries.formula.test.js (ancla `^` exacta).
 */
import { describe, it, expect } from 'vitest';
import { expensesToCsv } from '../expenseService.js';

const labels = {
  date: 'Fecha', type: 'Tipo', category: 'Categoría', amount: 'Importe',
  currency: 'Moneda', notes: 'Notas', income: 'Ingreso', expense: 'Gasto',
  converted: 'Importe EUR', notConvertible: 'sin conversión',
  categoryNames: { other: 'Otros' },
  monthNames: Array.from({ length: 12 }, (_, i) => String(i + 1)),
  total: 'Total',
};

const row = (over = {}) => ({
  type: 'expense', category: 'other', amount: 10, currency: 'EUR',
  entry_date: '2026-03-15', notes: 'Comercio Alfa', recurrence: 'none',
  ...over,
});

function dataLine(csv) {
  return csv.split('\n').find((l) => l.includes('2026-03-15'));
}

describe('P1-1a expensesToCsv — fórmulas tras espacios iniciales', () => {
  it("antepone ' a notas y categoría con espacios o tab delante de = + - @", () => {
    const cases = [
      { over: { notes: ' =CMD()' }, needle: "' =CMD()" },
      { over: { notes: '  +1' }, needle: "'  +1" },
      { over: { notes: ' @SUM(A1)' }, needle: "' @SUM(A1)" },
      { over: { notes: '\t=1' }, needle: "'\t=1" },
      { over: { category: ' =SUM(A1)' }, needle: "' =SUM(A1)" },
    ];
    for (const { over, needle } of cases) {
      const csv = expensesToCsv([row(over)], { year: 2026, labels });
      const line = dataLine(csv);
      expect(line, `debe haber fila de datos para ${JSON.stringify(over)}`).toBeTruthy();
      expect(line, `debe prefijar ${JSON.stringify(over)}`).toContain(needle);
    }
  });

  it('la columna numérica convertida sigue sin prefijo anti-fórmula', () => {
    const csv = expensesToCsv([row({ notes: 'Comercio Alfa' })], {
      year: 2026, labels, preferredCurrency: 'EUR', rates: {},
    });
    const line = dataLine(csv);
    expect(line).toBeTruthy();
    // Tras Divisa, el importe convertido es un decimal de la app, sin prefijo '.
    expect(line).not.toMatch(/EUR;'-10,00;/);
    expect(line).toMatch(/EUR;-10,00;/);
  });
});
