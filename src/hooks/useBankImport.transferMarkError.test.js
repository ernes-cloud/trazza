/**
 * P1-1c — fallo al marcar traspaso: toast i18n, reload, sin toast_done.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi } from 'vitest';

vi.mock('@/services/expenses/transferMatcher', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    applyTransferMarks: vi.fn(async () => {
      throw { code: '42501', message: 'permission denied for table expense_entries' };
    }),
  };
});

const { useBankImport } = await import('./useBankImport.js');

const U_A = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';

function makeSupabase() {
  return {
    from: vi.fn(() => ({
      insert: async () => ({ data: null, error: null }),
    })),
  };
}

describe('useBankImport — error al marcar traspaso', () => {
  it('toast con clave estable, reload y return true sin toast_done', async () => {
    const toast = vi.fn();
    const t = (k) => k;
    const reloadEntries = vi.fn(async () => {});
    let api;
    function Probe() {
      api = useBankImport({
        supabase: makeSupabase(),
        userId: U_A,
        toast,
        t,
        reloadEntries,
      });
      return null;
    }
    renderToStaticMarkup(createElement(Probe));

    const ok = await api.handleBankImportConfirm(
      [{ user_id: U_A, type: 'expense', amount: 10, currency: 'EUR', entry_date: '2026-03-15', import_key: 'bbva|x' }],
      {
        bank: 'bbva',
        transferPairs: [{ savedId: 'sa111111-1111-4111-8111-111111111111', incomingId: 'in111111-1111-4111-8111-111111111111' }],
      },
    );

    expect(ok).toBe(true);
    expect(reloadEntries).toHaveBeenCalledWith(false);
    expect(toast).toHaveBeenCalledTimes(1);
    expect(toast.mock.calls[0][0]).toMatchObject({
      title: 'expenses.toast_error',
      description: 'bank_import.transfer_mark_error',
      variant: 'destructive',
    });
    expect(JSON.stringify(toast.mock.calls[0][0])).not.toMatch(/permission denied/i);
    expect(toast.mock.calls.some((c) => c[0]?.title === 'bank_import.toast_done')).toBe(false);
  });
});
