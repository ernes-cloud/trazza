/**
 * El opt-in user_preferences.expenses_enabled sigue mandando: la puerta
 * única (ExpensesFeatureContext) hace AND de isExpensesFeatureAllowed y
 * prefEnabled, y prefEnabled se toma de preferences.expenses_enabled.
 * Settings no fuerza el opt-in a true; el interruptor solo existe si
 * expensesAllowed, y escribe expenses_enabled.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CONTEXT = path.join(ROOT, 'src/contexts/ExpensesFeatureContext.jsx');
const SETTINGS = path.join(ROOT, 'src/pages/SettingsPage.jsx');

describe('ExpensesFeatureContext — opt-in expenses_enabled', () => {
  it('expensesEnabled es el AND de allowed y prefEnabled', () => {
    const src = fs.readFileSync(CONTEXT, 'utf8');
    expect(src, 'tiene que consultar isExpensesFeatureAllowed(userEmail)').toMatch(
      /isExpensesFeatureAllowed\(\s*userEmail\s*\)/,
    );
    expect(
      src,
      'prefEnabled tiene que leerse de preferences.expenses_enabled',
    ).toMatch(/preferences\.expenses_enabled/);
    expect(
      src,
      'el value del provider tiene que hacer expensesEnabled: allowed && prefEnabled (el opt-in sigue mandando)',
    ).toMatch(/expensesEnabled:\s*allowed\s*&&\s*prefEnabled/);
  });

  it('Settings no fuerza expenses_enabled y el interruptor escribe el opt-in', () => {
    const src = fs.readFileSync(SETTINGS, 'utf8');
    expect(src, 'el interruptor solo se ofrece si expensesAllowed').toMatch(/expensesAllowed\s*&&/);
    expect(
      src,
      'el interruptor tiene que escribir expenses_enabled, no forzar true',
    ).toMatch(/updateField\(\s*['"]expenses_enabled['"]\s*,\s*!settings\.expenses_enabled\s*\)/);
    expect(src.includes("updateField('expenses_enabled', true)") || src.includes('updateField("expenses_enabled", true)')).toBe(false);
  });
});
