/**
 * P1-4 — useExpenseRates debe pedir también pares hacia la moneda de
 * presupuestos, hacia cada meta, y de cada meta a la preferida.
 * Mismo allowFallback: false. No inventa tasas.
 *
 * Firma natural (4º argumento, compatible con la llamada actual de 3):
 *   useExpenseRates(entries, templates, preferredCurrency, { budgetsCurrency, goals })
 *
 * Export documentado: collectExpenseRatePairs(...) desde este mismo módulo.
 * Devuelve { from, to }[] sin duplicados. El hook debe usarlo para no mezclar
 * destinos distintos en el mapa plano `rates` (que sigue siendo → preferida).
 * Los destinos extra se exponen en ratesByTarget[to][from].
 */
import { describe, it, expect } from 'vitest';

describe('P1-4 collectExpenseRatePairs — presupuestos y metas', () => {
  it('exporta collectExpenseRatePairs y cubre preferred, budgetsCurrency y metas', async () => {
    const mod = await import('./useExpenseRates.js');
    expect(
      typeof mod.collectExpenseRatePairs,
      'useExpenseRates.js debe exportar collectExpenseRatePairs (contrato P1-4)',
    ).toBe('function');

    const pairs = mod.collectExpenseRatePairs({
      entries: [
        { currency: 'GBP', amount: 10 },
        { currency: 'EUR', amount: 5 },
      ],
      templates: [{ currency: 'CHF' }],
      preferredCurrency: 'EUR',
      budgetsCurrency: 'USD',
      goals: [{ id: 'g1', currency: 'JPY' }, { id: 'g2', currency: 'USD' }],
    });

    const key = (p) => `${p.from}->${p.to}`;
    const set = new Set((pairs || []).map(key));
    // Existente: divisas de movimientos/plantillas → preferida
    expect(set.has('GBP->EUR')).toBe(true);
    expect(set.has('CHF->EUR')).toBe(true);
    // Hacia presupuestos
    expect(set.has('GBP->USD')).toBe(true);
    expect(set.has('EUR->USD')).toBe(true);
    expect(set.has('CHF->USD')).toBe(true);
    // Hacia cada meta
    expect(set.has('GBP->JPY')).toBe(true);
    expect(set.has('EUR->JPY')).toBe(true);
    // Meta → preferida
    expect(set.has('JPY->EUR')).toBe(true);
    expect(set.has('USD->EUR')).toBe(true);
    // No hay pares de una moneda consigo misma
    expect([...set].some((k) => k.split('->')[0] === k.split('->')[1])).toBe(false);
  });
});
