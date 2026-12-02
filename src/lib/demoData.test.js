/**
 * P1-4: toda meta demo tiene currency ISO 4217 ([A-Z]{3}) y las preferencias
 * demo traen expense_budgets_currency. Importa los exports oficiales de
 * demoData.js (identificadores ya existentes en producto).
 */
import { describe, it, expect } from 'vitest';
import {
  DEMO_SAVINGS_GOALS,
  DEMO_PREFERENCES,
  GILBERTO_SAVINGS_GOALS,
  GILBERTO_PREFERENCES,
} from './demoData.js';

const ISO = /^[A-Z]{3}$/;

function expectGoalsHaveCurrency(goals, label) {
  expect(Array.isArray(goals), `${label} debe ser un array`).toBe(true);
  expect(goals.length, `${label} no debe estar vacío`).toBeGreaterThan(0);
  for (const g of goals) {
    expect(g.currency, `${label} ${g.id || g.name} debe tener currency ISO`).toMatch(ISO);
  }
}

describe('P1-4 demoData — currency en metas y presupuestos', () => {
  it('DEMO_SAVINGS_GOALS y el otro set de metas demo tienen currency ISO', () => {
    expectGoalsHaveCurrency(DEMO_SAVINGS_GOALS, 'DEMO_SAVINGS_GOALS');
    expectGoalsHaveCurrency(GILBERTO_SAVINGS_GOALS, 'GILBERTO_SAVINGS_GOALS');
  });

  it('preferencias demo incluyen expense_budgets_currency ISO', () => {
    expect(DEMO_PREFERENCES.expense_budgets_currency).toMatch(ISO);
    expect(GILBERTO_PREFERENCES.expense_budgets_currency).toMatch(ISO);
  });
});
