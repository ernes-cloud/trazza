import { describe, it, expect } from 'vitest';
import { computeTotalSavedBalance, presentExpenseAmount } from '../expenseService.js';

const entry = (over = {}) => ({
  id: over.id || 'e1',
  type: 'expense',
  category: 'groceries',
  amount: 10,
  currency: 'EUR',
  entry_date: '2026-07-05',
  recurrence: 'none',
  ...over,
});

describe('computeTotalSavedBalance — exclusiones (P0-3 review)', () => {
  it('propaga notConvertible/excluded como el resto de agregados y no suma el importe extranjero en crudo', () => {
    const rows = [
      entry({ id: 'eur', amount: 10, currency: 'EUR' }),
      entry({ id: 'usd', amount: 10, currency: 'USD' }),
    ];
    const excluded = computeTotalSavedBalance(rows, 0, null, { preferredCurrency: 'EUR', rates: {} });
    expect(excluded.balance).toBe(-10);
    expect(excluded.notConvertible).toBe(true);
    expect(excluded.excludedCount).toBe(1);
    expect(excluded.excluded).toEqual([
      expect.objectContaining({ id: 'usd', currency: 'USD', amount: 10 }),
    ]);

    const converted = computeTotalSavedBalance(rows, 0, null, { preferredCurrency: 'EUR', rates: { USD: 0.9 } });
    expect(converted.balance).toBe(-19);
    expect(converted.notConvertible).toBeUndefined();
    expect(converted.excluded).toBeUndefined();
  });
});

describe('presentExpenseAmount — helper compartido con el CSV', () => {
  it('devuelve original, conversión firmada y el marcador cuando no hay rate', () => {
    const usd = entry({ type: 'expense', amount: 10, currency: 'USD' });
    const ok = presentExpenseAmount(usd, { preferredCurrency: 'EUR', rates: { USD: 0.9 } });
    expect(ok).toMatchObject({
      currency: 'USD',
      original: 10,
      signedOriginal: -10,
      preferredCurrency: 'EUR',
      differs: true,
      convertible: true,
      converted: 9,
      signedConverted: -9,
    });

    const missing = presentExpenseAmount(usd, { preferredCurrency: 'EUR', rates: {} });
    expect(missing.convertible).toBe(false);
    expect(missing.converted).toBeNull();
    expect(missing.signedConverted).toBeNull();
    expect(missing.differs).toBe(true);
  });
});
