/**
 * P1-4: expensesToCsv no cambia de columnas (no exporta presupuestos ni metas).
 * Caracterización: debe seguir verde con el contrato de P0-3.
 */
import { describe, it, expect } from 'vitest';
import * as expenseService from '../expenseService.js';

const labels = {
  date: 'Fecha',
  type: 'Tipo',
  category: 'Categoría',
  amount: 'Importe original',
  currency: 'Moneda original',
  converted: 'Importe convertido',
  notConvertible: 'no convertible',
  notes: 'Notas',
  income: 'Ingreso',
  expense: 'Gasto',
  total: 'Total',
  monthNames: ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'],
  categoryNames: { groceries: 'Comida' },
};

describe('P1-4 expensesToCsv — sin columnas nuevas de presupuestos/metas', () => {
  it('conserva las columnas de movimientos y no añade presupuesto ni meta', () => {
    const csv = expenseService.expensesToCsv([
      {
        id: 'e1', type: 'expense', category: 'groceries', amount: 10,
        currency: 'USD', entry_date: '2026-07-10', recurrence: 'none', notes: 'x',
      },
    ], { year: 2026, labels, preferredCurrency: 'EUR', rates: { USD: 0.9 } });
    const header = csv.split('\n')[0];
    const cols = header.split(';');
    expect(cols).toEqual([
      'Fecha', 'Tipo', 'Categoría', 'Importe original', 'Moneda original', 'Importe convertido', 'Notas',
    ]);
    expect(header).not.toMatch(/presupuesto|budget|meta|goal/i);
  });
});
