/**
 * P1-4 SavingsGoalDialog: el selector parte de la preferida, editar conserva
 * la guardada, el payload incluye currency, un sobre libre sin importe es válido.
 *
 * Helpers exportados (el formulario hidrata currency en un effect y el diálogo
 * es un portal; renderToStaticMarkup no dispara effects ni clicks):
 *   initialGoalCurrency({ preferredCurrency, initial })
 *   buildSavingsGoalPayload(form)
 *   isGoalFormValid(form)
 * Lista de monedas: ALL_CURRENCIES (ver ExpenseBudgets.test.jsx).
 */
import { describe, it, expect } from 'vitest';
import { ALL_CURRENCIES } from '@/components/CurrencySelector.jsx';

describe('P1-4 SavingsGoalDialog — currency en el formulario', () => {
  it('exporta el contrato de selector, payload y sobre libre', async () => {
    const mod = await import('./SavingsGoalDialog.jsx');
    expect(typeof mod.initialGoalCurrency).toBe('function');
    expect(typeof mod.buildSavingsGoalPayload).toBe('function');
    expect(typeof mod.isGoalFormValid).toBe('function');

    expect(mod.initialGoalCurrency({ preferredCurrency: 'EUR' })).toBe('EUR');
    expect(mod.initialGoalCurrency({
      preferredCurrency: 'EUR',
      initial: { name: 'Viaje', currency: 'USD' },
    })).toBe('USD');

    const payload = mod.buildSavingsGoalPayload({
      name: 'Viaje',
      target_amount: '1.000,00',
      target_date: '2027-06-01',
      start_date: '2026-01-01',
      currency: 'USD',
    });
    expect(payload).toEqual(expect.objectContaining({
      name: 'Viaje',
      currency: 'USD',
    }));
    expect(payload.target_amount).toBe(1000);

    expect(mod.isGoalFormValid({
      name: 'Gasolina',
      target_amount: '',
      target_date: '',
      start_date: '2026-01-01',
      currency: 'EUR',
    })).toBe(true);
    expect(mod.isGoalFormValid({
      name: '',
      target_amount: '',
      currency: 'EUR',
    })).toBe(false);

    expect(ALL_CURRENCIES.some((c) => c.code === 'GBP')).toBe(true);
  });

});
