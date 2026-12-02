/**
 * P1-1b — una regla creada se aplica al plan de import genérico y BBVA.
 *
 * Contrato: buildBankImportPlan(classified, options) y buildPreviewRows
 * aceptan options.userRules (array, por defecto []) y lo reenvían a
 * categorizeMerchant(merchant, intent, detail, userRules).
 * La categoría del plan/preview refleja la regla; el merchant del preview
 * sigue siendo el del movimiento. Este test cubre el plan/preview, no el flag.
 *
 * Fixtures sintéticos: Comercio Alfa, Persona Uno. Sin extractos reales.
 */
import { describe, it, expect } from 'vitest';
import { classifyStatement } from './bankNoiseClassifier.js';
import { buildBankImportPlan, buildPreviewRows } from './bankImportMapper.js';

const USER = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';

const mv = (over = {}) => ({
  date: '2026-03-15',
  bookedDate: '2026-03-15',
  concept: 'Pago',
  detail: '',
  merchant: 'Comercio Alfa',
  reference: null,
  kind: 'other',
  amount: -12.5,
  fee: 0,
  currency: 'EUR',
  balance: null,
  account: 'Cuenta Corriente',
  source: 'generic',
  raw: '',
  ...over,
});

const rule = (over = {}) => ({
  id: '11111111-1111-4111-8111-111111111111',
  user_id: USER,
  entry_type: 'expense',
  match_type: 'contains',
  pattern: 'comercio alfa',
  category: 'leisure',
  active: true,
  created_at: '2026-11-01T10:00:00.000Z',
  updated_at: '2026-11-01T10:00:00.000Z',
  ...over,
});

describe('P1-1b reglas de usuario en el plan de import', () => {
  it('import genérico: la categoría del plan y del preview sigue la regla; el merchant no se reescribe', () => {
    const classified = classifyStatement([mv()]);
    const opts = { userId: USER, bank: 'csv:cuenta-corriente', userRules: [rule()] };
    const plan = buildBankImportPlan(classified, opts);
    expect(plan.rows, 'el plan debe incluir la fila').toHaveLength(1);
    expect(plan.rows[0].category).toBe('leisure');
    expect(plan.rows[0].notes === 'Comercio Alfa' || plan.rows[0].merchant === 'Comercio Alfa').toBe(true);

    const preview = buildPreviewRows(classified, opts);
    expect(preview[0].merchant).toBe('Comercio Alfa');
    expect(preview[0].category, 'el preview también aplica la regla').toBe('leisure');
  });

  it('import BBVA: la misma regla aplica (categoría leisure, no other/groceries)', () => {
    const classified = classifyStatement([mv({ source: 'bbva', kind: 'card', account: 'Cuenta 1' })]);
    const plan = buildBankImportPlan(classified, {
      userId: USER,
      bank: 'bbva',
      userRules: [rule()],
    });
    expect(plan.rows).toHaveLength(1);
    expect(plan.rows[0].category).toBe('leisure');
  });

  it('sin userRules, Comercio Alfa sigue en other (built-in no cubre el fixture)', () => {
    const classified = classifyStatement([mv()]);
    const plan = buildBankImportPlan(classified, { userId: USER, bank: 'csv:cuenta-corriente' });
    expect(plan.rows[0].category).toBe('other');
  });

  it('una regla editada (mismo id, nueva categoría/patrón) queda reflejada en el plan', () => {
    const classified = classifyStatement([mv({ merchant: 'Comercio Alfa Centro' })]);
    const created = rule({ pattern: 'comercio alfa', category: 'leisure' });
    const edited = { ...created, pattern: 'comercio alfa centro', category: 'travel', updated_at: '2026-11-08T12:00:00.000Z' };
    const plan = buildBankImportPlan(classified, {
      userId: USER,
      bank: 'csv:cuenta-corriente',
      userRules: [edited],
    });
    expect(plan.rows[0].category).toBe('travel');
  });
});
