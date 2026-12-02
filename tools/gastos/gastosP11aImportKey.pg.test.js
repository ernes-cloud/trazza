/**
 * P1-1a test:pg — dedupe a nivel BD sobre el índice único ya publicado
 * `uq_expense_entries_import_key` (migración 20260801).
 *
 * No hay migración nueva en P1-1a: 20261113000100 es P1-1b y
 * 20261113000200 es P1-1c; este archivo no las aplica ni las exige.
 *
 * Contrato:
 *  - UNIQUE (user_id, import_key) WHERE import_key IS NOT NULL
 *  - 23505 al insertar la misma clave para el mismo usuario; la fila
 *    original no cambia (idempotencia)
 *  - el mismo import_key puede existir en A y en B (aislamiento)
 *  - varios NULL se permiten (índice parcial)
 *  - INSERT con user_id ajeno → 42501 (P0-2)
 *  - UPDATE/DELETE cruzado → 0 filas, no lanza (P0-2)
 *
 * Fixtures sintéticos: clave `csv:cuenta-corriente|…|comercio alfa`.
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import {
  mountGastosDatabase,
  seedAsSuperuser,
  runAsAuthenticated,
  runAsAuthenticatedExpectError,
  isRlsPolicySqlState42501,
  lastPsqlField,
  PSQL_TUPLE,
  PSQL_ERROR_VERBOSE,
  U_A,
  U_B,
} from './gastosPgSetup.js';

const runPg = process.env.PG_TESTS === '1';
const describePg = runPg ? describe : describe.skip;

const KEY = 'csv:cuenta-corriente|2026-03-15|-12.50|comercio alfa||0';
const ID_A = 'aa111111-1111-4111-8111-111111111111';
const ID_A2 = 'aa222222-2222-4222-8222-222222222222';
const ID_B = 'bb111111-1111-4111-8111-111111111111';

function insertSql(id, userId, key, amount = 12.5) {
  const keySql = key === null ? 'NULL' : `'${key}'`;
  return `
    INSERT INTO public.expense_entries
      (id, user_id, type, category, amount, currency, entry_date, recurrence, recurrence_active, import_key)
    VALUES
      ('${id}', '${userId}', 'expense', 'other', ${amount}, 'EUR', '2026-03-15', 'none', true, ${keySql});
  `;
}

describePg('P1-1a índice único import_key y aislamiento A/B', () => {
  let pg;
  let setupError = null;

  beforeAll(() => {
    const mounted = mountGastosDatabase({ applyFix: false, fixtureGrants: true });
    pg = mounted.pg;
    setupError = mounted.setupError;
  });

  afterAll(() => {
    pg?.stop?.();
  });

  it('existe el índice único parcial uq_expense_entries_import_key', () => {
    expect(setupError, setupError).toBeNull();
    expect(pg, 'mountGastosDatabase debe devolver pg').toBeTruthy();
    const name = lastPsqlField(pg.psql(`
      SELECT indexname FROM pg_indexes
      WHERE schemaname = 'public' AND indexname = 'uq_expense_entries_import_key';
    `, PSQL_TUPLE));
    expect(name).toBe('uq_expense_entries_import_key');
  });

  it('el mismo import_key del mismo usuario lanza 23505 y no pisa la fila', () => {
    seedAsSuperuser(pg, insertSql(ID_A, U_A, KEY, 12.5));
    let err = null;
    try {
      seedAsSuperuser(pg, insertSql(ID_A2, U_A, KEY, 99), PSQL_ERROR_VERBOSE);
    } catch (e) { err = e; }
    expect(err, 'el UNIQUE debe rechazar el duplicado').not.toBeNull();
    const msg = `${err?.stderr || ''}${err?.message || ''}`;
    expect(msg).toMatch(/23505|unique|duplicate/i);
    expect(lastPsqlField(pg.psql(`SELECT amount::text FROM public.expense_entries WHERE id = '${ID_A}';`, PSQL_TUPLE))).toMatch(/^12\.5/);
    expect(lastPsqlField(pg.psql(`SELECT COUNT(*) FROM public.expense_entries WHERE id = '${ID_A2}';`, PSQL_TUPLE))).toBe('0');
  });

  it('A y B pueden compartir el mismo import_key (el único es por usuario)', () => {
    seedAsSuperuser(pg, insertSql(ID_B, U_B, KEY, 12.5));
    expect(lastPsqlField(pg.psql(`SELECT COUNT(*) FROM public.expense_entries WHERE import_key = '${KEY}';`, PSQL_TUPLE))).toBe('2');
  });

  it('varios import_key NULL se permiten', () => {
    seedAsSuperuser(pg, insertSql('cc111111-1111-4111-8111-111111111111', U_A, null, 1));
    seedAsSuperuser(pg, insertSql('cc222222-2222-4222-8222-222222222222', U_A, null, 2));
    expect(lastPsqlField(pg.psql(`
      SELECT COUNT(*) FROM public.expense_entries
      WHERE user_id = '${U_A}' AND import_key IS NULL;
    `, PSQL_TUPLE))).toMatch(/^[1-9]/);
  });

  it('INSERT con user_id ajeno lanza 42501', () => {
    let err = null;
    try {
      runAsAuthenticatedExpectError(pg, U_B, insertSql('dd111111-1111-4111-8111-111111111111', U_A, 'csv:otra|1', 3));
    } catch (e) { err = e; }
    expect(err, 'INSERT con user_id ajeno debe denegarse').not.toBeNull();
    expect(isRlsPolicySqlState42501(err)).toBe(true);
  });

  it('UPDATE y DELETE cruzados son no-op de 0 filas, no lanzan 42501', () => {
    const updated = runAsAuthenticated(pg, U_B, `
      UPDATE public.expense_entries SET amount = 99 WHERE id = '${ID_A}';
      SELECT amount::text FROM public.expense_entries WHERE id = '${ID_A}';
    `);
    expect(updated === '0' || updated === '').toBe(true);
    expect(lastPsqlField(pg.psql(`SELECT amount::text FROM public.expense_entries WHERE id = '${ID_A}';`, PSQL_TUPLE))).toMatch(/^12\.5/);

    runAsAuthenticated(pg, U_B, `DELETE FROM public.expense_entries WHERE id = '${ID_A}';`);
    expect(lastPsqlField(pg.psql(`SELECT COUNT(*) FROM public.expense_entries WHERE id = '${ID_A}';`, PSQL_TUPLE))).toBe('1');
  });
});
