/**
 * P1-4 test:pg — migración LOCAL
 * `supabase/migrations/20261112000100_expense_budgets_goals_currency.sql`
 *
 * Contrato (plan P1-4, §5 y §9). No implementa la migración: si el fichero
 * no existe, el fallo debe ser de producto (falta el SQL), no de entorno.
 *
 * Harness P0-2 (`mountGastosDatabase`). El fixture no trae
 * `user_preferences.preferred_currency` (columna anterior al folder de
 * migraciones en prod). El test la añade como precondición del backfill,
 * no como parte de 20261112000100.
 *
 * Defaults del plan:
 *  - savings_goals.currency: backfill a preferred ISO ([A-Z]{3}) o EUR;
 *    luego NOT NULL DEFAULT 'EUR'.
 *  - user_preferences.expense_budgets_currency: NULL = «sin moneda
 *    guardada» (se interpreta como la preferida). Backfill solo si hay
 *    mapa de presupuestos no vacío.
 *
 * GRANT P0-2 sobre estas tablas es a nivel de tabla (no por columna):
 * la columna nueva hereda el privilegio; este test lo constata y exige
 * que 20261112000100 no añada POLICY/GRANT/REVOKE/TRIGGER.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it as vitestIt, expect, beforeAll, afterAll } from 'vitest';
import {
  mountGastosDatabase,
  seedAsSuperuser,
  runAsAuthenticated,
  runAsAuthenticatedExpectError,
  isRlsPolicySqlState42501,
  lastPsqlField,
  snapshotPrivileges,
  policyRolesByTable,
  PSQL_TUPLE,
  PSQL_ERROR_VERBOSE,
  U_A,
  U_B,
  GOAL_A,
  GOAL_B,
} from '../../tools/gastos/gastosPgSetup.js';

const runPg = process.env.PG_TESTS === '1';
const describePg = runPg ? describe : describe.skip;

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const MIGRATION_REL = 'supabase/migrations/20261112000100_expense_budgets_goals_currency.sql';
const MIGRATION_ABS = path.join(ROOT, MIGRATION_REL);

const U_VALID = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
const U_MISSING = 'dddddddd-dddd-dddd-dddd-dddddddddddd';
const U_INVALID = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee';
const U_NO_BUDGET = 'ffffffff-ffff-ffff-ffff-ffffffffffff';
const GOAL_VALID = 'c0c33333-3333-3333-3333-333333333333';
const GOAL_MISSING = 'c0d44444-4444-4444-4444-444444444444';
const GOAL_INVALID = 'c0e55555-5555-5555-5555-555555555555';

function snapshotTriggers(pg, tables) {
  const list = tables.map((t) => `'${t}'`).join(', ');
  const raw = pg.psql(`
    SELECT c.relname || '|' || t.tgname || '|' || p.proname || '|' || t.tgtype
    FROM pg_trigger t
    JOIN pg_class c ON c.oid = t.tgrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace AND n.nspname = 'public'
    JOIN pg_proc p ON p.oid = t.tgfoid
    WHERE c.relname IN (${list})
      AND NOT t.tgisinternal
    ORDER BY c.relname, t.tgname, p.proname, t.tgtype;
  `, PSQL_TUPLE);
  return String(raw).split('\n').map((l) => l.trim()).filter(Boolean);
}

/** ACL por columna (attacl). Un GRANT de tabla no rellena attacl. */
function snapshotColumnGrants(pg, tables) {
  const list = tables.map((t) => `'${t}'`).join(', ');
  const raw = lastPsqlField(pg.psql(`
    SELECT COALESCE(string_agg(c.relname || '.' || a.attname, ',' ORDER BY 1), '')
    FROM pg_attribute a
    JOIN pg_class c ON c.oid = a.attrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace AND n.nspname = 'public'
    WHERE c.relname IN (${list})
      AND a.attnum > 0
      AND NOT a.attisdropped
      AND a.attacl IS NOT NULL;
  `, PSQL_TUPLE));
  return raw || '';
}

describePg('P1-4 migración 20261112000100 — moneda de presupuestos y metas', () => {
  let pg;
  let setupError = null;
  let beforePolicies;
  let beforePrivs;
  let beforeTriggers;
  let beforeColGrants;

  beforeAll(() => {
    const mounted = mountGastosDatabase({ applyFix: false, fixtureGrants: true });
    pg = mounted.pg;
    setupError = mounted.setupError;
    if (setupError || !pg) return;

    // Precondición del fixture (no es la migración P1-4).
    seedAsSuperuser(pg, `
      ALTER TABLE public.user_preferences
        ADD COLUMN IF NOT EXISTS preferred_currency text;
    `);

    seedAsSuperuser(pg, `
      INSERT INTO auth.users (id, email) VALUES
        ('${U_VALID}', 'valid@test.local'),
        ('${U_MISSING}', 'missing@test.local'),
        ('${U_INVALID}', 'invalid@test.local'),
        ('${U_NO_BUDGET}', 'nobudget@test.local')
      ON CONFLICT (id) DO NOTHING;

      INSERT INTO public.user_preferences (user_id, preferred_currency, expense_budgets) VALUES
        ('${U_VALID}', 'USD', '{"groceries": 100}'::jsonb),
        ('${U_MISSING}', NULL, '{"groceries": 80}'::jsonb),
        ('${U_INVALID}', 'EURO', '{"groceries": 70}'::jsonb),
        ('${U_NO_BUDGET}', 'GBP', NULL)
      ON CONFLICT (user_id) DO UPDATE SET
        preferred_currency = EXCLUDED.preferred_currency,
        expense_budgets = EXCLUDED.expense_budgets;

      INSERT INTO public.savings_goals (id, user_id, name, target_amount, target_date, start_date)
      VALUES
        ('${GOAL_VALID}', '${U_VALID}', 'Goal valid pref', 1000, '2027-12-31', '2026-01-01'),
        ('${GOAL_MISSING}', '${U_MISSING}', 'Goal missing pref', 1000, '2027-12-31', '2026-01-01'),
        ('${GOAL_INVALID}', '${U_INVALID}', 'Goal invalid pref', 1000, '2027-12-31', '2026-01-01')
      ON CONFLICT (id) DO UPDATE SET user_id = EXCLUDED.user_id;
    `);

    beforePolicies = policyRolesByTable(pg, ['savings_goals', 'user_preferences']);
    beforePrivs = snapshotPrivileges(pg, ['savings_goals', 'user_preferences']);
    beforeTriggers = snapshotTriggers(pg, ['savings_goals', 'user_preferences']);
    beforeColGrants = snapshotColumnGrants(pg, ['savings_goals', 'user_preferences']);
  });

  afterAll(() => {
    try { pg?.stop(); } catch { /* ignore */ }
  });

  function it(name, body) {
    vitestIt(name, () => {
      expect(process.env.PG_TESTS, 'PG_TESTS=1 required; no silent skips').toBe('1');
      expect(setupError, setupError || 'fixture setup OK').toBeNull();
      expect(pg, 'embedded Postgres fixture required').toBeTruthy();
      body();
    });
  }

  it('el SQL de 20261112000100 existe y no declara POLICY, GRANT, REVOKE ni TRIGGER', () => {
    expect(
      fs.existsSync(MIGRATION_ABS),
      `falta la migración de producto ${MIGRATION_REL} (P1-4, solo local)`,
    ).toBe(true);
    const sql = fs.readFileSync(MIGRATION_ABS, 'utf8');
    expect(sql, 'el fichero de migración no debe estar vacío').toMatch(/\bALTER\b|\bUPDATE\b|\bCHECK\b/i);
    expect(sql, 'la migración no debe crear policies').not.toMatch(/\bCREATE\s+POLICY\b/i);
    expect(sql, 'la migración no debe hacer GRANT').not.toMatch(/\bGRANT\b/i);
    expect(sql, 'la migración no debe hacer REVOKE').not.toMatch(/\bREVOKE\b/i);
    expect(sql, 'la migración no debe crear ni alterar triggers').not.toMatch(/\bCREATE\s+TRIGGER\b|\bDROP\s+TRIGGER\b|\bALTER\s+TRIGGER\b/i);
  });

  it('GRANT publicados de P0-2 sobre savings_goals y user_preferences son de tabla, no por columna', () => {
    // characterization: si hubiera GRANT por columna, parar y decidirlo con el owner.
    const p0_2 = path.join(ROOT, 'supabase/migrations/20261111000100_expense_ownership_rls_grants.sql');
    const sql = fs.readFileSync(p0_2, 'utf8');
    expect(sql, 'P0-2 no debe conceder columnas sueltas de estas tablas').not.toMatch(
      /GRANT\s+[^;]*\([^)]+\)\s+ON\s+TABLE\s+public\.(savings_goals|user_preferences)/i,
    );
    expect(sql).toMatch(/GRANT\s+SELECT,\s*INSERT,\s*UPDATE,\s*DELETE[\s\S]*savings_goals[\s\S]*user_preferences[\s\S]*TO authenticated/i);
    expect(
      beforeColGrants,
      `no debe haber ACL por columna (attacl) antes de P1-4 (visto: ${beforeColGrants})`,
    ).toBe('');
    expect(beforePrivs['savings_goals:authenticated:SELECT']).toBe(true);
    expect(beforePrivs['savings_goals:authenticated:INSERT']).toBe(true);
    expect(beforePrivs['savings_goals:authenticated:UPDATE']).toBe(true);
    expect(beforePrivs['user_preferences:authenticated:SELECT']).toBe(true);
    expect(beforePrivs['user_preferences:authenticated:UPDATE']).toBe(true);
  });

  it('aplica la migración: columnas, CHECK ISO 4217, backfill y RLS 42501 intacto', () => {
    expect(fs.existsSync(MIGRATION_ABS), `falta ${MIGRATION_REL}`).toBe(true);
    pg.psqlFile(MIGRATION_ABS);

    const goalCol = lastPsqlField(pg.psql(`
      SELECT is_nullable || '|' || column_default
      FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'savings_goals' AND column_name = 'currency';
    `, PSQL_TUPLE));
    expect(goalCol, 'savings_goals.currency debe existir, NOT NULL y DEFAULT EUR').toMatch(/^NO\|.*EUR/i);

    const budCol = lastPsqlField(pg.psql(`
      SELECT is_nullable
      FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'user_preferences' AND column_name = 'expense_budgets_currency';
    `, PSQL_TUPLE));
    expect(budCol, 'expense_budgets_currency debe existir y ser nullable').toBe('YES');

    const goalCheck = lastPsqlField(pg.psql(`
      SELECT conname
      FROM pg_constraint
      WHERE conrelid = 'public.savings_goals'::regclass
        AND conname = 'savings_goals_currency_iso';
    `, PSQL_TUPLE));
    expect(goalCheck).toBe('savings_goals_currency_iso');

    // Backfill metas
    expect(lastPsqlField(pg.psql(`SELECT currency FROM public.savings_goals WHERE id = '${GOAL_VALID}';`, PSQL_TUPLE))).toBe('USD');
    expect(lastPsqlField(pg.psql(`SELECT currency FROM public.savings_goals WHERE id = '${GOAL_MISSING}';`, PSQL_TUPLE))).toBe('EUR');
    expect(lastPsqlField(pg.psql(`SELECT currency FROM public.savings_goals WHERE id = '${GOAL_INVALID}';`, PSQL_TUPLE))).toBe('EUR');
    // Fixtures P0-2 (U_A/U_B) sin preferred → EUR
    expect(lastPsqlField(pg.psql(`SELECT currency FROM public.savings_goals WHERE id = '${GOAL_A}';`, PSQL_TUPLE))).toBe('EUR');
    expect(lastPsqlField(pg.psql(`SELECT currency FROM public.savings_goals WHERE id = '${GOAL_B}';`, PSQL_TUPLE))).toBe('EUR');

    // Backfill presupuestos
    expect(lastPsqlField(pg.psql(`SELECT expense_budgets_currency FROM public.user_preferences WHERE user_id = '${U_VALID}';`, PSQL_TUPLE))).toBe('USD');
    expect(lastPsqlField(pg.psql(`SELECT expense_budgets_currency FROM public.user_preferences WHERE user_id = '${U_MISSING}';`, PSQL_TUPLE))).toBe('EUR');
    expect(lastPsqlField(pg.psql(`SELECT expense_budgets_currency FROM public.user_preferences WHERE user_id = '${U_INVALID}';`, PSQL_TUPLE))).toBe('EUR');
    const noBudget = lastPsqlField(pg.psql(`SELECT expense_budgets_currency FROM public.user_preferences WHERE user_id = '${U_NO_BUDGET}';`, PSQL_TUPLE));
    expect(noBudget === '' || noBudget === null || noBudget === 'NULL', `sin presupuestos debe quedar NULL (visto: ${noBudget})`).toBe(true);

    // CHECK: 'eur', 'EURO', '' rechazados; NULL solo en expense_budgets_currency
    const rejectGoal = (value) => {
      let err = null;
      try {
        runAsAuthenticatedExpectError(pg, U_VALID, `
          UPDATE public.savings_goals SET currency = ${value} WHERE id = '${GOAL_VALID}';
        `);
      } catch (e) { err = e; }
      expect(err, `savings_goals.currency=${value} debía rechazarse`).not.toBeNull();
      const msg = `${err?.stderr || ''}${err?.message || ''}`;
      expect(msg, `CHECK debe ser SQLSTATE 23514, no 42501: ${msg}`).toMatch(/23514|check constraint/i);
    };
    rejectGoal("'eur'");
    rejectGoal("'EURO'");
    rejectGoal("''");

    const rejectBudget = (value) => {
      const err = (() => {
        try {
          seedAsSuperuser(pg, `
            UPDATE public.user_preferences
               SET expense_budgets_currency = ${value}
             WHERE user_id = '${U_VALID}';
          `, PSQL_ERROR_VERBOSE);
          return null;
        } catch (e) {
          return e;
        }
      })();
      expect(err, `expense_budgets_currency=${value} debía rechazarse`).not.toBeNull();
      const msg = `${err?.stderr || ''}${err?.message || ''}`;
      expect(msg, `CHECK debe ser SQLSTATE 23514: ${msg}`).toMatch(/23514|check constraint/i);
    };
    rejectBudget("'eur'");
    rejectBudget("'EURO'");
    rejectBudget("''");

    seedAsSuperuser(pg, `
      UPDATE public.user_preferences
         SET expense_budgets_currency = NULL
       WHERE user_id = '${U_VALID}';
    `);
    expect(lastPsqlField(pg.psql(`SELECT expense_budgets_currency IS NULL FROM public.user_preferences WHERE user_id = '${U_VALID}';`, PSQL_TUPLE))).toBe('t');
    // Restaura el valor backfilleado para no interferir con idempotencia
    seedAsSuperuser(pg, `
      UPDATE public.user_preferences
         SET expense_budgets_currency = 'USD'
       WHERE user_id = '${U_VALID}';
    `);

    // RLS: un UPDATE de la meta de A como B es un no-op de 0 filas (no lanza
    // 42501). Misma pauta que tools/gastos/gastosP0Security.pg.test.js.
    const updated = runAsAuthenticated(pg, U_B, `
      UPDATE public.savings_goals SET currency = 'GBP' WHERE id = '${GOAL_A}';
      SELECT currency FROM public.savings_goals WHERE id = '${GOAL_A}';
    `);
    expect(updated === '0' || updated === '', 'UPDATE cruzado debe afectar 0 filas').toBe(true);
    expect(lastPsqlField(pg.psql(`SELECT currency FROM public.savings_goals WHERE id = '${GOAL_A}';`, PSQL_TUPLE))).toBe('EUR');

    // 42501 sí se produce en un INSERT con user_id ajeno (política P0-2).
    let insertErr = null;
    try {
      runAsAuthenticatedExpectError(pg, U_B, `
        INSERT INTO public.savings_goals (user_id, name, target_amount, target_date)
        VALUES ('${U_A}', 'hijack', 10, '2027-01-01');
      `);
    } catch (e) { insertErr = e; }
    expect(insertErr, 'INSERT con user_id ajeno debe denegarse').not.toBeNull();
    expect(
      isRlsPolicySqlState42501(insertErr),
      `INSERT ajeno debe ser SQLSTATE 42501: ${insertErr?.stderr || insertErr?.message}`,
    ).toBe(true);

    // FK cruzada: proyecto de B apuntando a la meta de A (disparador P0-2).
    let fkErr = null;
    try {
      runAsAuthenticatedExpectError(pg, U_B, `
        INSERT INTO public.expense_projects (user_id, name, goal_id)
        VALUES ('${U_B}', 'cross-fk', '${GOAL_A}');
      `);
    } catch (e) { fkErr = e; }
    expect(fkErr, 'INSERT de proyecto con goal_id ajeno debe denegarse').not.toBeNull();
    expect(
      isRlsPolicySqlState42501(fkErr),
      `FK cruzada debe ser SQLSTATE 42501: ${fkErr?.stderr || fkErr?.message}`,
    ).toBe(true);
  });

  it('reaplicar es idempotente: USD se conserva, 0 filas tocadas y sin constraints duplicados', () => {
    expect(fs.existsSync(MIGRATION_ABS), `falta ${MIGRATION_REL}`).toBe(true);
    seedAsSuperuser(pg, `
      UPDATE public.savings_goals SET currency = 'USD' WHERE id = '${GOAL_VALID}';
    `);
    const goalsBefore = lastPsqlField(pg.psql(`
      SELECT COUNT(*) FROM public.savings_goals WHERE currency IS DISTINCT FROM 'USD' AND id = '${GOAL_VALID}';
    `, PSQL_TUPLE));
    expect(goalsBefore).toBe('0');

    const countIsoBefore = lastPsqlField(pg.psql(`
      SELECT COUNT(*) FROM pg_constraint
      WHERE conrelid = 'public.savings_goals'::regclass AND conname = 'savings_goals_currency_iso';
    `, PSQL_TUPLE));

    pg.psqlFile(MIGRATION_ABS);

    expect(lastPsqlField(pg.psql(`SELECT currency FROM public.savings_goals WHERE id = '${GOAL_VALID}';`, PSQL_TUPLE))).toBe('USD');
    expect(lastPsqlField(pg.psql(`
      SELECT COUNT(*) FROM pg_constraint
      WHERE conrelid = 'public.savings_goals'::regclass AND conname = 'savings_goals_currency_iso';
    `, PSQL_TUPLE))).toBe(countIsoBefore);

    // Segunda pasada: el backfill no debe reescribir filas ya pobladas.
    const stillUsd = lastPsqlField(pg.psql(`
      SELECT COUNT(*) FROM public.savings_goals WHERE currency = 'USD' AND id = '${GOAL_VALID}';
    `, PSQL_TUPLE));
    expect(stillUsd).toBe('1');
  });

  it('pg_policies, privilegios y pg_trigger de ambas tablas coinciden antes y después', () => {
    expect(fs.existsSync(MIGRATION_ABS), `falta ${MIGRATION_REL}`).toBe(true);
    const afterPolicies = policyRolesByTable(pg, ['savings_goals', 'user_preferences']);
    const afterPrivs = snapshotPrivileges(pg, ['savings_goals', 'user_preferences']);
    const afterTriggers = snapshotTriggers(pg, ['savings_goals', 'user_preferences']);
    const afterColGrants = snapshotColumnGrants(pg, ['savings_goals', 'user_preferences']);
    expect(afterPolicies).toEqual(beforePolicies);
    expect(afterPrivs).toEqual(beforePrivs);
    expect(afterTriggers).toEqual(beforeTriggers);
    expect(afterColGrants).toEqual(beforeColGrants);
  });
});
