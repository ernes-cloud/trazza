/**
 * P1-1c — computeMoneyFlow excluye patas de traspaso (Sankey sin doble conteo).
 */
import { describe, it, expect } from 'vitest';
import { computeMoneyFlow } from './goals.js';

const GROUP = 'tg111111-1111-4111-8111-111111111111';

describe('computeMoneyFlow — patas de traspaso', () => {
  it('un traspaso a caballo de mes no infla gastos de marzo ni ingresos de abril', () => {
    const rows = [
      {
        id: 'leg-out',
        type: 'expense',
        category: 'other',
        amount: 1000,
        currency: 'EUR',
        entry_date: '2026-03-30',
        transfer_group_id: GROUP,
      },
      {
        id: 'leg-in',
        type: 'income',
        category: 'other',
        amount: 1000,
        currency: 'EUR',
        entry_date: '2026-04-01',
        transfer_group_id: GROUP,
      },
      {
        id: 'real-march',
        type: 'expense',
        category: 'groceries',
        amount: 50,
        currency: 'EUR',
        entry_date: '2026-03-12',
        transfer_group_id: null,
      },
    ];

    const march = computeMoneyFlow(rows, { year: 2026, month: 3 });
    expect(march.expenses).toBe(50);
    expect(march.income).toBe(0);
    expect(march.net).toBe(-50);
    expect(march.sources.at(-1)?.category).toBe('__deficit__');

    const april = computeMoneyFlow(rows, { year: 2026, month: 4 });
    expect(april.income).toBe(0);
    expect(april.expenses).toBe(0);
    expect(april.sinks.some((s) => s.category === '__saved__')).toBe(false);
  });
});
