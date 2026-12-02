/**
 * P1-1c — propuestas de traspaso en el preview (BBVA↔Revolut) e idempotencia.
 *
 * buildPreviewRows(classified, { bank, savedEntries, userId, existingKeys })
 * anota la fila entrante con proposedTransfer (savedId, markSavedOnly).
 * buildBankImportPlan con existingKeys del reimport: 0 altas, N duplicados;
 * findTransferPairs no vuelve a cruzar guardada↔guardada.
 *
 * Este test cubre el plan/preview, no el flag BANK_IMPORT_ENABLED. Fixtures sintéticos.
 */
import { describe, it, expect } from 'vitest';
import { buildBankImportPlan, buildPreviewRows, buildImportKey } from './bankImportMapper.js';

const matcherPath = './transferMatcher.js';
let matcher;
try {
  matcher = await import(matcherPath);
} catch (err) {
  matcher = { __missing: err };
}

const U_A = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
const SAVED_ID = 'sa111111-1111-4111-8111-111111111111';

const bbvaMovement = {
  date: '2026-03-15',
  bookedDate: '2026-03-15',
  concept: 'Traspaso a Revolut',
  detail: '',
  merchant: 'Revolut',
  reference: null,
  kind: 'transfer_out',
  amount: -100,
  fee: 0,
  currency: 'EUR',
  balance: null,
  account: 'Cuenta Corriente',
  source: 'bbva',
  raw: '',
};

const classified = [{
  movement: bbvaMovement,
  intent: 'expense',
  reason: 'kind_transfer_out',
  needsReview: true,
}];

const saved = {
  id: SAVED_ID,
  user_id: U_A,
  type: 'income',
  category: 'other',
  amount: 100,
  currency: 'EUR',
  entry_date: '2026-03-16',
  import_key: 'revolut|2026-03-16|100.00|from bbva||0',
  source: 'bank_import',
  transfer_group_id: null,
};

describe('P1-1c preview de traspaso e idempotencia al reimportar', () => {
  it('el preview BBVA anota proposedTransfer contra la pata Revolut guardada', () => {
    const preview = buildPreviewRows(classified, {
      userId: U_A,
      bank: 'bbva',
      savedEntries: [saved],
    });
    expect(preview).toHaveLength(1);
    expect(preview[0].proposedTransfer).toMatchObject({
      savedId: SAVED_ID,
    });
    expect(preview[0].transferReview, 'el par único no va a transferReview').toBeUndefined();
    expect(preview[0].merchant).toBe('Revolut');
  });

  it('con candidatos ambiguos rellena transferReview y no proposedTransfer', () => {
    const savedB = {
      ...saved,
      id: 'sa222222-2222-4222-8222-222222222222',
      import_key: 'n26|2026-03-16|100.00|from bbva||0',
    };
    const preview = buildPreviewRows(classified, {
      userId: U_A,
      bank: 'bbva',
      savedEntries: [saved, savedB],
    });
    expect(preview).toHaveLength(1);
    expect(preview[0].proposedTransfer, 'ambiguos no se auto-cruzan').toBeUndefined();
    expect(preview[0].transferReview?.candidateSavedIds).toEqual(
      expect.arrayContaining([SAVED_ID, savedB.id]),
    );
  });

  it('reimportar el mismo extracto: 0 altas, N duplicados, y no se vuelve a cruzar', () => {
    const key = buildImportKey(bbvaMovement, 'bbva', 0);
    const first = buildBankImportPlan(classified, { userId: U_A, bank: 'bbva' });
    expect(first.rows).toHaveLength(1);
    const second = buildBankImportPlan(classified, {
      userId: U_A,
      bank: 'bbva',
      existingKeys: new Set([key]),
    });
    expect(second.rows).toHaveLength(0);
    expect(second.duplicates).toBe(1);

    expect(matcher.__missing, 'falta findTransferPairs para la idempotencia').toBeUndefined();
    const alreadySaved = [
      {
        ...saved,
        type: 'expense',
        amount: 100,
        entry_date: '2026-03-15',
        import_key: key,
        transfer_group_id: null,
      },
      { ...saved, transfer_group_id: null },
    ];
    const recross = matcher.findTransferPairs({ incoming: [], saved: alreadySaved });
    expect(recross.pairs).toHaveLength(0);
  });
});
