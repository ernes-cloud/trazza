/**
 * P1-1c — i18n es/en para traspasos.
 * Árbol real: es.app.json / en.app.json (el plan aún cita es.json/en.json).
 */
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';

const localesDir = new URL('./locales/', import.meta.url);

const REQUIRED = [
  'expenses.transfer_badge',
  'expenses.transfer_undo',
  'bank_import.transfer_between_accounts',
  'bank_import.transfer_review',
  'bank_import.transfer_not_a_transfer',
  'bank_import.transfer_mark_error',
  'bank_import.transfer_pick_placeholder',
  'bank_import.transfer_pick_option',
];

function load(name) {
  const file = fileURLToPath(new URL(`${name}.json`, localesDir));
  if (!existsSync(file)) throw new Error(`falta src/i18n/locales/${name}.json`);
  return JSON.parse(readFileSync(file, 'utf8'));
}

function get(obj, path) {
  return path.split('.').reduce((o, k) => o?.[k], obj);
}

describe('P1-1c i18n traspasos es/en', () => {
  it('claves de insignia, deshacer, preview y revisar existen en es y en, no vacías', () => {
    const es = load('es.app');
    const en = load('en.app');
    for (const key of REQUIRED) {
      const esVal = get(es, key);
      const enVal = get(en, key);
      expect(esVal, `falta ${key} en es.app.json`).toEqual(expect.any(String));
      expect(String(esVal).trim().length, `${key} es vacío`).toBeGreaterThan(0);
      expect(enVal, `falta ${key} en en.app.json`).toEqual(expect.any(String));
      expect(String(enVal).trim().length, `${key} en vacío`).toBeGreaterThan(0);
    }
    const esPick = Object.keys(es.bank_import || {}).filter((k) => k.startsWith('transfer_')).sort();
    const enPick = Object.keys(en.bank_import || {}).filter((k) => k.startsWith('transfer_')).sort();
    expect(esPick, 'paridad bank_import.transfer_* es/en').toEqual(enPick);
    expect(esPick.some((k) => k.startsWith('transfer_pick_')), 'faltan claves transfer_pick_*').toBe(true);
  });
});
