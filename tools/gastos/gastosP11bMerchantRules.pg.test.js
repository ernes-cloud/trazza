/**
 * P1-1b test:pg — esquema y RLS de public.merchant_rules.
 *
 * Migración de producto (solo local, idempotente, no para producción):
 *   supabase/migrations/20261113000100_merchant_rules.sql
 *
 * Esta migración NO entra sola en listGastosMigrationFilenames mientras
 * isGastosMigrationFilename no reconozca "merchant_rules" (el predicado
 * actual exige expense|savings_goals|… o "expense_"). El test la aplica
 * explícitamente con pg.psqlFile tras mountGastosDatabase. No se modifica
 * gastosPgSetup.js aquí (eso es producto/harness). No se escribe el SQL.
 *
 * Contrato:
 *   - tabla public.merchant_rules:
 *       id uuid PK default gen_random_uuid()
 *       user_id uuid NOT NULL → auth.users ON DELETE CASCADE
 *       entry_type text CHECK (expense|income)
 *       match_type text CHECK (contains|exact) DEFAULT contains
 *       pattern text CHECK length 2–80
 *       category text CHECK length 1–60
 *       active boolean NOT NULL DEFAULT true
 *       created_at, updated_at timestamptz
 *   - UNIQUE (user_id, entry_type, match_type, pattern)
 *   - ENABLE ROW LEVEL SECURITY
 *   - 4 policies TO authenticated con (select auth.uid()) = user_id
 *     (USING y WITH CHECK), creadas en DO $$ IF NOT EXISTS
 *   - REVOKE ALL FROM anon, public
 *   - GRANT SELECT, INSERT, UPDATE, DELETE TO authenticated (sin anon)
 *   - trigger updated_at con función SET search_path = ''
 *   - aplicar dos veces no error (idempotente)
 *   - INSERT autenticado con user_id ajeno → 42501
 *   - UPDATE y DELETE cruzados → 0 filas, la fila queda igual (no 42501)
 *   - el dueño no cede la fila: UPDATE user_id = U_B → 42501 o 0 filas, user_id intacto
 *   - anon SELECT/INSERT → 42501 (o denegación de privilegio)
 *   - B no ve las reglas de A
 *   - CHECK rechaza valores inválidos; UNIQUE rechaza duplicados (23505)
 *
 * Fixtures sintéticos. runAsAuthenticated, PG embebido local. Sin PII.
 * Fuera de alcance: 20261113000200 (P1-1c).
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
  runAsAnonExpectError,
  isRlsPolicySqlState42501,
  isTablePrivilegeDenied,
  lastPsqlField,
  PSQL_TUPLE,
  PSQL_ERROR_VERBOSE,
  snapshotPrivileges,
  policyRolesByTable,
  U_A,
  U_B,
} from './gastosPgSetup.js';

const runPg = process.env.PG_TESTS === '1';
const describePg = runPg ? describe : describe.skip;

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const MIGRATION_REL = 'supabase/migrations/20261113000100_merchant_rules.sql';
const MIGRATION_ABS = path.join(ROOT, MIGRATION_REL);

const RULE_A = 'aa111111-1111-4111-8111-111111111111';
const RULE_A2 = 'aa222222-2222-4222-8222-222222222222';

function insertRuleSql(id, userId, over = {}) {
  const {
    entryType = 'expense',
    matchType = 'contains',
    pattern = 'comercio alfa',
    category = 'leisure',
    active = true,
  } = over;
  return `
    INSERT INTO public.merchant_rules
      (id, user_id, entry_type, match_type, pattern, category, active)
    VALUES
      ('${id}', '${userId}', '${entryType}', '${matchType}', '${pattern}', '${category}', ${active});
  `;
}

function denyOr42501(err) {
  return isRlsPolicySqlState42501(err) || isTablePrivilegeDenied(err);
}

describePg('P1-1b merchant_rules esquema, RLS y GRANT', () => {
  let pg;
  let setupError = null;
  let applied = false;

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
      applied = true;
    } catch (e) {
      setupError = `la migración no es idempotente o no aplica: ${e.message || e}`;
    }
  });

  afterAll(() => {
    pg?.stop?.();
  });

  it('existe supabase/migrations/20261113000100_merchant_rules.sql y aplica dos veces', () => {
    expect(
      fs.existsSync(MIGRATION_ABS),
      `falta la migración de producto ${MIGRATION_REL} (P1-1b, solo local)`,
    ).toBe(true);
    expect(setupError, setupError).toBeNull();
    expect(applied, 'psqlFile debe aplicar la migración dos veces sin error').toBe(true);
  });

  it('el SQL declara RLS, policies TO authenticated, GRANT sin anon y search_path vacío en el trigger', () => {
    expect(fs.existsSync(MIGRATION_ABS), `falta ${MIGRATION_REL}`).toBe(true);
    const sql = fs.readFileSync(MIGRATION_ABS, 'utf8');
    expect(sql, 'el fichero de migración no debe estar vacío').toMatch(/merchant_rules/);
    expect(sql).toMatch(/ENABLE\s+ROW\s+LEVEL\s+SECURITY/i);
    expect(sql).toMatch(/CREATE\s+POLICY/i);
    expect(sql).toMatch(/TO\s+authenticated/i);
    expect(sql).toMatch(/REVOKE\s+ALL/i);
    expect(sql).toMatch(/GRANT\s+SELECT\s*,\s*INSERT\s*,\s*UPDATE\s*,\s*DELETE/i);
    expect(sql).not.toMatch(/GRANT\s+[^;]*\bTO\s+anon\b/i);
    expect(sql).toMatch(/SET\s+search_path\s*=\s*''/i);
  });

  it('columnas, CHECKs, UNIQUE (user_id, entry_type, match_type, pattern) y trigger updated_at', () => {
    expect(setupError, setupError).toBeNull();
    const cols = lastPsqlField(pg.psql(`
      SELECT string_agg(column_name, ',' ORDER BY column_name)
      FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'merchant_rules';
    `, PSQL_TUPLE));
    for (const col of ['id', 'user_id', 'entry_type', 'match_type', 'pattern', 'category', 'active', 'created_at', 'updated_at']) {
      expect(cols, `falta la columna ${col}`).toMatch(new RegExp(`(?:^|,)${col}(?:,|$)`));
    }
    const unique = lastPsqlField(pg.psql(`
      SELECT c.conname
      FROM pg_constraint c
      JOIN pg_class t ON t.oid = c.conrelid
      JOIN pg_namespace n ON n.oid = t.relnamespace
      WHERE n.nspname = 'public' AND t.relname = 'merchant_rules'
        AND c.contype = 'u'
        AND (
          SELECT string_agg(att.attname, ',' ORDER BY u.ord)
          FROM unnest(c.conkey) WITH ORDINALITY AS u(attnum, ord)
          JOIN pg_attribute att ON att.attrelid = t.oid AND att.attnum = u.attnum
        ) = 'user_id,entry_type,match_type,pattern'
      LIMIT 1;
    `, PSQL_TUPLE));
    expect(unique, 'falta UNIQUE (user_id, entry_type, match_type, pattern)').toBeTruthy();

    const rls = lastPsqlField(pg.psql(`
      SELECT c.relrowsecurity::text
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relname = 'merchant_rules';
    `, PSQL_TUPLE));
    expect(rls).toBe('true');

    const triggerFn = lastPsqlField(pg.psql(`
      SELECT p.prosecdef::text || '|' || coalesce(p.proconfig::text, '')
      FROM pg_trigger tr
      JOIN pg_class c ON c.oid = tr.tgrelid
      JOIN pg_namespace n ON n.oid = c.relnamespace
      JOIN pg_proc p ON p.oid = tr.tgfoid
      WHERE n.nspname = 'public' AND c.relname = 'merchant_rules'
        AND (tr.tgname ILIKE '%updated_at%' OR p.proname ILIKE '%updated_at%')
      LIMIT 1;
    `, PSQL_TUPLE));
    expect(triggerFn, 'hace falta un trigger updated_at').toBeTruthy();
    expect(triggerFn, 'la función del trigger debe fijar search_path vacío').toMatch(/search_path=/);
  });

  it('GRANT: authenticated tiene SELECT/INSERT/UPDATE/DELETE; anon no tiene ninguno', () => {
    expect(setupError, setupError).toBeNull();
    const privs = snapshotPrivileges(pg, ['merchant_rules']);
    for (const priv of ['SELECT', 'INSERT', 'UPDATE', 'DELETE']) {
      expect(privs[`merchant_rules:authenticated:${priv}`], `authenticated debe tener ${priv}`).toBe(true);
      expect(privs[`merchant_rules:anon:${priv}`], `anon no debe tener ${priv}`).toBe(false);
    }
  });

  it('las policies de merchant_rules son solo TO authenticated', () => {
    expect(setupError, setupError).toBeNull();
    const policies = policyRolesByTable(pg, ['merchant_rules']);
    expect(policies.length, 'debe haber policies (SELECT/INSERT/UPDATE/DELETE)').toBeGreaterThanOrEqual(4);
    const offenders = policies.filter((p) => (
      p.roles.includes('public') || p.roles.includes('anon')
      || !(p.roles.length === 1 && p.roles[0] === 'authenticated')
    ));
    expect(offenders, 'policies con roles PUBLIC/anon: ' + JSON.stringify(offenders)).toEqual([]);
  });

  it('INSERT autenticado con user_id ajeno → 42501; el dueño sí inserta', () => {
    expect(setupError, setupError).toBeNull();
    seedAsSuperuser(pg, `DELETE FROM public.merchant_rules WHERE id IN ('${RULE_A}', '${RULE_A2}');`);
    const own = runAsAuthenticated(pg, U_A, insertRuleSql(RULE_A, U_A) + ' SELECT COUNT(*)::int FROM public.merchant_rules WHERE id = \'' + RULE_A + '\';');
    expect(own).toBe('1');

    let err = null;
    try {
      runAsAuthenticatedExpectError(pg, U_B, insertRuleSql(RULE_A2, U_A, { pattern: 'persona uno' }));
    } catch (e) { err = e; }
    expect(err, 'INSERT cruzado debe denegarse').not.toBeNull();
    expect(isRlsPolicySqlState42501(err), `INSERT cruzado debe ser 42501, no ${err?.stderr || err?.message}`).toBe(true);
    const sneaked = lastPsqlField(pg.psql(`SELECT COUNT(*)::int FROM public.merchant_rules WHERE id = '${RULE_A2}';`, PSQL_TUPLE));
    expect(sneaked).toBe('0');
  });

  it('UPDATE y DELETE cruzados → 0 filas y la fila queda igual; B no ve las de A', () => {
    expect(setupError, setupError).toBeNull();
    seedAsSuperuser(pg, `
      DELETE FROM public.merchant_rules WHERE id = '${RULE_A}';
      ${insertRuleSql(RULE_A, U_A)}
    `);
    const before = lastPsqlField(pg.psql(`
      SELECT category || '|' || pattern || '|' || active::text
      FROM public.merchant_rules WHERE id = '${RULE_A}';
    `, PSQL_TUPLE));
    expect(before).toBe('leisure|comercio alfa|true');

    // Bajo RLS el SELECT de B sobre la fila de A es 0; la prueba de
    // no-mutación se hace como superusuario después del UPDATE/DELETE.
    runAsAuthenticated(pg, U_B, `
      UPDATE public.merchant_rules SET category = 'travel', pattern = 'persona uno' WHERE id = '${RULE_A}';
    `);
    runAsAuthenticated(pg, U_B, `
      DELETE FROM public.merchant_rules WHERE id = '${RULE_A}';
    `);

    const after = lastPsqlField(pg.psql(`
      SELECT category || '|' || pattern || '|' || active::text
      FROM public.merchant_rules WHERE id = '${RULE_A}';
    `, PSQL_TUPLE));
    expect(after, 'el UPDATE/DELETE cruzado no debe alterar la fila').toBe(before);
    expect(lastPsqlField(pg.psql(`SELECT COUNT(*)::int FROM public.merchant_rules WHERE id = '${RULE_A}';`, PSQL_TUPLE))).toBe('1');

    const seenByB = runAsAuthenticated(pg, U_B, `SELECT COUNT(*)::int FROM public.merchant_rules WHERE user_id = '${U_A}';`);
    expect(seenByB).toBe('0');
    const seenByA = runAsAuthenticated(pg, U_A, `SELECT COUNT(*)::int FROM public.merchant_rules WHERE id = '${RULE_A}';`);
    expect(seenByA).toBe('1');
  });

  it('anon no lee ni escribe merchant_rules (42501 o privilegio denegado)', () => {
    expect(setupError, setupError).toBeNull();
    let sel = null;
    try { runAsAnonExpectError(pg, 'SELECT COUNT(*)::int FROM public.merchant_rules;'); } catch (e) { sel = e; }
    expect(sel, 'anon SELECT debe denegarse').not.toBeNull();
    expect(denyOr42501(sel), `anon SELECT debe denegarse: ${sel?.stderr || sel?.message}`).toBe(true);
    let ins = null;
    try { runAsAnonExpectError(pg, insertRuleSql(RULE_A2, U_A, { pattern: 'persona uno' })); } catch (e) { ins = e; }
    expect(ins, 'anon INSERT debe denegarse').not.toBeNull();
    expect(denyOr42501(ins), `anon INSERT debe denegarse: ${ins?.stderr || ins?.message}`).toBe(true);
  });

  it('CHECK rechaza pattern/category/entry_type/match_type inválidos; UNIQUE lanza 23505', () => {
    expect(setupError, setupError).toBeNull();
    seedAsSuperuser(pg, `DELETE FROM public.merchant_rules WHERE id IN ('${RULE_A}', '${RULE_A2}');`);

    const badCases = [
      insertRuleSql(RULE_A, U_A, { pattern: 'x' }),
      insertRuleSql(RULE_A, U_A, { category: '' }),
      insertRuleSql(RULE_A, U_A, { entryType: 'transfer' }),
      insertRuleSql(RULE_A, U_A, { matchType: 'regex' }),
    ];
    for (const sql of badCases) {
      let err = null;
      try {
        seedAsSuperuser(pg, sql, PSQL_ERROR_VERBOSE);
      } catch (e) { err = e; }
      const text = `${err?.stderr || ''} ${err?.message || ''}`;
      expect(text, `CHECK esperado, obtuve: ${text}`).toMatch(/23514|check constraint/i);
    }

    seedAsSuperuser(pg, insertRuleSql(RULE_A, U_A));
    let dup = null;
    try {
      seedAsSuperuser(pg, insertRuleSql(RULE_A2, U_A), PSQL_ERROR_VERBOSE);
    } catch (e) { dup = e; }
    const dupText = `${dup?.stderr || ''} ${dup?.message || ''}`;
    expect(dupText, `UNIQUE 23505 esperado, obtuve: ${dupText}`).toMatch(/23505|unique constraint/i);
    const count = lastPsqlField(pg.psql(`SELECT COUNT(*)::int FROM public.merchant_rules WHERE user_id = '${U_A}' AND pattern = 'comercio alfa';`, PSQL_TUPLE));
    expect(count).toBe('1');
  });

  it('el dueño no puede ceder la fila: UPDATE user_id = U_B → 42501 o 0 filas, user_id intacto', () => {
    expect(setupError, setupError).toBeNull();
    seedAsSuperuser(pg, `
      DELETE FROM public.merchant_rules WHERE id = '${RULE_A}';
      ${insertRuleSql(RULE_A, U_A)}
    `);

    let err = null;
    try {
      // VERBOSITY=verbose para que el 42501 de WITH CHECK aparezca en el error.
      runAsAuthenticatedExpectError(pg, U_A, `
        UPDATE public.merchant_rules SET user_id = '${U_B}' WHERE id = '${RULE_A}';
      `);
    } catch (e) { err = e; }

    if (err) {
      expect(
        isRlsPolicySqlState42501(err),
        `ceder user_id debe ser 42501 o 0 filas, no ${err?.stderr || err?.message}`,
      ).toBe(true);
    }

    const owner = lastPsqlField(pg.psql(`
      SELECT user_id::text FROM public.merchant_rules WHERE id = '${RULE_A}';
    `, PSQL_TUPLE));
    expect(owner, 'el user_id de la fila debe seguir siendo el del dueño').toBe(U_A);
    const sneaked = lastPsqlField(pg.psql(`
      SELECT COUNT(*)::int FROM public.merchant_rules WHERE id = '${RULE_A}' AND user_id = '${U_B}';
    `, PSQL_TUPLE));
    expect(sneaked).toBe('0');
  });

  it('el trigger actualiza updated_at al editar una regla propia', () => {
    expect(setupError, setupError).toBeNull();
    seedAsSuperuser(pg, `
      DELETE FROM public.merchant_rules WHERE id = '${RULE_A}';
      ${insertRuleSql(RULE_A, U_A)}
    `);
    const before = lastPsqlField(pg.psql(`SELECT updated_at::text FROM public.merchant_rules WHERE id = '${RULE_A}';`, PSQL_TUPLE));
    runAsAuthenticated(pg, U_A, `
      UPDATE public.merchant_rules SET category = 'travel' WHERE id = '${RULE_A}';
    `);
    const after = lastPsqlField(pg.psql(`
      SELECT (updated_at > created_at)::text || '|' || category
      FROM public.merchant_rules WHERE id = '${RULE_A}';
    `, PSQL_TUPLE));
    expect(after).toMatch(/^true\|travel$/);
    expect(before, 'updated_at previo debe existir').toBeTruthy();
  });
});
