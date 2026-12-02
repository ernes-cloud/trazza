/**
 * P1-1c — persistir el marcado y deshacer el grupo.
 *
 * Firma en transferMatcher.js (puro + I/O supabase):
 *   applyTransferMarks(supabase, { userId, pairs })
 *     pairs: [{ savedId, incomingId?, markSavedOnly?, groupId? }]
 *     escribe el mismo transfer_group_id en las patas (si markSavedOnly,
 *     solo la guardada). Idempotente si ya está marcado con ese id.
 *   undoTransferGroup(supabase, { userId, groupId })
 *     SET transfer_group_id = null WHERE user_id = :userId
 *       AND transfer_group_id = :groupId
 *
 * useBankImport.handleBankImportConfirm(rows, { transferPairs })
 * persiste las marcas tras el insert.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

const matcherPath = '../services/expenses/transferMatcher.js';
let matcher;
try {
  matcher = await import(matcherPath);
} catch (err) {
  matcher = { __missing: err };
}

const hookPath = './useBankImport.js';
const hookMod = await import(hookPath);

const U_A = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
const GROUP = 'tg111111-1111-4111-8111-111111111111';
const SAVED_ID = 'sa111111-1111-4111-8111-111111111111';
const IN_ID = 'ee222222-2222-4222-8222-222222222222';

function makeSupabase({ updateError = null } = {}) {
  const updates = [];
  return {
    updates,
    from: vi.fn((table) => ({
      insert: async (rows) => ({ data: rows, error: null }),
      update(patch) {
        const chain = {
          eq(col, val) {
            updates.push({ table, patch, eq: { col, val } });
            return chain;
          },
          in(col, vals) {
            updates.push({ table, patch, in: { col, vals } });
            return chain;
          },
          is() { return chain; },
          then(resolve, reject) {
            return Promise.resolve({ data: null, error: updateError }).then(resolve, reject);
          },
        };
        return chain;
      },
    })),
  };
}

const MARK_ERR_MSG = 'permission denied for table expense_entries';

describe('P1-1c persistencia del traspaso (marcar y deshacer)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('exporta applyTransferMarks y undoTransferGroup', () => {
    expect(matcher.__missing, matcher.__missing ? String(matcher.__missing) : '').toBeUndefined();
    expect(typeof matcher.applyTransferMarks).toBe('function');
    expect(typeof matcher.undoTransferGroup).toBe('function');
  });

  it('applyTransferMarks escribe el mismo transfer_group_id en ambas patas', async () => {
    expect(matcher.__missing, 'falta transferMatcher.js').toBeUndefined();
    const sb = makeSupabase();
    await matcher.applyTransferMarks(sb, {
      userId: U_A,
      pairs: [{ savedId: SAVED_ID, incomingId: IN_ID, groupId: GROUP }],
    });
    const marks = sb.updates.filter((u) => u.table === 'expense_entries' && u.patch?.transfer_group_id === GROUP);
    expect(marks.length).toBeGreaterThanOrEqual(1);
    const touched = new Set();
    for (const u of marks) {
      if (u.eq?.col === 'id') touched.add(u.eq.val);
      if (u.in?.col === 'id') u.in.vals.forEach((id) => touched.add(id));
    }
    expect([...touched]).toEqual(expect.arrayContaining([SAVED_ID, IN_ID]));
  });

  it('undoTransferGroup anula el grupo filtrando por user_id (desmarcable y persistido)', async () => {
    expect(matcher.__missing, 'falta transferMatcher.js').toBeUndefined();
    const sb = makeSupabase();
    await matcher.undoTransferGroup(sb, { userId: U_A, groupId: GROUP });
    const undos = sb.updates.filter((u) => (
      u.table === 'expense_entries' && u.patch && Object.prototype.hasOwnProperty.call(u.patch, 'transfer_group_id')
    ));
    expect(undos.length).toBeGreaterThanOrEqual(1);
    expect(undos[0].patch.transfer_group_id).toBeNull();
    const eqs = undos.flatMap((u) => (u.eq ? [u.eq] : []));
    expect(eqs).toEqual(expect.arrayContaining([
      expect.objectContaining({ col: 'user_id', val: U_A }),
      expect.objectContaining({ col: 'transfer_group_id', val: GROUP }),
    ]));
  });

  it('handleBankImportConfirm persiste transferPairs tras el insert', async () => {
    expect(matcher.__missing, 'falta applyTransferMarks').toBeUndefined();
    expect(typeof hookMod.useBankImport).toBe('function');
    const sb = makeSupabase();
    const toast = vi.fn();
    const t = (k) => k;
    const { useBankImport } = hookMod;
    const { createElement } = await import('react');
    const { renderToStaticMarkup } = await import('react-dom/server');
    let api;
    function Probe() {
      api = useBankImport({
        supabase: sb,
        userId: U_A,
        toast,
        t,
        reloadEntries: async () => {},
      });
      return null;
    }
    renderToStaticMarkup(createElement(Probe));
    await api.handleBankImportConfirm(
      [{ user_id: U_A, type: 'expense', amount: 100, currency: 'EUR', entry_date: '2026-03-15', import_key: 'bbva|x' }],
      { bank: 'bbva', transferPairs: [{ savedId: SAVED_ID, incomingId: IN_ID, groupId: GROUP }] },
    );
    const marks = sb.updates.filter((u) => u.table === 'expense_entries' && u.patch?.transfer_group_id);
    expect(marks.length, 'confirm debe persistir transfer_group_id').toBeGreaterThanOrEqual(1);
  });

  it('applyTransferMarks propaga el error de Supabase', async () => {
    expect(matcher.__missing, 'falta applyTransferMarks').toBeUndefined();
    const sb = makeSupabase({ updateError: { code: '42501', message: MARK_ERR_MSG } });
    await expect(matcher.applyTransferMarks(sb, {
      userId: U_A,
      pairs: [{ savedId: SAVED_ID, incomingId: IN_ID, groupId: GROUP }],
    })).rejects.toMatchObject({ message: MARK_ERR_MSG });
  });

  it('si el marcado falla, el toast usa bank_import.transfer_mark_error y no error.message', async () => {
    expect(typeof hookMod.useBankImport).toBe('function');
    const sb = makeSupabase({ updateError: { code: '42501', message: MARK_ERR_MSG } });
    const toast = vi.fn();
    const t = (k) => k;
    const reloadEntries = vi.fn(async () => {});
    const { useBankImport } = hookMod;
    const { createElement } = await import('react');
    const { renderToStaticMarkup } = await import('react-dom/server');
    let api;
    function Probe() {
      api = useBankImport({
        supabase: sb,
        userId: U_A,
        toast,
        t,
        reloadEntries,
      });
      return null;
    }
    renderToStaticMarkup(createElement(Probe));
    const ok = await api.handleBankImportConfirm(
      [{ user_id: U_A, type: 'expense', amount: 100, currency: 'EUR', entry_date: '2026-03-15', import_key: 'bbva|x' }],
      { bank: 'bbva', transferPairs: [{ savedId: SAVED_ID, incomingId: IN_ID, groupId: GROUP }] },
    );
    expect(ok).toBe(true);
    expect(reloadEntries).toHaveBeenCalledWith(false);
    expect(toast).toHaveBeenCalled();
    const payloads = toast.mock.calls.map((c) => c[0]);
    expect(payloads.some((p) => p?.description === 'bank_import.transfer_mark_error')).toBe(true);
    expect(JSON.stringify(payloads), 'el toast no debe volcar error.message').not.toMatch(/permission denied/i);
    expect(payloads.some((p) => p?.title === 'bank_import.toast_done')).toBe(false);
  });
});
