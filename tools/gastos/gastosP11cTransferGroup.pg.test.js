/**
 * P1-1c test:pg — columna expense_entries.transfer_group_id.
 *
 * Migración (solo local, idempotente, no para producción):
 *   supabase/migrations/20261113000200_expense_entries_transfer_group.sql
 *
 *   ADD COLUMN IF NOT EXISTS transfer_group_id uuid (nullable, sin FK)
 *   + índice parcial (user_id, transfer_group_id)
 *     WHERE transfer_group_id IS NOT NULL
 *
 * No toca policies, GRANT ni triggers. Los GRANT de P0-2 sobre
 * expense_entries son de TABLA (SELECT/INSERT/UPDATE/DELETE TO
 * authenticated), así que la columna nueva hereda el privilegio y
 * la migración no debe añadir GRANT por columna ni POLICY.
 *
 * A diferencia de merchant_rules, este nombre SÍ entra solo en
 * listGastosMigrationFilenames (contiene expense_entries). El test
 * aplica el SQL otra vez con psqlFile para comprobar idempotencia.
 *
 * Contrato de aislamiento:
 *   B no puede poner transfer_group_id en filas de A → 0 filas,
 *   la fila queda igual (no 42501).
 *   INSERT autenticado con user_id ajeno → 42501 (P0-2, intacto).
 *   Policies de expense_entries = las de P0-2 tras aplicar.
 *   Aplicar dos veces no error.
 *
 * Fixtures sintéticos. runAsAuthenticated, PG embebido local.
 * Fuera de alcance: merchant_rules (P1-1b).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import {
  mountGastosDatabase,
  seedAsSuperuser,
  runAsAuthenticated,
  runAsAuthenticatedExpectError,
  isRlsPolicySqlState42501,
  lastPsqlField,
  PSQL_TUPLE,
  snapshotPrivileges,
  policyRolesByTable,
  U_A,
  U_B,
  ENTRY_A,
} from './gastosPgSetup.js';

const runPg = process.env.PG_TESTS === '1';
const describePg = runPg ? describe : describe.skip;

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const MIGRATION_REL = 'supabase/migrations/20261113000200_expense_entries_transfer_group.sql';
const MIGRATION_ABS = path.join(ROOT, MIGRATION_REL);
const GROUP = 'aa111111-1111-4111-8111-111111111111';

function insertEntrySql(id, userId) {
  return `
    INSERT INTO public.expense_entries
      (id, user_id, type, category, amount, currency, entry_date, recurrence, recurrence_active, import_key, source)
    VALUES
      ('${id}', '${userId}', 'expense', 'other', 100, 'EUR', '2026-03-15', 'none', true,
       'bbva|2026-03-15|-100.00|revolut||0', 'bank_import');
  `;
}

describePg('P1-1c transfer_group_id esquema, policies y aislamiento', () => {
  let pg;
  let setupError = null;
  let policiesAfter = [];

  beforeAll(() => {
    const mounted = mountGastosDatabase({ applyFix: false, fixtureGrants: true });
    pg = mounted.pg;
    setupError = mounted.setupError;
    if (!fs.existsSync(MIGRATION_ABS)) {
      setupError = setupError || `falta la migración de producto ${MIGRATION_REL}`;
      return;
    }
    try {
      pg.psqlFile(MIGRATION_ABS);
      pg.psqlFile(MIGRATION_ABS);
      policiesAfter = policyRolesByTable(pg, ['expense_entries']);
    } catch (e) {
      setupError = `la migración no es idempotente o no aplica: ${e.message || e}`;
    }
  });

  afterAll(() => {
    pg?.stop?.();
  });

  it('existe supabase/migrations/20261113000200_expense_entries_transfer_group.sql y aplica dos veces', () => {
    expect(
      fs.existsSync(MIGRATION_ABS),
      `falta la migración de producto ${MIGRATION_REL} (P1-1c, solo local)`,
    ).toBe(true);
    expect(setupError, setupError).toBeNull();
  });

  it('el SQL añade transfer_group_id uuid nullable sin FK, con índice parcial, y no declara POLICY/GRANT/REVOKE/TRIGGER', () => {
    expect(fs.existsSync(MIGRATION_ABS), `falta ${MIGRATION_REL}`).toBe(true);
    const sql = fs.readFileSync(MIGRATION_ABS, 'utf8');
    expect(sql).toMatch(/ADD\s+COLUMN\s+IF\s+NOT\s+EXISTS\s+transfer_group_id\s+uuid/i);
    expect(sql).toMatch(/INDEX[\s\S]*user_id[\s\S]*transfer_group_id[\s\S]*WHERE\s+transfer_group_id\s+IS\s+NOT\s+NULL/i);
    expect(sql, 'la migración no debe crear policies').not.toMatch(/\bCREATE\s+POLICY\b/i);
    expect(sql, 'la migración no debe hacer GRANT (los de P0-2 ya son de tabla)').not.toMatch(/\bGRANT\b/i);
    expect(sql, 'la migración no debe hacer REVOKE').not.toMatch(/\bREVOKE\b/i);
    expect(sql, 'la migración no debe crear ni alterar triggers').not.toMatch(/\bCREATE\s+TRIGGER\b|\bDROP\s+TRIGGER\b|\bALTER\s+TRIGGER\b/i);
    expect(sql, 'transfer_group_id no lleva FK').not.toMatch(/transfer_group_id[\s\S]{0,120}REFERENCES/i);
  });

  it('la columna y el índice parcial existen; no hay FK; GRANT de tabla intacto', () => {
    expect(setupError, setupError).toBeNull();
    const typ = lastPsqlField(pg.psql(`
      SELECT data_type || '|' || is_nullable
      FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'expense_entries'
        AND column_name = 'transfer_group_id';
    `, PSQL_TUPLE));
    expect(typ, 'falta expense_entries.transfer_group_id uuid nullable').toMatch(/^(uuid|USER-DEFINED)\|YES$/i);

    const idx = lastPsqlField(pg.psql(`
      SELECT indexdef FROM pg_indexes
      WHERE schemaname = 'public' AND tablename = 'expense_entries'
        AND indexdef ILIKE '%transfer_group_id%'
        AND indexdef ILIKE '%user_id%'
        AND indexdef ILIKE '%WHERE%transfer_group_id%IS NOT NULL%'
      LIMIT 1;
    `, PSQL_TUPLE));
    expect(idx, 'falta el índice parcial (user_id, transfer_group_id)').toBeTruthy();

    const fk = lastPsqlField(pg.psql(`
      SELECT COUNT(*)::int
      FROM pg_constraint c
      JOIN pg_class t ON t.oid = c.conrelid
      JOIN pg_namespace n ON n.oid = t.relnamespace
      JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = ANY (c.conkey)
      WHERE n.nspname = 'public' AND t.relname = 'expense_entries'
        AND c.contype = 'f' AND a.attname = 'transfer_group_id';
    `, PSQL_TUPLE));
    expect(fk).toBe('0');

    const privs = snapshotPrivileges(pg, ['expense_entries']);
    for (const priv of ['SELECT', 'INSERT', 'UPDATE', 'DELETE']) {
      expect(privs[`expense_entries:authenticated:${priv}`], `authenticated debe seguir teniendo ${priv}`).toBe(true);
      expect(privs[`expense_entries:anon:${priv}`], `anon no debe tener ${priv}`).toBe(false);
    }
  });

  it('las policies de expense_entries siguen siendo solo TO authenticated (P0-2 intacto)', () => {
    expect(setupError, setupError).toBeNull();
    const policies = policiesAfter.length ? policiesAfter : policyRolesByTable(pg, ['expense_entries']);
    expect(policies.length, 'expense_entries debe conservar sus policies').toBeGreaterThanOrEqual(1);
    const offenders = policies.filter((p) => (
      p.roles.includes('public') || p.roles.includes('anon')
      || !(p.roles.length === 1 && p.roles[0] === 'authenticated')
    ));
    expect(offenders, 'policies de expense_entries con roles PUBLIC/anon: ' + JSON.stringify(offenders)).toEqual([]);
    expect(policies.some((p) => p.policy === 'users manage own expense_entries')).toBe(true);
  });

  it('B no puede poner transfer_group_id en una fila de A (0 filas, la fila queda igual)', () => {
    expect(setupError, setupError).toBeNull();
    seedAsSuperuser(pg, `
      DELETE FROM public.expense_entries WHERE id = '${ENTRY_A}';
      ${insertEntrySql(ENTRY_A, U_A)}
    `);
    const before = lastPsqlField(pg.psql(`
      SELECT COALESCE(transfer_group_id::text, 'null') FROM public.expense_entries WHERE id = '${ENTRY_A}';
    `, PSQL_TUPLE));
    expect(before).toBe('null');

    runAsAuthenticated(pg, U_B, `
      UPDATE public.expense_entries SET transfer_group_id = '${GROUP}' WHERE id = '${ENTRY_A}';
    `);
    const after = lastPsqlField(pg.psql(`
      SELECT COALESCE(transfer_group_id::text, 'null') FROM public.expense_entries WHERE id = '${ENTRY_A}';
    `, PSQL_TUPLE));
    expect(after, 'el UPDATE cruzado no debe marcar la fila de A').toBe('null');
    expect(lastPsqlField(pg.psql(`SELECT COUNT(*)::int FROM public.expense_entries WHERE id = '${ENTRY_A}';`, PSQL_TUPLE))).toBe('1');
  });

  it('el dueño sí marca y deshace su grupo; INSERT con user_id ajeno sigue en 42501', () => {
    expect(setupError, setupError).toBeNull();
    seedAsSuperuser(pg, `
      DELETE FROM public.expense_entries WHERE id = '${ENTRY_A}';
      ${insertEntrySql(ENTRY_A, U_A)}
    `);
    runAsAuthenticated(pg, U_A, `
      UPDATE public.expense_entries SET transfer_group_id = '${GROUP}' WHERE id = '${ENTRY_A}';
    `);
    expect(lastPsqlField(pg.psql(`
      SELECT transfer_group_id::text FROM public.expense_entries WHERE id = '${ENTRY_A}';
    `, PSQL_TUPLE))).toBe(GROUP);

    runAsAuthenticated(pg, U_A, `
      UPDATE public.expense_entries SET transfer_group_id = NULL
      WHERE user_id = '${U_A}' AND transfer_group_id = '${GROUP}';
    `);
    expect(lastPsqlField(pg.psql(`
      SELECT COALESCE(transfer_group_id::text, 'null') FROM public.expense_entries WHERE id = '${ENTRY_A}';
    `, PSQL_TUPLE))).toBe('null');

    let err = null;
    try {
      runAsAuthenticatedExpectError(pg, U_B, insertEntrySql('dd111111-1111-4111-8111-111111111111', U_A));
    } catch (e) { err = e; }
    expect(err, 'INSERT cruzado debe denegarse').not.toBeNull();
    expect(isRlsPolicySqlState42501(err)).toBe(true);
  });
});
