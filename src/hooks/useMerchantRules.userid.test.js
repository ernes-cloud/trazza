/**
 * P1-1b — useMerchantRules: defensa en profundidad user_id en UPDATE/DELETE.
 * Mock registra cada .eq(); sin logs de patrón.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k) => k }),
}));

vi.mock('@/components/ui/use-toast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

const USER = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
const OTHER = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
const RULE_ID = '11111111-1111-4111-8111-111111111111';

const eqLog = [];
const updates = [];

function thenable(result) {
  const chain = {
    _eqs: [],
    eq(col, val) {
      chain._eqs.push({ col, val });
      eqLog.push({ col, val });
      return chain;
    },
    then(resolve, reject) {
      return Promise.resolve(result(chain)).then(resolve, reject);
    },
  };
  return chain;
}

const supabase = {
  from: vi.fn(() => ({
    select: () => ({
      eq: () => ({
        order: async () => ({ data: [], error: null }),
      }),
    }),
    update(patch) {
      updates.push(patch);
      return thenable(() => ({ data: null, error: null }));
    },
    delete() {
      return thenable(() => ({ data: null, error: null }));
    },
  })),
};

const { useMerchantRules } = await import('./useMerchantRules.js');

function mountHook() {
  let api;
  function Probe() {
    api = useMerchantRules(USER, { supabase });
    return null;
  }
  renderToStaticMarkup(createElement(Probe));
  return api;
}

describe('useMerchantRules — user_id en mutaciones', () => {
  beforeEach(() => {
    eqLog.length = 0;
    updates.length = 0;
    vi.clearAllMocks();
  });

  function mutationEqs(afterIndex = 0) {
    const slice = eqLog.slice(afterIndex);
    return slice.filter((e) => e.col === 'user_id' || e.col === 'id');
  }

  it('updateRule filtra user_id e id del patch y encadena eq user_id + id', async () => {
    const start = eqLog.length;
    const api = mountHook();
    await api.reload();
    await api.updateRule(RULE_ID, { user_id: OTHER, category: 'travel' });
    expect(updates[0]).toEqual({ category: 'travel' });
    expect(updates[0]).not.toHaveProperty('user_id');
    expect(mutationEqs(start)).toEqual([
      { col: 'user_id', val: USER },
      { col: 'id', val: RULE_ID },
    ]);
  });

  it('setRuleActive encadena eq user_id + id', async () => {
    const start = eqLog.length;
    const api = mountHook();
    await api.reload();
    await api.setRuleActive(RULE_ID, false);
    expect(mutationEqs(start)).toEqual([
      { col: 'user_id', val: USER },
      { col: 'id', val: RULE_ID },
    ]);
  });

  it('deleteRule encadena eq user_id + id', async () => {
    const start = eqLog.length;
    const api = mountHook();
    await api.reload();
    await api.deleteRule(RULE_ID);
    expect(mutationEqs(start)).toEqual([
      { col: 'user_id', val: USER },
      { col: 'id', val: RULE_ID },
    ]);
  });
});
