/**
 * P0-3 computeTotalSavedBalance debe exponer la misma marca de exclusión
 * que el resto de agregados (computeMonthlySummary, computeCategoryBreakdownRange,
 * computeMoneyFlow, computeBudgetStatus, computeDayGroups): si hay entradas
 * no convertibles (sin tasa válida) el resultado lleva `notConvertible: true`
 * y `excluded` / `excludedCount`, vía el contrato de `attachExclusions`.
 *
 * El saldo ya no debe sumar el importe nativo ni aplicar el fallback 0,92 / 1
 * de currencyService. No cubre presupuestos/metas sin moneda ni el default a
 * EUR (P1).
 */
import { describe, it, expect } from 'vitest';
import * as expenseService from '../expenseService.js';

const PREFERRED = 'EUR';
const TODAY = '2026-06-15';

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

/** 10 EUR + 10 USD (gasto). Con tasa 0,9 el saldo es −19; sin tasa, −10. */
const ROWS = [
  entry({ id: 'ok', amount: 10, currency: 'EUR', entry_date: '2026-06-11' }),
  entry({ id: 'fx', amount: 10, currency: 'USD', entry_date: '2026-06-10' }),
];

const RAW_BALANCE = -20; // 10 EUR + 10 USD en crudo
const EXCLUDED_BALANCE = -10; // solo el EUR
const CONVERTED_BALANCE = -19; // 10 + 9
const FALLBACK_092_BALANCE = -19.2; // 10 + 10×0,92

function balanceOf(result) {
  if (typeof result === 'number') return result;
  if (result && Number.isFinite(result.balance)) return result.balance;
  return Number.NaN;
}

function excludedList(result) {
  if (Array.isArray(result?.excluded)) return result.excluded;
  if (Array.isArray(result?.notConvertibleRows)) return result.notConvertibleRows;
  if (Array.isArray(result?.unconverted)) return result.unconverted;
  return [];
}

function excludedCount(result) {
  if (Number.isFinite(result?.excludedCount)) return result.excludedCount;
  return excludedList(result).length;
}

function marksNotConvertible(result) {
  return result?.notConvertible === true
    || excludedCount(result) > 0
    || excludedList(result).length > 0;
}

function saved(rows, fxOpts, today = TODAY, initial = 0) {
  return expenseService.computeTotalSavedBalance(rows, initial, today, fxOpts);
}

describe('P0-3 computeTotalSavedBalance — marca de exclusión como el resto de agregados', () => {
  it('sin tasa válida excluye el USD, no lo suma en crudo ni con 0,92/1, y propaga notConvertible/excluded', () => {
    const result = saved(ROWS, { preferredCurrency: PREFERRED, rates: {} });
    const balance = balanceOf(result);

    expect.soft(
      balance,
      'sin tasa el saldo debe ser −10 (solo el gasto EUR), no −20 en crudo',
    ).toBe(EXCLUDED_BALANCE);
    expect.soft(balance, 'no debe sumar 10 USD + 10 EUR en crudo').not.toBe(RAW_BALANCE);
    expect.soft(balance, 'no debe aplicar el fallback 0,92 (10 + 9,20 = −19,2)').not.toBe(FALLBACK_092_BALANCE);
    expect.soft(balance, 'no debe tratar el USD como tasa 1 (saldo −20)').not.toBe(-20);

    expect.soft(
      marksNotConvertible(result),
      'como computeMonthlySummary / computeMoneyFlow / computeBudgetStatus / computeCategoryBreakdownRange, debe marcar notConvertible o exponer excluded/excludedCount',
    ).toBe(true);
    expect.soft(
      excludedCount(result),
      'el recuento de excluidas tiene que ser visible y mayor que 0',
    ).toBeGreaterThan(0);

    const list = excludedList(result);
    if (list.length) {
      const ids = list.map((e) => e.id || e.entryId).filter(Boolean);
      if (ids.length) expect.soft(ids).toContain('fx');
      else expect.soft(list.some((e) => String(e.currency || '').toUpperCase() === 'USD')).toBe(true);
    }
  });

  it('rate 0, negativo o NaN se tratan como no disponible: misma marca y sin suma en crudo', () => {
    for (const rate of [0, -1, Number.NaN]) {
      const result = saved(ROWS, { preferredCurrency: PREFERRED, rates: { USD: rate } });
      const balance = balanceOf(result);
      expect.soft(
        balance,
        `rate=${rate}: el USD no es usable; saldo −10, no crudo ni fallback`,
      ).toBe(EXCLUDED_BALANCE);
      expect.soft(
        marksNotConvertible(result),
        `rate=${rate}: debe marcar notConvertible / excluded`,
      ).toBe(true);
      expect.soft(excludedCount(result), `rate=${rate}: excludedCount visible`).toBeGreaterThan(0);
    }
  });

  it('con tasa conocida convierte (10+9=−19) y no marca exclusión', () => {
    const result = saved(ROWS, { preferredCurrency: PREFERRED, rates: { USD: 0.9 } });
    const balance = balanceOf(result);
    expect(balance, 'con USD→EUR 0,9 el saldo es −19, no −20').toBe(CONVERTED_BALANCE);
    expect(marksNotConvertible(result), 'todas las filas son convertibles: no hay marca de exclusión').toBe(false);
    expect(excludedCount(result)).toBe(0);
  });
});
