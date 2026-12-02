/**
 * P1-1c — agregados: countableEntries excluye isTransferLeg.
 *
 * Firma (src/services/expenses/entries.js, reexportado por expenseService):
 *   isTransferLeg(entry) → true sii transfer_group_id no es null
 *   countableEntries(entries) → las que no son pata de traspaso
 *
 * Un único filtro antes de sumar, aplicado en:
 *   computeMonthlySummary, computeAnnualSummary (totales gasto/ingreso),
 *   computeCategoryBreakdown (donut), computeDayGroups (calendario: el net
 *   del día excluye las patas, pero `rows` las conserva con su importe),
 *   computeBudgetStatus (presupuestos), computeTotalSavedBalance (saldo).
 * «Deshacer» (transfer_group_id = null) las devuelve a los totales.
 *
 * Fixtures sintéticos, 100 EUR BBVA↔Revolut + un gasto real de 12,50.
 */
import { describe, it, expect } from 'vitest';
import {
  computeMonthlySummary,
  computeAnnualSummary,
  computeCategoryBreakdown,
  computeBudgetStatus,
  computeTotalSavedBalance,
} from './summaries.js';
import { computeDayGroups, detectForeignCurrencies } from './entries.js';
import { computeMoneyFlow, computeProjectSummary } from './goals.js';

const entriesPath = './entries.js';
const { isTransferLeg, countableEntries } = await import(entriesPath);

const GROUP = 'tg111111-1111-4111-8111-111111111111';

const expenseReal = {
  id: 'ee111111-1111-4111-8111-111111111111',
  type: 'expense',
  category: 'groceries',
  amount: 12.5,
  currency: 'EUR',
  entry_date: '2026-03-15',
  recurrence: 'none',
  transfer_group_id: null,
  source: 'bank_import',
};

const transferOut = {
  id: 'ee222222-2222-4222-8222-222222222222',
  type: 'expense',
  category: 'other',
  amount: 100,
  currency: 'EUR',
  entry_date: '2026-03-15',
  recurrence: 'none',
  transfer_group_id: GROUP,
  source: 'bank_import',
  notes: 'Revolut',
};

const transferIn = {
  id: 'ee333333-3333-4333-8333-333333333333',
  type: 'income',
  category: 'other',
  amount: 100,
  currency: 'EUR',
  entry_date: '2026-03-16',
  recurrence: 'none',
  transfer_group_id: GROUP,
  source: 'bank_import',
  notes: 'From BBVA',
};

const all = [expenseReal, transferOut, transferIn];
const monthOpts = { year: 2026, month: 3, preferredCurrency: 'EUR', rates: {} };

describe('P1-1c isTransferLeg / countableEntries y agregados', () => {
  it('exporta isTransferLeg y countableEntries', () => {
    expect(typeof isTransferLeg, 'falta export isTransferLeg en entries.js').toBe('function');
    expect(typeof countableEntries, 'falta export countableEntries en entries.js').toBe('function');
    expect(isTransferLeg(transferOut)).toBe(true);
    expect(isTransferLeg(expenseReal)).toBe(false);
    expect(countableEntries(all).map((e) => e.id)).toEqual([expenseReal.id]);
  });

  it('el par marcado no cuenta dos veces en gasto, ingreso, donut, presupuesto ni saldo', () => {
    const month = computeMonthlySummary(all, monthOpts);
    expect(month.expenses).toBe(12.5);
    expect(month.income).toBe(0);

    const year = computeAnnualSummary(all, { year: 2026, preferredCurrency: 'EUR', rates: {} });
    expect(year.expenses).toBe(12.5);
    expect(year.income).toBe(0);

    const donut = computeCategoryBreakdown(all, { ...monthOpts, type: 'expense' });
    const donutRows = donut.rows || donut;
    expect(donutRows.find((r) => r.category === 'groceries')?.value).toBe(12.5);
    expect(donutRows.find((r) => r.category === 'other')?.value ?? 0).toBe(0);

    const budgets = computeBudgetStatus(all, { groceries: 100, other: 100 }, monthOpts);
    const budgetRows = budgets.rows || budgets;
    expect(budgetRows.find((r) => r.category === 'groceries')?.spent).toBe(12.5);
    expect(budgetRows.find((r) => r.category === 'other')?.spent ?? 0).toBe(0);

    const saved = computeTotalSavedBalance(all, 0, '2026-03-31', { preferredCurrency: 'EUR', rates: {} });
    expect(saved.balance).toBe(-12.5);
  });

  it('el calendario conserva las filas con su importe, pero el net del día no las suma', () => {
    const groups = computeDayGroups(
      all,
      { preferredCurrency: 'EUR', rates: {} },
    );
    const day15 = (groups.groups || groups).find((g) => g.day === '2026-03-15');
    expect(day15.rows).toHaveLength(2);
    expect(day15.rows.some((r) => r.id === transferOut.id)).toBe(true);
    expect(day15.net).toBe(-12.5);
    const day16 = (groups.groups || groups).find((g) => g.day === '2026-03-16');
    expect(day16.rows).toHaveLength(1);
    expect(day16.net).toBe(0);
  });

  it('al deshacer (transfer_group_id = null) el par vuelve a contar', () => {
    const undone = all.map((e) => ({ ...e, transfer_group_id: null }));
    const month = computeMonthlySummary(undone, monthOpts);
    expect(month.expenses).toBe(112.5);
    expect(month.income).toBe(100);
    const saved = computeTotalSavedBalance(undone, 0, '2026-03-31', { preferredCurrency: 'EUR', rates: {} });
    expect(saved.balance).toBe(-12.5);
  });

  it('computeMoneyFlow (Sankey) excluye las patas, también a caballo de mes', () => {
    const fx = { preferredCurrency: 'EUR', rates: {} };
    const sameMonth = computeMoneyFlow(all, { year: 2026, month: 3, ...fx });
    expect(sameMonth.expenses).toBe(12.5);
    expect(sameMonth.income).toBe(0);

    const projectId = 'pr111111-1111-4111-8111-111111111111';
    const crossMonth = [
      { ...transferOut, entry_date: '2026-03-30' },
      { ...transferIn, entry_date: '2026-04-01' },
      expenseReal,
    ];
    const march = computeMoneyFlow(crossMonth, { year: 2026, month: 3, ...fx });
    expect(march.expenses).toBe(12.5);
    expect(march.income).toBe(0);
    expect(march.net).toBe(-12.5);
    const april = computeMoneyFlow(crossMonth, { year: 2026, month: 4, ...fx });
    expect(april.income).toBe(0);
    expect(april.expenses).toBe(0);
  });

  it('computeProjectSummary y detectForeignCurrencies excluyen las patas de traspaso', () => {
    const projectId = 'pr111111-1111-4111-8111-111111111111';
    const fx = { preferredCurrency: 'EUR', rates: {} };
    const withProject = [
      { ...expenseReal, project_id: projectId },
      { ...transferOut, project_id: projectId },
      { ...transferIn, project_id: projectId },
    ];
    const summary = computeProjectSummary(withProject, { projectId, ...fx });
    expect(summary.spent).toBe(12.5);
    expect(summary.count).toBe(1);

    const currencies = detectForeignCurrencies([
      { ...expenseReal, currency: 'EUR' },
      { ...transferOut, currency: 'USD' },
      { id: 'ee444444-4444-4444-8444-444444444444', type: 'expense', amount: 8, currency: 'GBP', entry_date: '2026-03-20', transfer_group_id: null },
    ], 'EUR');
    expect(currencies).toEqual(['GBP']);
    expect(currencies).not.toContain('USD');
  });
});
