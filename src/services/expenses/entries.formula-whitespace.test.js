/**
 * Product — expensesToCsv prefija fórmulas sin quitar espacios iniciales (contrato P1-1a leading).
 */
import { describe, it, expect } from 'vitest';
import { expensesToCsv } from '../expenseService.js';

const labels = {
  date: 'Fecha', type: 'Tipo', category: 'Categoría', amount: 'Importe',
  currency: 'Moneda', notes: 'Notas', income: 'Ingreso', expense: 'Gasto',
  categoryNames: { other: 'Otros' }, monthNames: Array.from({ length: 12 }, (_, i) => String(i + 1)),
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

describe('expensesToCsv — anti-fórmula conserva espacios iniciales', () => {
  it('espacio delante de =CMD mantiene el espacio tras el prefijo', () => {
    const csv = expensesToCsv([row({ notes: ' =CMD' })], { year: 2026, labels });
    expect(dataLine(csv)).toContain("' =CMD");
    expect(dataLine(csv)).not.toContain("'=CMD");
  });

  it('conceptos normales y importe firmado sin alterar reglas P0-3', () => {
    const csv = expensesToCsv([row({ notes: 'Comercio Alfa' })], { year: 2026, labels });
    expect(csv).toContain('Comercio Alfa');
    expect(csv).not.toContain("'Comercio Alfa");
    expect(dataLine(csv)).toMatch(/'-10,00/);
  });

  it('comilla inicial delante de fórmula neutraliza sin quitar comillas ni espacios', () => {
    const csv = expensesToCsv([row({ notes: '"=CMD"' })], { year: 2026, labels });
    const line = dataLine(csv);
    expect(line).toBeTruthy();
    const notesField = line.split(';').at(-1);
    const unquoted = notesField.startsWith('"')
      ? notesField.slice(1, -1).replace(/""/g, '"')
      : notesField;
    expect(unquoted.startsWith("'")).toBe(true);
    expect(unquoted).toContain('=CMD');
  });

  it('espacios Unicode delante de = reciben prefijo conservando el carácter', () => {
    for (const notes of ['\u00a0=CMD', '\u2003=CMD']) {
      const csv = expensesToCsv([row({ notes })], { year: 2026, labels });
      const line = dataLine(csv);
      expect(line, `notes ${JSON.stringify(notes)}`).toBeTruthy();
      expect(line).toContain(`'${notes}`);
    }
  });
});
