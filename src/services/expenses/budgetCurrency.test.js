/**
 * P1-4 — computeBudgetStatus compara en la moneda del límite, no en la preferida.
 *
 * Firma (plan §4):
 *   computeBudgetStatus(entries, budgets, { year, month, budgetsCurrency, rates, preferredCurrency })
 *
 * `rates` = unidades de la moneda de comparación (budgetsCurrency, o la
 * preferida si budgetsCurrency es null) por 1 unidad de la moneda del
 * movimiento. Misma forma que convertExpenseAmount. La preferida no interviene
 * en spent/limit/pct: solo en la línea «≈» de la UI.
 *
 * Por fila: { category, limit, spent, pct, currency, notConvertible, excludedCount }.
 * Default (plan §3): budgetsCurrency null/undefined → se interpreta como la preferida.
 * Redondeo Decimal de extremo a extremo; a 2 decimales solo al final.
 */
import { describe, it, expect } from 'vitest';
import * as expenseService from '../expenseService.js';

const entry = (over = {}) => ({
  id: over.id || 'e1',
  type: 'expense',
  category: 'groceries',
  amount: 10,
  currency: 'EUR',
  entry_date: '2026-07-10',
  recurrence: 'none',
  ...over,
});

const YEAR = 2026;
const MONTH = 7;
const BUDGETS = { groceries: 100 };

describe('P1-4 computeBudgetStatus — moneda del límite', () => {
  it('caracterización mono-moneda: spent/limit/pct idénticos a hoy, con currency de la fila', () => {
    const rows = [entry({ id: 'eur', amount: 10, currency: 'EUR' })];
    const out = expenseService.computeBudgetStatus(rows, BUDGETS, {
      year: YEAR,
      month: MONTH,
      preferredCurrency: 'EUR',
      budgetsCurrency: 'EUR',
      rates: {},
    });
    const groceries = out.find((r) => r.category === 'groceries');
    expect(groceries, 'debe haber fila de groceries').toBeTruthy();
    expect(groceries.limit).toBe(100);
    expect(groceries.spent).toBe(10);
    expect(groceries.pct).toBe(10);
    expect(groceries.currency).toBe('EUR');
    expect(groceries.notConvertible).toBeFalsy();
    expect(groceries.excludedCount || 0).toBe(0);
  });

  it('límite USD con gastos EUR y tasa inyectada: spent y limit en USD, no en la preferida', () => {
    // 10 EUR × 1,1 USD/EUR = 11 USD. Preferida EUR no debe colarse en spent/limit/pct.
    const rows = [entry({ id: 'eur', amount: 10, currency: 'EUR' })];
    const out = expenseService.computeBudgetStatus(rows, BUDGETS, {
      year: YEAR,
      month: MONTH,
      preferredCurrency: 'EUR',
      budgetsCurrency: 'USD',
      rates: { EUR: 1.1 },
    });
    const groceries = out.find((r) => r.category === 'groceries');
    expect(groceries.currency).toBe('USD');
    expect(groceries.limit).toBe(100);
    expect(groceries.spent).toBe(11);
    expect(groceries.pct).toBe(11);
    expect(groceries.notConvertible).toBeFalsy();
  });

  it('sin tasa usable el movimiento se excluye, no se suma 1:1, y la fila queda marcada', () => {
    const rows = [
      entry({ id: 'eur-ok', amount: 10, currency: 'EUR' }),
      entry({ id: 'gbp', amount: 10, currency: 'GBP' }),
    ];
    const out = expenseService.computeBudgetStatus(rows, BUDGETS, {
      year: YEAR,
      month: MONTH,
      preferredCurrency: 'EUR',
      budgetsCurrency: 'EUR',
      rates: {},
    });
    const groceries = out.find((r) => r.category === 'groceries');
    expect(groceries.spent, 'no debe sumar 10 GBP en crudo ni con 1/0,92').toBe(10);
    expect(groceries.spent).not.toBe(20);
    expect(groceries.notConvertible).toBe(true);
    expect(groceries.excludedCount).toBe(1);
  });

  it('budgetsCurrency nulo se interpreta como la preferida', () => {
    const rows = [entry({ id: 'usd', amount: 10, currency: 'USD' })];
    const out = expenseService.computeBudgetStatus(rows, BUDGETS, {
      year: YEAR,
      month: MONTH,
      preferredCurrency: 'EUR',
      budgetsCurrency: null,
      rates: { USD: 0.9 },
    });
    const groceries = out.find((r) => r.category === 'groceries');
    expect(groceries.currency).toBe('EUR');
    expect(groceries.spent).toBe(9);
    expect(groceries.limit).toBe(100);
  });

  it('cambiar preferredCurrency no mueve limit ni pct (la comparación sigue en la moneda del presupuesto)', () => {
    const rows = [entry({ id: 'eur', amount: 10, currency: 'EUR' })];
    const opts = {
      year: YEAR,
      month: MONTH,
      budgetsCurrency: 'USD',
      rates: { EUR: 1.1 },
    };
    const inEur = expenseService.computeBudgetStatus(rows, BUDGETS, { ...opts, preferredCurrency: 'EUR' });
    const inGbp = expenseService.computeBudgetStatus(rows, BUDGETS, { ...opts, preferredCurrency: 'GBP' });
    const a = inEur.find((r) => r.category === 'groceries');
    const b = inGbp.find((r) => r.category === 'groceries');
    expect(a.limit).toBe(b.limit);
    expect(a.spent).toBe(b.spent);
    expect(a.pct).toBe(b.pct);
    expect(a.currency).toBe('USD');
    expect(b.currency).toBe('USD');
  });

  it('redondeo Decimal: 0,1+0,2 y tasa con muchos decimales; a 2 solo al final', () => {
    const tiny = [
      entry({ id: 'a', amount: 0.1, currency: 'EUR' }),
      entry({ id: 'b', amount: 0.2, currency: 'EUR' }),
    ];
    const sum = expenseService.computeBudgetStatus(tiny, BUDGETS, {
      year: YEAR, month: MONTH, preferredCurrency: 'EUR', budgetsCurrency: 'EUR', rates: {},
    }).find((r) => r.category === 'groceries');
    expect(sum.spent).toBe(0.3);

    // Dos movimientos de 10 a tasa 1/3: redondear por movimiento daría 6,66;
    // redondear el acumulado al final da 6,67.
    const third = [
      entry({ id: 'u1', amount: 10, currency: 'USD', entry_date: '2026-07-10' }),
      entry({ id: 'u2', amount: 10, currency: 'USD', entry_date: '2026-07-11' }),
    ];
    const out = expenseService.computeBudgetStatus(third, BUDGETS, {
      year: YEAR, month: MONTH, preferredCurrency: 'EUR', budgetsCurrency: 'EUR', rates: { USD: 1 / 3 },
    }).find((r) => r.category === 'groceries');
    expect(out.spent).toBe(6.67);
  });
});
