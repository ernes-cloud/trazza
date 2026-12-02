/**
 * P1-1c — la migración 20261113000200_expense_entries_transfer_group.sql
 * debe existir y entrar en listGastosMigrationFilenames.
 *
 * El predicado actual YA reconoce "expense_entries" (a diferencia de
 * merchant_rules). Este test no altera gastosPgSetup.js.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { isGastosMigrationFilename, listGastosMigrationFilenames } from './gastosPgSetup.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const FILE = '20261113000200_expense_entries_transfer_group.sql';

describe('P1-1c descubrimiento de la migración transfer_group_id', () => {
  it('isGastosMigrationFilename acepta 20261113000200_expense_entries_transfer_group.sql', () => {
    expect(isGastosMigrationFilename(FILE)).toBe(true);
  });

  it('el fichero existe y listGastosMigrationFilenames lo incluye', () => {
    expect(
      fs.existsSync(path.join(ROOT, 'supabase/migrations', FILE)),
      `falta supabase/migrations/${FILE}`,
    ).toBe(true);
    expect(listGastosMigrationFilenames()).toContain(FILE);
  });
});
