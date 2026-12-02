/**
 * P1-4 — currency viaja en insert/update de savings_goals.
 *
 * Firma natural: useSavingsGoals(userId, { preferredCurrency }).
 * addGoal sin currency usa la preferida; si el payload trae currency, se conserva.
 * Degradación 42703/PGRST204: igual que saveBudgets / setGoalCompleted.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k) => k }),
}));

const toast = vi.fn();
vi.mock('@/components/ui/use-toast', () => ({
  useToast: () => ({ toast }),
}));

const inserts = [];
const updates = [];
let nextError = null;

function thenable(result) {
  const chain = {
    eq() { return chain; },
    then(resolve, reject) { return Promise.resolve(result).then(resolve, reject); },
  };
  return chain;
}

const supabase = {
  from: vi.fn((table) => ({
    select() {
      return {
        eq() {
          return { order: async () => ({ data: [], error: null }) };
        },
      };
    },
    insert: async (row) => {
      inserts.push({ table, row });
      const err = nextError;
      nextError = null;
      return { error: err };
    },
    update(patch) {
      updates.push({ table, patch });
      const err = nextError;
      nextError = null;
      return thenable({ error: err });
    },
    delete() { return thenable({ error: null }); },
  })),
};

vi.mock('@/lib/customSupabaseClient', () => ({ supabase }));

const { useSavingsGoals } = await import('./useSavingsGoals.js');

function mountHook(userId = 'user-1', opts = { preferredCurrency: 'EUR' }) {
  let api;
  function Probe() {
    api = useSavingsGoals(userId, opts);
    return null;
  }
  renderToStaticMarkup(createElement(Probe));
  return api;
}

describe('P1-4 useSavingsGoals — currency en insert/update', () => {
  beforeEach(() => {
    inserts.length = 0;
    updates.length = 0;
    nextError = null;
    toast.mockReset();
  });

  it('addGoal sin currency persiste la preferida; con currency la conserva', async () => {
    const api = mountHook();
    await api.addGoal({ name: 'Viaje', target_amount: 1000 });
    expect(inserts[0].row).toEqual(expect.objectContaining({
      name: 'Viaje',
      target_amount: 1000,
      currency: 'EUR',
      user_id: 'user-1',
    }));

    await api.addGoal({ name: 'Fondo', target_amount: 200, currency: 'USD' });
    expect(inserts[1].row).toEqual(expect.objectContaining({ currency: 'USD' }));
  });

  it('updateGoal envía currency en el patch cuando se edita', async () => {
    const api = mountHook();
    await api.updateGoal('goal-1', { name: 'Viaje', currency: 'USD' });
    expect(updates[0].patch).toEqual(expect.objectContaining({ name: 'Viaje', currency: 'USD' }));
  });

  it('42703/PGRST204: reintenta sin currency solo si coincide con la preferida', async () => {
    const api = mountHook('user-1', { preferredCurrency: 'EUR' });
    nextError = { code: 'PGRST204', message: 'column missing' };
    const ok = await api.addGoal({ name: 'Viaje', target_amount: 10, currency: 'EUR' });
    expect(ok).toBe(true);
    expect(inserts).toHaveLength(2);
    expect(inserts[0].row.currency).toBe('EUR');
    expect(inserts[1].row.currency).toBeUndefined();
  });

  it('42703/PGRST204: si currency no es la preferida, no reintenta y avisa', async () => {
    const api = mountHook('user-1', { preferredCurrency: 'EUR' });
    nextError = { code: '42703', message: 'column missing' };
    const ok = await api.addGoal({ name: 'Viaje', target_amount: 10, currency: 'USD' });
    expect(ok).toBe(false);
    expect(inserts).toHaveLength(1);
    expect(toast).toHaveBeenCalled();
  });
});
