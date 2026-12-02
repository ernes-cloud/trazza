/**
 * P1-4 wiring: el gasto de proyectos enlazados a una meta debe convertirse
 * a la moneda de esa meta (ratesByTarget[goalCurrency]). Si la página solo
 * pasa `rates` hacia la preferida, un movimiento en EUR no se expresa en
 * una meta USD y el sobre/progreso queda mal (0 o exclusión).
 *
 * Contrato: computeGoalSpendingByGoal(projects, entries, { preferredCurrency, rates, ratesByTarget, goals })
 * La aserción es de cableado (fuente de ExpensesPage), sin selectores CSS.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { computeGoalSpendingByGoal } from '@/services/expenseService';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PAGE = path.join(ROOT, 'src/pages/ExpensesPage.jsx');

describe('P1-4 ExpensesPage — cableado de gasto de metas a ratesByTarget', () => {
  it('pasa ratesByTarget a computeGoalSpendingByGoal', () => {
    const src = fs.readFileSync(PAGE, 'utf8');
    // Solo los argumentos de la llamada, no el array de dependencias de useMemo
    // (ahí puede seguir figurando ratesByTarget y el matcher quedaría en verde
    // aunque el cableado se hubiera quitado).
    const m = src.match(/computeGoalSpendingByGoal\(([\s\S]*?)\)\s*,/);
    expect(m, 'ExpensesPage debe llamar a computeGoalSpendingByGoal').toBeTruthy();
    expect(
      m[1],
      'el tercer argumento debe incluir ratesByTarget (src/pages/ExpensesPage.jsx, llamada a computeGoalSpendingByGoal)',
    ).toMatch(/ratesByTarget/);
  });

  it('con ratesByTarget un gasto en EUR se expresa en la meta USD; sin él no convierte', () => {
    const goal = { id: 'g1', currency: 'USD' };
    const project = { id: 'p1', goal_id: 'g1' };
    const entries = [{
      id: 'e1',
      type: 'expense',
      amount: 90,
      currency: 'EUR',
      project_id: 'p1',
      entry_date: '2026-07-01',
      category: 'travel',
    }];
    const rates = { USD: 0.9 };
    const ratesByTarget = { USD: { EUR: 1 / 0.9 } };
    const wired = computeGoalSpendingByGoal([project], entries, {
      preferredCurrency: 'EUR', rates, ratesByTarget, goals: [goal],
    });
    expect(wired.g1).toBeCloseTo(100, 5);
    expect(wired.notConvertible).toBeFalsy();

    const broken = computeGoalSpendingByGoal([project], entries, {
      preferredCurrency: 'EUR', rates, goals: [goal],
    });
    expect(broken.g1 === 0 || broken.g1 == null || broken.notConvertible).toBe(true);
  });
});
