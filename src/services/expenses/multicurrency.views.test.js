/**
 * Consistencia entre vistas de Gastos con el mismo conjunto mixto
 * (10 USD + 10 EUR + 20 EUR de ingreso, USD→EUR 0.9).
 *
 * Los cinco agregados de P0-3 (donut, Sankey, presupuestos, proyección, CSV)
 * ya se contrastan en multicurrency.test.js. Aquí se añade lo que esa
 * comprobación no cubría: lista (computeDayGroups), calendario/dashboard
 * (computeDailyTotals) y el recubrimiento en modo privacidad
 * (presentBreakdown no altera el total subyacente).
 */
import { describe, it, expect } from 'vitest';
import * as expenseService from '../expenseService.js';

const YEAR = 2026;
const MONTH = 6;
const FX = { preferredCurrency: 'EUR', rates: { USD: 0.9, GBP: 1.15 } };
const EXPECTED_EXPENSES = 19;
const EXPECTED_INCOME = 20;
const EXPECTED_NET = 1;

const entry = (over = {}) => ({
  id: over.id || 'e1',
  type: 'expense',
  category: 'groceries',
  amount: 10,
  currency: 'EUR',
  entry_date: '2026-06-10',
  recurrence: 'none',
  recurring_source_id: null,
  source_month: null,
  ...over,
});

const MIXED = [
  entry({ id: 'ex-usd', type: 'expense', category: 'groceries', amount: 10, currency: 'USD', entry_date: '2026-06-10' }),
  entry({ id: 'ex-eur', type: 'expense', category: 'housing', amount: 10, currency: 'EUR', entry_date: '2026-06-11' }),
  entry({ id: 'in-eur', type: 'income', category: 'salary', amount: 20, currency: 'EUR', entry_date: '2026-06-01' }),
];

const CSV_LABELS = {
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
  categoryNames: { groceries: 'Comida', housing: 'Vivienda', salary: 'Nómina' },
};

describe('P0-3 consistencia entre vistas (mismo conjunto, misma fórmula)', () => {
  const opts = { year: YEAR, month: MONTH, ...FX };
  const rangeOpts = { from: '2026-06-01', to: '2026-06-30', type: 'expense', ...FX };

  it('donut, Sankey, presupuestos, proyección, lista, diario/dashboard y CSV dan 19 de gastos y neto 1', () => {
    const summary = expenseService.computeMonthlySummary(MIXED, opts);
    const donut = expenseService.computeCategoryBreakdownRange(MIXED, rangeOpts);
    const flow = expenseService.computeMoneyFlow(MIXED, opts);
    const spent = expenseService.computeBudgetStatus(
      MIXED,
      { groceries: 100, housing: 100 },
      opts,
    ).reduce((s, r) => s + r.spent, 0);
    const proj = expenseService.projectAnnualSavings({
      entries: MIXED,
      templates: [],
      year: YEAR,
      today: '2026-06-30',
      initialBalance: 0,
      ...FX,
    });
    const groups = expenseService.computeDayGroups(MIXED, FX);
    const listNet = groups.reduce((s, g) => s + g.net, 0);
    const listExpenses = groups.reduce((s, g) => s + (g.net < 0 ? -g.net : 0), 0);
    const listIncome = groups.reduce((s, g) => s + (g.net > 0 ? g.net : 0), 0);
    const daily = expenseService.computeDailyTotals(MIXED, opts);
    const dailyExpenses = Object.values(daily).reduce((s, d) => s + d.expenses, 0);
    const dailyIncome = Object.values(daily).reduce((s, d) => s + d.income, 0);
    const dailyNet = Object.values(daily).reduce((s, d) => s + d.net, 0);

    const csv = expenseService.expensesToCsv(MIXED, { year: YEAR, labels: CSV_LABELS, ...FX });
    const header = csv.split('\n')[0].split(';');
    const iConv = header.findIndex((c) => /Importe convertido/i.test(c));
    const csvExpenses = csv.split('\n')
      .filter((l) => l.includes('Gasto'))
      .map((l) => Math.abs(Number(String(l.split(';')[iConv]).replace(',', '.'))))
      .reduce((a, b) => a + b, 0);

    const totals = [
      summary.expenses,
      donut.total,
      flow.expenses,
      spent,
      proj.realizedExpenses,
      listExpenses,
      dailyExpenses,
      csvExpenses,
    ];
    expect(totals, `gastos por vista: ${totals.join(', ')}`).toEqual(Array(8).fill(EXPECTED_EXPENSES));
    expect([summary.income, flow.income, proj.realizedIncome, listIncome, dailyIncome])
      .toEqual(Array(5).fill(EXPECTED_INCOME));
    expect([summary.net, flow.net, proj.realizedNet, listNet, dailyNet])
      .toEqual(Array(5).fill(EXPECTED_NET));
  });

  it('modo privacidad oculta importes pero conserva el total subyacente y los porcentajes', () => {
    const donut = expenseService.computeCategoryBreakdownRange(MIXED, rangeOpts);
    expect(donut.total).toBe(EXPECTED_EXPENSES);
    const hidden = expenseService.presentBreakdown(donut.rows, { privacyMode: true });
    expect(hidden.amountsHidden).toBe(true);
    expect(hidden.rows.every((r) => r.value === undefined && r.amount === undefined)).toBe(true);
    expect(hidden.rows.map((r) => r.pct).reduce((a, b) => a + b, 0)).toBeGreaterThan(99);
    const open = expenseService.presentBreakdown(donut.rows, { privacyMode: false });
    expect(open.amountsHidden).toBe(false);
    const openSum = open.rows.reduce((s, r) => s + r.value, 0);
    expect(openSum).toBe(EXPECTED_EXPENSES);
    expect(openSum).toBe(donut.total);
  });
});
