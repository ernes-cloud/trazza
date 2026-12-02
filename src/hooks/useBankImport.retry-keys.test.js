/**
 * Product — reintento 23505: existingKeys debe ser Set de strings import_key.
 */
import { describe, it, expect } from 'vitest';
import { importKeySetFromFetch } from './useBankImport.js';
import { buildBankImportPlan } from '@/services/expenses/bankImportMapper';

const movement = {
  date: '2026-03-01',
  amount: -10,
  currency: 'EUR',
  merchant: 'Shop',
  concept: 'Shop',
  fee: 0,
};

const classified = [{ movement, intent: 'expense', reason: null, needsReview: false }];
const bank = 'csv:cuenta-demo';

describe('importKeySetFromFetch', () => {
  it('Set.has(import_key) con filas del fetch', () => {
    const keys = importKeySetFromFetch([{ import_key: 'already' }, { import_key: null }]);
    expect(keys.has('already')).toBe(true);
    expect(new Set([{ import_key: 'already' }]).has('already')).toBe(false);
  });
});

describe('buildBankImportPlan — dedupe con claves recargadas', () => {
  it('excluye filas ya importadas cuando existingKeys viene del helper', () => {
    const fresh = buildBankImportPlan(classified, { bank });
    expect(fresh.rows).toHaveLength(1);
    const key = fresh.rows[0].import_key;

    const withHelper = buildBankImportPlan(classified, {
      bank,
      existingKeys: importKeySetFromFetch([{ import_key: key }]),
    });
    expect(withHelper.rows).toHaveLength(0);
    expect(withHelper.duplicates).toBe(1);
  });

  it('new Set(data) de objetos no excluye (colisión en reintento)', () => {
    const fresh = buildBankImportPlan(classified, { bank });
    const key = fresh.rows[0].import_key;

    const broken = buildBankImportPlan(classified, {
      bank,
      existingKeys: new Set([{ import_key: key }]),
    });
    expect(broken.rows).toHaveLength(1);
    expect(broken.duplicates).toBe(0);
  });
});
