/**
 * P1-4 — metas en su propia moneda.
 *
 * Firmas (plan §4; lo no fijado se documenta aquí):
 *  - computeProjectSummary(entries, { projectId, goal, preferredCurrency, rates })
 *    El total se expresa en goal.currency (si falta, la preferida).
 *    `rates` = unidades de esa moneda de la meta por 1 de la del movimiento.
 *    Sin tasa: no se suma en crudo; pct: null; overGoal: false; notConvertible.
 *  - computeGoalSpendingByGoal(projects, entries, fxOpts)
 *    fxOpts.goals = metas (para leer currency). Gasto en la moneda de cada meta.
 *    Si hay metas en divisas distintas: fxOpts.ratesByTarget[goalCurrency][entryCurrency].
 *    El mapa por goal_id se conserva; exclusiones vía attachExclusions sobre el objeto.
 *  - computeAllocatedTotal(goals, spendingByGoal, { today, preferredCurrency, rates })
 *    Convierte cada meta → preferida (rates = unidades de preferida por 1 de la meta).
 *    Devuelve attachExclusions({ total }, excluded). Una meta sin tasa queda fuera.
 *  - computeGoalProgress({ goal, today, spent }) propaga currency.
 *  - computeTotalSavedBalance no cambia: sigue { balance, notConvertible?, ... }.
 *
 * Default: meta sin currency → se interpreta como la preferida (igual que presupuestos).
 */
import { describe, it, expect } from 'vitest';
import * as expenseService from '../expenseService.js';

const entry = (over = {}) => ({
  id: over.id || 'e1',
  type: 'expense',
  category: 'hotels',
  amount: 10,
  currency: 'EUR',
  entry_date: '2026-07-10',
  recurrence: 'none',
  project_id: over.project_id || 'proj-1',
  ...over,
});

const goal = (over = {}) => ({
  id: over.id || 'goal-usd',
  name: 'Viaje',
  target_amount: 100,
  allocated_amount: 80,
  currency: 'USD',
  target_date: '2027-06-01',
  ...over,
});

describe('P1-4 computeProjectSummary — total en moneda de la meta', () => {
  it('con tasa convierte movimiento → moneda de la meta (no a la preferida)', () => {
    const g = goal({ currency: 'USD', allocated_amount: 80 });
    const rows = [entry({ amount: 10, currency: 'EUR' })];
    const out = expenseService.computeProjectSummary(rows, {
      projectId: 'proj-1',
      goal: g,
      preferredCurrency: 'EUR',
      rates: { EUR: 1.1 },
    });
    expect(out.total).toBe(11);
    expect(out.spent).toBe(11);
    expect(out.allocated).toBe(80);
    expect(out.pct).toBeCloseTo((11 / 80) * 100, 8);
    expect(out.overGoal).toBe(false);
    expect(out.notConvertible).toBeFalsy();
  });

  it('sin tasa: no suma en crudo, pct es null, overGoal es false y marca notConvertible', () => {
    const g = goal({ currency: 'USD', allocated_amount: 80 });
    const rows = [entry({ amount: 10, currency: 'EUR' })];
    const out = expenseService.computeProjectSummary(rows, {
      projectId: 'proj-1',
      goal: g,
      preferredCurrency: 'EUR',
      rates: {},
    });
    expect(out.total, 'no debe tratar 10 EUR como 10 USD').toBe(0);
    expect(out.spent).toBe(0);
    expect(out.pct).toBeNull();
    expect(out.overGoal).toBe(false);
    expect(out.notConvertible).toBe(true);
    expect(out.excludedCount).toBe(1);
  });
});

describe('P1-4 computeGoalSpendingByGoal — gasto en moneda de la meta', () => {
  it('expresa el gasto de cada sobre en la moneda de su meta', () => {
    const projects = [{ id: 'proj-1', goal_id: 'goal-usd' }];
    const goals = [goal({ id: 'goal-usd', currency: 'USD' })];
    const rows = [entry({ amount: 10, currency: 'EUR', project_id: 'proj-1' })];
    const out = expenseService.computeGoalSpendingByGoal(projects, rows, {
      preferredCurrency: 'EUR',
      rates: { EUR: 1.1 },
      goals,
    });
    expect(out['goal-usd']).toBe(11);
    expect(out.notConvertible).toBeFalsy();
  });

  it('sin tasa no suma en crudo y marca exclusión', () => {
    const projects = [{ id: 'proj-1', goal_id: 'goal-usd' }];
    const goals = [goal({ id: 'goal-usd', currency: 'USD' })];
    const rows = [entry({ amount: 10, currency: 'EUR', project_id: 'proj-1' })];
    const out = expenseService.computeGoalSpendingByGoal(projects, rows, {
      preferredCurrency: 'EUR',
      rates: {},
      goals,
    });
    expect(out['goal-usd'] || 0).toBe(0);
    expect(out.notConvertible).toBe(true);
    expect(out.excludedCount).toBeGreaterThan(0);
  });
});

describe('P1-4 computeAllocatedTotal — meta → preferida, con exclusiones', () => {
  it('convierte metas mixtas a la preferida y excluye las que no tienen tasa', () => {
    const goals = [
      goal({ id: 'g-usd', currency: 'USD', allocated_amount: 100 }),
      goal({ id: 'g-eur', currency: 'EUR', allocated_amount: 50 }),
      goal({ id: 'g-gbp', currency: 'GBP', allocated_amount: 40 }),
    ];
    const out = expenseService.computeAllocatedTotal(goals, {}, {
      today: '2026-07-19',
      preferredCurrency: 'EUR',
      rates: { USD: 0.9 },
    });
    expect(out).toEqual(expect.objectContaining({ total: 140 }));
    expect(out.total, 'no debe sumar 40 GBP 1:1').not.toBe(180);
    expect(out.notConvertible).toBe(true);
    expect(out.excludedCount).toBe(1);
    expect(out.excluded).toEqual([
      expect.objectContaining({ id: 'g-gbp', currency: 'GBP' }),
    ]);
  });
});

describe('P1-4 computeGoalProgress y computeTotalSavedBalance', () => {
  it('computeGoalProgress propaga currency de la meta', () => {
    const p = expenseService.computeGoalProgress({
      goal: goal({ currency: 'USD', allocated_amount: 80, target_amount: 100 }),
      today: '2026-07-19',
      spent: 0,
    });
    expect(p.currency).toBe('USD');
    expect(p.allocated).toBe(80);
    expect(p.target).toBe(100);
  });

  it('meta sin currency se interpreta como la preferida (default del plan)', () => {
    const p = expenseService.computeGoalProgress({
      goal: goal({ currency: undefined, allocated_amount: 80, target_amount: 100 }),
      today: '2026-07-19',
      spent: 0,
      preferredCurrency: 'EUR',
    });
    // preferredCurrency viaja en el bag de computeGoalProgress (ampliación
    // natural de la firma: el plan pide propagar currency y el default del
    // plan es «sin moneda guardada → preferida»).
    expect(p.currency).toBe('EUR');
  });

  it('computeTotalSavedBalance sigue devolviendo { balance, ... } intacto', () => {
    const rows = [
      entry({ id: 'eur', amount: 10, currency: 'EUR', project_id: null }),
      entry({ id: 'usd', amount: 10, currency: 'USD', project_id: null }),
    ];
    const out = expenseService.computeTotalSavedBalance(rows, 0, null, {
      preferredCurrency: 'EUR',
      rates: {},
    });
    expect(out).toEqual(expect.objectContaining({ balance: -10, notConvertible: true }));
    expect(out.excludedCount).toBe(1);
    expect(out.total, 'no debe cambiar la forma a { total }').toBeUndefined();
  });
});
