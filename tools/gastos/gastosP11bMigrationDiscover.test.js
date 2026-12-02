/**
 * P1-1b — la migración 20261113000100_merchant_rules.sql debe entrar
 * en el descubrimiento del harness (hoy isGastosMigrationFilename no
 * reconoce "merchant_rules"). Sin este cambio, mountGastosDatabase no
 * la aplicaría ni siquiera cuando el fichero exista.
 *
 * Este test no escribe el SQL ni altera gastosPgSetup.js (producto).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { isGastosMigrationFilename, listGastosMigrationFilenames } from './gastosPgSetup.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const FILE = '20261113000100_merchant_rules.sql';

describe('P1-1b descubrimiento de la migración merchant_rules', () => {
  it('isGastosMigrationFilename acepta 20261113000100_merchant_rules.sql', () => {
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
