/**
 * P1-1c — preview anota transferReview; collectTransferPairs respeta resoluciones.
 */
import { describe, it, expect } from 'vitest';
import {
  buildPreviewRows,
  collectTransferPairs,
  TRANSFER_REVIEW_NOT_A_TRANSFER,
} from './bankImportMapper.js';

const U_A = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
const S1 = 'sa111111-1111-4111-8111-111111111111';
const S2 = 'sa222222-2222-4222-8222-222222222222';

const topupIn = {
  movement: {
    date: '2026-03-18',
    amount: -50,
    currency: 'EUR',
    kind: 'topup',
    merchant: 'Recarga',
    concept: 'Recarga',
    detail: '',
    fee: 0,
  },
  intent: 'ignore',
  reason: 'own_account',
  needsReview: false,
};

const savedPair = (id, date, importKey, amount = 50) => ({
  id,
  user_id: U_A,
  type: 'income',
  category: 'other',
  amount,
  currency: 'EUR',
  entry_date: date,
  import_key: importKey,
  source: 'bank_import',
  transfer_group_id: null,
});

describe('buildPreviewRows — transferReview', () => {
  it('con dos candidatos guardados anota transferReview sin proposedTransfer', () => {
    const preview = buildPreviewRows([topupIn], {
      userId: U_A,
      bank: 'bbva',
      savedEntries: [
        savedPair(S1, '2026-03-17', 'revolut|2026-03-17|50.00|topup||0'),
        savedPair(S2, '2026-03-19', 'n26|2026-03-19|50.00|topup||0'),
      ],
    });
    expect(preview).toHaveLength(1);
    expect(preview[0].proposedTransfer).toBeUndefined();
    expect(preview[0].transferReview?.candidateSavedIds).toEqual(
      expect.arrayContaining([S1, S2]),
    );
  });

  it('el caso único BBVA↔Revolut sigue con proposedTransfer solamente', () => {
    const classified = [{
      movement: {
        date: '2026-03-15',
        amount: -100,
        currency: 'EUR',
        kind: 'transfer_out',
        merchant: 'Revolut',
        concept: 'Traspaso',
        detail: '',
        fee: 0,
      },
      intent: 'expense',
      reason: 'kind_transfer_out',
      needsReview: true,
    }];
    const preview = buildPreviewRows(classified, {
      userId: U_A,
      bank: 'bbva',
      savedEntries: [savedPair(S1, '2026-03-16', 'revolut|2026-03-16|100.00|from bbva||0', 100)],
    });
    expect(preview[0].proposedTransfer).toMatchObject({ savedId: S1 });
    expect(preview[0].transferReview).toBeUndefined();
  });
});

describe('collectTransferPairs — resoluciones', () => {
  const preview = [{
    index: 0,
    importKey: 'bbva|2026-03-18|-50.00|recarga||0',
    intent: 'expense',
    transferReview: { candidateSavedIds: [S1, S2] },
  }];

  it('añade par cuando el usuario elige un candidato', () => {
    const idsByKey = new Map([[preview[0].importKey, 'in111111-1111-4111-8111-111111111111']]);
    const pairs = collectTransferPairs({
      preview,
      resolutions: { 0: S1 },
      idsByKey,
    });
    expect(pairs).toHaveLength(1);
    expect(pairs[0]).toMatchObject({
      savedId: S1,
      incomingId: 'in111111-1111-4111-8111-111111111111',
    });
    expect(pairs[0].groupId).toBeTruthy();
  });

  it('omite par con «no es un traspaso»', () => {
    const pairs = collectTransferPairs({
      preview,
      resolutions: { 0: TRANSFER_REVIEW_NOT_A_TRANSFER },
      idsByKey: new Map(),
    });
    expect(pairs).toHaveLength(0);
  });
});
