/**
 * P1-1a — expensesToCsv neutraliza inyección de fórmulas CSV.
 * Se antepone `'` a celdas que empiezan por `=`, `+`, `-`, `@`, tab o CR.
 * Fixtures sintéticos en notes (Comercio Alfa).
 */
import { describe, it, expect } from 'vitest';
import { expensesToCsv } from '../expenseService.js';

const labels = {
  date: 'Fecha', type: 'Tipo', category: 'Categoría', amount: 'Importe',
  currency: 'Moneda', notes: 'Notas', income: 'Ingreso', expense: 'Gasto',
  categoryNames: { other: 'Otros' }, monthNames: Array.from({ length: 12 }, (_, i) => String(i + 1)),
  total: 'Total',
};

const row = (notes) => ({
  type: 'expense', category: 'other', amount: 10, currency: 'EUR',
  entry_date: '2026-03-15', notes, recurrence: 'none',
});

function dataLine(csv) {
  return csv.split('\n').find((l) => l.includes('2026-03-15'));
}

describe('P1-1a expensesToCsv — fórmulas CSV', () => {
  it('antepone comilla simple a celdas que empiezan por = + - @ tab o CR', () => {
    const cases = [
      { notes: '=CMD', needle: "'=CMD" },
      { notes: '+1+1', needle: "'+1+1" },
      { notes: '-1+1', needle: "'-1+1" },
      { notes: '@SUM(A1)', needle: "'@SUM(A1)" },
      { notes: '\tCMD', needle: "'\tCMD" },
      { notes: '\rCMD', needle: "'\rCMD" },
    ];
    for (const { notes, needle } of cases) {
      const csv = expensesToCsv([row(notes)], { year: 2026, labels });
      const line = dataLine(csv);
      expect(line, `debe haber fila de datos para ${JSON.stringify(notes)}`).toBeTruthy();
      expect(line, `debe neutralizar ${JSON.stringify(notes)}`).toContain(needle);
    }
  });

  it('el importe firmado que empieza por - también se neutraliza', () => {
    const csv = expensesToCsv([row('Comercio Alfa')], { year: 2026, labels });
    const line = dataLine(csv);
    expect(line).toMatch(/'-10,00/);
  });

  it('un concepto normal (Comercio Alfa) no se altera', () => {
    const csv = expensesToCsv([row('Comercio Alfa')], { year: 2026, labels });
    expect(csv).toContain('Comercio Alfa');
    expect(csv).not.toContain("'Comercio Alfa");
  });
});
