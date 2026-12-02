/**
 * P1-1a — reintento tras 23505 en el flujo de useBankImport.
 *
 * Firma existente (useBankImport.js):
 *   handleBankImportConfirm(rows, { bank, rebuildPlan })
 *   retryPlanAfterUniqueViolation({ error, reloadKeys, rebuildPlan, insertRows })
 *
 * fetchExpenseImportKeys devuelve `{ data: [{ import_key }, …], error }`.
 * applyExpenseImportKeysResult mapea `r.import_key`; buildBankImportPlan /
 * rebuildPlan consultan `existingKeys.has(row.import_key)` (Set de strings).
 * El adapter reloadKeys del hook debe hacer lo mismo (no `new Set(data)`
 * sobre filas). Tras un 23505 por K1 en un lote K1+K2+K3: un reload, un
 * rebuild, un reinsert de K2 y K3, sin volver a insertar K1.
 *
 * Fixtures sintéticos (Comercio Alfa). Si el módulo no existe, el fallo
 * es claro y no rompe la colección del resto de la suite.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi, beforeEach } from 'vitest';

const { fetchKeysMock } = vi.hoisted(() => ({ fetchKeysMock: vi.fn() }));

vi.mock('@/services/expenses/paginatedFetch', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    fetchExpenseImportKeys: (...args) => fetchKeysMock(...args),
  };
});

const HOOK_SPEC = './useBankImport.js';
async function loadHook() {
  try {
    return await import(HOOK_SPEC);
  } catch (err) {
    return { __missing: err };
  }
}

const K1 = 'csv:cuenta-alfa|2026-03-15|-10.00|comercio alfa||0';
const K2 = 'csv:cuenta-alfa|2026-03-16|-11.00|comercio alfa||0';
const K3 = 'csv:cuenta-alfa|2026-03-17|-12.00|comercio alfa||0';

const row = (import_key) => ({
  user_id: 'user-1',
  type: 'expense',
  category: 'other',
  amount: 10,
  currency: 'EUR',
  entry_date: '2026-03-15',
  notes: 'Comercio Alfa',
  source: 'bank_import',
  import_key,
});

describe('P1-1a useBankImport — reintento 23505 por import_key', () => {
  beforeEach(() => {
    fetchKeysMock.mockReset();
  });

  it('tras 23505 en K1 relee claves (import_key), replanifica y reinserta K2 y K3 una vez, sin duplicar K1', async () => {
    const mod = await loadHook();
    expect(
      mod.__missing,
      `falta src/hooks/useBankImport.js: ${mod.__missing?.message || ''}`,
    ).toBeUndefined();
    expect(typeof mod.useBankImport).toBe('function');

    const insertCalls = [];
    const supabase = {
      from: vi.fn(() => ({
        insert: async (chunk) => {
          insertCalls.push(chunk);
          if ((chunk || []).some((r) => r.import_key === K1)) {
            return { error: { code: '23505', message: 'duplicate key value' } };
          }
          return { error: null };
        },
      })),
    };
    const toast = vi.fn();
    const t = (key) => key;
    const reloadEntries = vi.fn(async () => {});

    // Forma real de fetchExpenseImportKeys / fetchAllRows: filas, no strings.
    fetchKeysMock.mockResolvedValue({
      data: [{ import_key: K1 }],
      error: null,
    });

    const batch = [row(K1), row(K2), row(K3)];
    const rebuildPlan = (keys) => ({
      rows: batch.filter((r) => !keys.has(r.import_key)),
    });

    let api;
    function Probe() {
      api = mod.useBankImport({
        supabase,
        userId: 'user-1',
        toast,
        t,
        reloadEntries,
      });
      return null;
    }
    renderToStaticMarkup(createElement(Probe));

    const ok = await api.handleBankImportConfirm(batch, {
      bank: 'csv:cuenta-alfa',
      rebuildPlan,
    });

    expect(fetchKeysMock).toHaveBeenCalledTimes(1);
    expect(fetchKeysMock).toHaveBeenCalledWith(supabase, 'user-1');
    expect(insertCalls).toHaveLength(2);
    expect(insertCalls[0].map((r) => r.import_key)).toEqual([K1, K2, K3]);
    expect(insertCalls[1].map((r) => r.import_key)).toEqual([K2, K3]);
    expect(ok).toBe(true);
    expect(reloadEntries).toHaveBeenCalledTimes(1);
    const errorToasts = toast.mock.calls.filter((c) => c[0]?.variant === 'destructive');
    expect(errorToasts).toHaveLength(0);
  });
});
