/**
 * P1-1c — cruce de traspasos: findTransferPairs (módulo nuevo, puro, Decimal).
 *
 * Firma:
 *   findTransferPairs({ incoming, saved }) → { pairs, review }
 *
 * incoming[]:
 *   { index, intent, bank, user_id, import_key, movement:
 *     { date, amount (con signo), currency, kind, merchant, concept } }
 * saved[]: filas expense_entries
 *   { id, user_id, type, category, amount (positivo), currency, entry_date,
 *     import_key, source, transfer_group_id }
 *
 * Par válido solo si se cumple TODO:
 *   - tipos opuestos (expense/income), misma divisa, Decimal(importe) idéntico
 *   - |Δfecha| ≤ 3 días naturales sobre YYYY-MM-DD
 *   - cuentas distintas (primer segmento de import_key)
 *   - ambas source = 'bank_import' (la pata guardada)
 *   - kind entrante ∈ transfer_in | transfer_out | topup | other
 *   - categoría de la pata guardada = 'other'
 *   - ninguna es nómina (kind payroll o category salary)
 *   - candidato ÚNICO en ambos sentidos
 *   - mismo user_id (nunca se empareja un movimiento de otro usuario)
 *
 * Solo entre filas ENTRANTES y GUARDADAS (nunca guardada↔guardada).
 * Con dos candidatos no se cruza: el caso va a `review`.
 * Si la pata entrante es intent 'ignore' (recarga propia) y hay pareja
 * guardada, el par marca solo la guardada (`markSavedOnly: true`).
 *
 * Fixtures sintéticos: BBVA↔Revolut, «Comercio Alfa», 100,00 EUR.
 */
import { describe, it, expect } from 'vitest';

const matcherPath = './transferMatcher.js';
let mod;
try {
  mod = await import(matcherPath);
} catch (err) {
  mod = { __missing: err };
}

const U_A = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
const U_B = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
const SAVED_ID = 'sa111111-1111-4111-8111-111111111111';
const SAVED_ID_2 = 'sa222222-2222-4222-8222-222222222222';

const incoming = (over = {}, movementOver = {}) => ({
  index: 0,
  intent: 'expense',
  bank: 'bbva',
  user_id: U_A,
  import_key: 'bbva|2026-03-15|-100.00|revolut||0',
  movement: {
    date: '2026-03-15',
    amount: -100,
    currency: 'EUR',
    kind: 'transfer_out',
    merchant: 'Revolut',
    concept: 'Traspaso a Revolut',
    detail: '',
    ...movementOver,
  },
  ...over,
});

const saved = (over = {}) => ({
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
  ...over,
});

function find(incomingRows, savedRows) {
  return mod.findTransferPairs({ incoming: incomingRows, saved: savedRows });
}

describe('P1-1c findTransferPairs — BBVA↔Revolut y falsos positivos', () => {
  it('exporta findTransferPairs', () => {
    expect(mod.__missing, mod.__missing ? String(mod.__missing) : '').toBeUndefined();
    expect(typeof mod.findTransferPairs).toBe('function');
  });

  it('positivo: importe exacto, signos/tipos opuestos, misma moneda, Δfecha ≤ 3, cuentas distintas', () => {
    expect(mod.__missing, 'falta transferMatcher.js').toBeUndefined();
    const result = find([incoming()], [saved()]);
    expect(result.pairs).toHaveLength(1);
    expect(result.pairs[0].incomingIndex).toBe(0);
    expect(result.pairs[0].savedId).toBe(SAVED_ID);
    expect(result.pairs[0].markSavedOnly).not.toBe(true);
    expect(result.review ?? []).toHaveLength(0);
  });

  it('día 3 sí, día 4 no (días naturales sobre YYYY-MM-DD)', () => {
    expect(mod.__missing, 'falta transferMatcher.js').toBeUndefined();
    const day3 = find([incoming()], [saved({ entry_date: '2026-03-18' })]);
    expect(day3.pairs).toHaveLength(1);
    const day4 = find([incoming()], [saved({ entry_date: '2026-03-19' })]);
    expect(day4.pairs).toHaveLength(0);
    const day3Back = find(
      [incoming({}, { date: '2026-03-18' })],
      [saved({ entry_date: '2026-03-15', import_key: 'revolut|2026-03-15|100.00|from bbva||0' })],
    );
    expect(day3Back.pairs).toHaveLength(1);
  });

  it('un céntimo de diferencia no empareja (Decimal exacto)', () => {
    expect(mod.__missing, 'falta transferMatcher.js').toBeUndefined();
    const result = find([incoming()], [saved({ amount: 100.01 })]);
    expect(result.pairs).toHaveLength(0);
  });

  it('moneda distinta no empareja', () => {
    expect(mod.__missing, 'falta transferMatcher.js').toBeUndefined();
    const result = find([incoming()], [saved({ currency: 'USD' })]);
    expect(result.pairs).toHaveLength(0);
  });

  it('misma cuenta (mismo primer segmento de import_key) no empareja', () => {
    expect(mod.__missing, 'falta transferMatcher.js').toBeUndefined();
    const result = find(
      [incoming()],
      [saved({ import_key: 'bbva|2026-03-16|100.00|traspaso||0' })],
    );
    expect(result.pairs).toHaveLength(0);
  });

  it('dos compras iguales (mismo tipo) en ±3 días no se cruzan', () => {
    expect(mod.__missing, 'falta transferMatcher.js').toBeUndefined();
    const buyIn = incoming({
      intent: 'expense',
      import_key: 'bbva|2026-03-15|-12.50|comercio alfa||0',
    }, { amount: -12.5, kind: 'other', merchant: 'Comercio Alfa', date: '2026-03-15' });
    const buySaved = saved({
      type: 'expense',
      amount: 12.5,
      entry_date: '2026-03-16',
      import_key: 'revolut|2026-03-16|-12.50|comercio alfa||0',
      category: 'other',
    });
    const result = find([buyIn], [buySaved]);
    expect(result.pairs).toHaveLength(0);
  });

  it('nómina no se empareja (kind payroll o category salary)', () => {
    expect(mod.__missing, 'falta transferMatcher.js').toBeUndefined();
    const payrollIn = incoming({
      intent: 'income',
      import_key: 'bbva|2026-03-15|1500.00|nomina||0',
    }, { amount: 1500, kind: 'payroll', merchant: 'Nomina Empresa' });
    const resultKind = find([payrollIn], [saved({
      type: 'expense',
      amount: 1500,
      import_key: 'revolut|2026-03-16|-1500.00|envio||0',
    })]);
    expect(resultKind.pairs).toHaveLength(0);

    const resultCat = find(
      [incoming({}, { kind: 'transfer_out' })],
      [saved({ category: 'salary' })],
    );
    expect(resultCat.pairs).toHaveLength(0);
  });

  it('dos candidatos ambiguos no se cruzan automáticamente: van a review', () => {
    expect(mod.__missing, 'falta transferMatcher.js').toBeUndefined();
    const result = find(
      [incoming()],
      [
        saved(),
        saved({
          id: SAVED_ID_2,
          entry_date: '2026-03-17',
          import_key: 'revolut|2026-03-17|100.00|from bbva||0',
        }),
      ],
    );
    expect(result.pairs).toHaveLength(0);
    expect(result.review).toEqual(expect.arrayContaining([
      expect.objectContaining({ incomingIndex: 0 }),
    ]));
    expect(result.review[0].candidateSavedIds).toEqual(expect.arrayContaining([SAVED_ID, SAVED_ID_2]));
  });

  it('no empareja con un movimiento de otro usuario', () => {
    expect(mod.__missing, 'falta transferMatcher.js').toBeUndefined();
    const result = find([incoming()], [saved({ user_id: U_B })]);
    expect(result.pairs).toHaveLength(0);
  });

  it('nunca cruza guardada↔guardada (tras Deshacer, reimportar no vuelve a cruzar)', () => {
    expect(mod.__missing, 'falta transferMatcher.js').toBeUndefined();
    const a = saved({ transfer_group_id: null });
    const b = saved({
      id: SAVED_ID_2,
      type: 'expense',
      amount: 100,
      entry_date: '2026-03-15',
      import_key: 'bbva|2026-03-15|-100.00|revolut||0',
      transfer_group_id: null,
    });
    const result = find([], [a, b]);
    expect(result.pairs).toHaveLength(0);
  });

  it('pata entrante ignore (recarga propia): se marca solo la guardada', () => {
    expect(mod.__missing, 'falta transferMatcher.js').toBeUndefined();
    const topup = incoming({
      intent: 'ignore',
      import_key: 'revolut|2026-03-16|100.00|topup||0',
    }, { date: '2026-03-16', amount: 100, kind: 'topup', merchant: 'Topup' });
    const result = find([topup], [saved({
      type: 'expense',
      amount: 100,
      entry_date: '2026-03-15',
      import_key: 'bbva|2026-03-15|-100.00|revolut||0',
    })]);
    expect(result.pairs).toHaveLength(1);
    expect(result.pairs[0].markSavedOnly).toBe(true);
    expect(result.pairs[0].savedId).toBe(SAVED_ID);
  });

  it('kind no permitido (p. ej. card, bizum_purchase) o pata guardada que no es other: no empareja', () => {
    expect(mod.__missing, 'falta transferMatcher.js').toBeUndefined();
    const card = incoming({}, { kind: 'card', merchant: 'Comercio Alfa' });
    expect(find([card], [saved()]).pairs).toHaveLength(0);
    expect(find([incoming()], [saved({ category: 'groceries' })]).pairs).toHaveLength(0);
    expect(find([incoming()], [saved({ source: 'manual' })]).pairs).toHaveLength(0);
  });
});
