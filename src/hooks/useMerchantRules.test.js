/**
 * P1-1b — hook useMerchantRules: CRUD de merchant_rules.
 *
 * Firma: useMerchantRules(userId)
 *   (o useMerchantRules(userId, { supabase }) si se inyecta; por defecto
 *   importa @/lib/customSupabaseClient).
 *
 * Devuelve:
 *   rules, loading,
 *   createRule({ entry_type, match_type, pattern, category, active? }),
 *   updateRule(id, patch),
 *   setRuleActive(id, active),
 *   deleteRule(id),
 *   reload()
 *
 * El patrón se normaliza en el cliente (minúsculas, sin acentos, espacios
 * colapsados) antes del INSERT/UPDATE; longitud 2–80. La tabla es
 * public.merchant_rules. Sin logs del patrón (privacidad).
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

const store = [];
const ops = { inserts: [], updates: [], deletes: [] };

function thenable(result) {
  const chain = {
    _eqs: [],
    eq(col, val) {
      chain._eqs.push({ col, val });
      chain._eq = { col, val };
      return chain;
    },
    then(resolve, reject) {
      return Promise.resolve(result(chain)).then(resolve, reject);
    },
  };
  return chain;
}

function eqsOf(rec) {
  return rec?.eqs || [];
}

const supabase = {
  from: vi.fn((table) => ({
    select() {
      return {
        eq() {
          return {
            order: async () => ({
              data: table === 'merchant_rules' ? store.map((r) => ({ ...r })) : [],
              error: null,
            }),
          };
        },
      };
    },
    insert: async (row) => {
      const payload = Array.isArray(row) ? row[0] : row;
      ops.inserts.push({ table, row: payload });
      const saved = {
        id: payload.id || '11111111-1111-4111-8111-111111111111',
        active: true,
        ...payload,
      };
      store.push(saved);
      return { data: saved, error: null };
    },
    update(patch) {
      const rec = { table, patch, eqs: [] };
      ops.updates.push(rec);
      return thenable((chain) => {
        rec.eqs = [...(chain._eqs || [])];
        const id = rec.eqs.find((e) => e.col === 'id')?.val;
        const idx = store.findIndex((r) => r.id === id);
        if (idx >= 0) store[idx] = { ...store[idx], ...patch };
        return { data: idx >= 0 ? store[idx] : null, error: null };
      });
    },
    delete() {
      return thenable((chain) => {
        const eqs = [...(chain._eqs || [])];
        const id = eqs.find((e) => e.col === 'id')?.val;
        ops.deletes.push({ table, id, eqs });
        const idx = store.findIndex((r) => r.id === id);
        if (idx >= 0) store.splice(idx, 1);
        return { error: null };
      });
    },
  })),
};

vi.mock('@/lib/customSupabaseClient', () => ({ supabase }));

const hookPath = './useMerchantRules.js';
let hookMod;
try {
  hookMod = await import(hookPath);
} catch (err) {
  hookMod = { __missing: err };
}

function mountHook(userId = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa') {
  if (hookMod.__missing) return null;
  const useMerchantRules = hookMod.useMerchantRules;
  let api;
  function Probe() {
    api = useMerchantRules(userId);
    return null;
  }
  renderToStaticMarkup(createElement(Probe));
  return api;
}

describe('P1-1b useMerchantRules — CRUD y normalización', () => {
  beforeEach(() => {
    store.length = 0;
    ops.inserts.length = 0;
    ops.updates.length = 0;
    ops.deletes.length = 0;
    toast.mockReset();
  });

  it('existe src/hooks/useMerchantRules.js y exporta useMerchantRules', () => {
    expect(hookMod.__missing, hookMod.__missing ? String(hookMod.__missing) : '').toBeUndefined();
    expect(typeof hookMod.useMerchantRules).toBe('function');
  });

  it('createRule normaliza el patrón y lo persiste en merchant_rules', async () => {
    expect(hookMod.__missing, 'falta useMerchantRules.js').toBeUndefined();
    const api = mountHook();
    const logs = [];
    const original = console.log;
    console.log = (...args) => { logs.push(args.map(String).join(' ')); };
    try {
      await api.createRule({
        entry_type: 'expense',
        match_type: 'contains',
        pattern: '  Café Alfa  ',
        category: 'leisure',
      });
    } finally {
      console.log = original;
    }
    expect(ops.inserts).toHaveLength(1);
    expect(ops.inserts[0].table).toBe('merchant_rules');
    expect(ops.inserts[0].row.pattern).toBe('cafe alfa');
    expect(ops.inserts[0].row.entry_type).toBe('expense');
    expect(ops.inserts[0].row.match_type).toBe('contains');
    expect(ops.inserts[0].row.category).toBe('leisure');
    expect(ops.inserts[0].row.user_id).toBe('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');
    expect(logs.join('\n'), 'no se registran patrones de reglas (privacidad)').not.toMatch(/cafe alfa/i);
  });

  it('updateRule guarda el cambio y setRuleActive/deleteRule tocan la fila', async () => {
    expect(hookMod.__missing, 'falta useMerchantRules.js').toBeUndefined();
    store.push({
      id: '11111111-1111-4111-8111-111111111111',
      user_id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      entry_type: 'expense',
      match_type: 'contains',
      pattern: 'comercio alfa',
      category: 'leisure',
      active: true,
    });
    const api = mountHook();
    const ruleId = '11111111-1111-4111-8111-111111111111';
    const userId = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
    await api.updateRule(ruleId, {
      pattern: 'Comercio Alfa Centro',
      category: 'travel',
    });
    expect(ops.updates[0].table).toBe('merchant_rules');
    expect(ops.updates[0].patch.pattern).toBe('comercio alfa centro');
    expect(ops.updates[0].patch.category).toBe('travel');
    expect(store[0].category).toBe('travel');
    expect(eqsOf(ops.updates[0])).toEqual(expect.arrayContaining([
      expect.objectContaining({ col: 'user_id', val: userId }),
      expect.objectContaining({ col: 'id', val: ruleId }),
    ]));

    await api.setRuleActive(ruleId, false);
    expect(store[0].active).toBe(false);
    expect(eqsOf(ops.updates[1])).toEqual(expect.arrayContaining([
      expect.objectContaining({ col: 'user_id', val: userId }),
      expect.objectContaining({ col: 'id', val: ruleId }),
    ]));

    await api.deleteRule(ruleId);
    expect(ops.deletes[0].table).toBe('merchant_rules');
    expect(eqsOf(ops.deletes[0])).toEqual(expect.arrayContaining([
      expect.objectContaining({ col: 'user_id', val: userId }),
      expect.objectContaining({ col: 'id', val: ruleId }),
    ]));
    expect(store).toHaveLength(0);
  });
});
