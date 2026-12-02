/**
 * P1-1c — UI y cableado de traspasos ambiguos en BankImportDialog.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  collectTransferPairs,
  TRANSFER_REVIEW_NOT_A_TRANSFER,
} from '../../services/expenses/bankImportMapper.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const dialogSrc = readFileSync(join(root, 'components/expenses/BankImportDialog.jsx'), 'utf8');
const PRIVACY_MASK = '••••';

describe('BankImportDialog — transfer review UI', () => {
  it('muestra insignia transfer_review, selector y opción no es un traspaso', () => {
    expect(dialogSrc).toMatch(/bank_import\.transfer_review/);
    expect(dialogSrc).toMatch(/bank_import\.transfer_not_a_transfer/);
    expect(dialogSrc).toMatch(/bank_import\.transfer_pick_placeholder/);
    expect(dialogSrc).toMatch(/transferResolutions/);
    expect(dialogSrc).toMatch(/collectTransferPairs/);
  });

  it('enmascara importes del picker cuando privacyMode es true', () => {
    expect(dialogSrc).toMatch(/privacyMode\s*\?\s*PRIVACY_MASK/);
    expect(dialogSrc).toContain(PRIVACY_MASK);
  });

  it('confirm incluye pares elegidos y omite «no es un traspaso»', () => {
    const preview = [
      {
        index: 0,
        importKey: 'k-in',
        intent: 'expense',
        transferReview: { candidateSavedIds: ['sa111111-1111-4111-8111-111111111111'] },
      },
      {
        index: 1,
        importKey: 'k2',
        intent: 'expense',
        transferReview: { candidateSavedIds: ['sa222222-2222-4222-8222-222222222222'] },
      },
    ];
    const idsByKey = new Map([['k-in', 'in-id']]);
    const chosen = collectTransferPairs({
      preview,
      resolutions: {
        0: 'sa111111-1111-4111-8111-111111111111',
        1: TRANSFER_REVIEW_NOT_A_TRANSFER,
      },
      idsByKey,
    });
    expect(chosen).toHaveLength(1);
    expect(chosen[0].savedId).toBe('sa111111-1111-4111-8111-111111111111');
    expect(chosen[0].incomingId).toBe('in-id');
  });
});
