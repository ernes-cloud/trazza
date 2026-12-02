/**
 * P1-1b — sección i18n merchant_rules en es.app.json y en.app.json
 * (el árbol real parte el i18n; el plan aún cita es.json/en.json).
 * Misma forma de claves en ambos idiomas; textos no vacíos.
 */
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';

const localesDir = new URL('./locales/', import.meta.url);

const REQUIRED = [
  'title',
  'open',
  'create',
  'edit',
  'save',
  'delete',
  'confirm_delete',
  'pattern',
  'pattern_hint',
  'match_type',
  'match_contains',
  'match_exact',
  'category',
  'entry_type',
  'expense',
  'income',
  'active',
  'empty',
];

function load(name) {
  const file = fileURLToPath(new URL(`${name}.json`, localesDir));
  if (!existsSync(file)) {
    throw new Error(`falta src/i18n/locales/${name}.json`);
  }
  return JSON.parse(readFileSync(file, 'utf8'));
}

describe('P1-1b i18n merchant_rules es/en', () => {
  it('es.app.json y en.app.json declaran las mismas claves merchant_rules, no vacías', () => {
    const es = load('es.app');
    const en = load('en.app');
    expect(es.merchant_rules, 'falta la sección merchant_rules en es.app.json').toBeTruthy();
    expect(en.merchant_rules, 'falta la sección merchant_rules en en.app.json').toBeTruthy();
    const esKeys = Object.keys(es.merchant_rules).sort();
    const enKeys = Object.keys(en.merchant_rules).sort();
    expect(esKeys, 'paridad de claves merchant_rules es/en').toEqual(enKeys);
    for (const key of REQUIRED) {
      expect(es.merchant_rules[key], `falta merchant_rules.${key} en es`).toEqual(expect.any(String));
      expect(String(es.merchant_rules[key]).trim().length, `merchant_rules.${key} es vacío`).toBeGreaterThan(0);
      expect(en.merchant_rules[key], `falta merchant_rules.${key} en en`).toEqual(expect.any(String));
      expect(String(en.merchant_rules[key]).trim().length, `merchant_rules.${key} en vacío`).toBeGreaterThan(0);
    }
  });
});
