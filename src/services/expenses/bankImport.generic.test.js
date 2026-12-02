/**
 * P1-1a — dedupe del CSV genérico sobre el mapper existente.
 *
 * El primer segmento de la clave es `csv:<slug de la etiqueta de cuenta>`;
 * la etiqueta es obligatoria. Misma clave y mismo multiset que hoy
 * (buildImportKey con ordinal).
 *
 * Firmas adicionales (producto P1-1a, aún no existen):
 *   csvBankSlug(accountLabel) → `csv:<slug>`
 *   requireAccountLabel(accountLabel) → string (lanza si falta)
 *   mappingStorageKey(headers) → string (solo nombres de columna)
 *   importKeyStaysOnManualEdit(row, patch) — import_key no se recalcula
 *   retryPlanAfterUniqueViolation({ error, reloadKeys, rebuildPlan })
 *
 * Fixtures sintéticos: Comercio Alfa, Persona Uno.
 */
import { describe, it, expect } from 'vitest';
import { classifyStatement } from './bankNoiseClassifier';
import { buildImportKey, buildBankImportPlan } from './bankImportMapper';

const mv = (over = {}) => ({
  date: '2026-03-15',
  bookedDate: '2026-03-15',
  concept: 'Pago',
  detail: '',
  merchant: 'Comercio Alfa',
  reference: null,
  kind: 'other',
  amount: -12.5,
  fee: 0,
  currency: 'EUR',
  balance: null,
  account: 'Cuenta Corriente',
  source: 'generic',
  raw: '',
  ...over,
});

async function loadExtras() {
  try {
    return await import('./bankImportMapper.js');
  } catch (err) {
    return { __missing: err };
  }
}

describe('P1-1a bankImportMapper — clave csv:<slug> y dedupe', () => {
  it('exporta csvBankSlug y requireAccountLabel; el slug es csv:<etiqueta>', async () => {
    const mod = await loadExtras();
    expect(typeof mod.csvBankSlug, 'bankImportMapper.js debe exportar csvBankSlug').toBe('function');
    expect(typeof mod.requireAccountLabel, 'bankImportMapper.js debe exportar requireAccountLabel').toBe('function');
    expect(mod.csvBankSlug('Cuenta Corriente')).toMatch(/^csv:/);
    expect(() => mod.requireAccountLabel('')).toThrow();
    expect(mod.requireAccountLabel('Cuenta Corriente')).toBeTruthy();
  });

  it('reimportar el mismo CSV genérico da 0 altas y N duplicados', async () => {
    const bank = 'csv:cuenta-corriente';
    const classified = classifyStatement([mv(), mv({ merchant: 'Persona Uno', amount: 100 })]);
    const first = buildBankImportPlan(classified, { userId: 'u1', bank });
    expect(first.rows.length).toBeGreaterThan(0);
    expect(first.rows[0].import_key.startsWith('csv:')).toBe(true);
    const second = buildBankImportPlan(classified, {
      userId: 'u1', bank, existingKeys: new Set(first.rows.map((r) => r.import_key)),
    });
    expect(second.rows).toHaveLength(0);
    expect(second.duplicates).toBe(first.rows.length);
  });

  it('mismo importe y fecha, distinto comercio, sí se importan las dos', async () => {
    const bank = 'csv:cuenta-corriente';
    const classified = classifyStatement([
      mv({ amount: -20, date: '2026-03-15', merchant: 'Comercio Alfa' }),
      mv({ amount: -20, date: '2026-03-15', merchant: 'Persona Uno' }),
    ]);
    const { rows } = buildBankImportPlan(classified, { userId: 'u1', bank });
    expect(rows).toHaveLength(2);
    expect(rows[0].import_key).not.toBe(rows[1].import_key);
  });

  it('dos filas idénticas en el mismo fichero son un multiset (dos claves)', async () => {
    const bank = 'csv:cuenta-corriente';
    const classified = classifyStatement([mv(), mv()]);
    const { rows } = buildBankImportPlan(classified, { userId: 'u1', bank });
    expect(rows).toHaveLength(2);
    expect(rows[0].import_key).not.toBe(rows[1].import_key);
  });

  it('cambiar el segmento csv:<slug> cambia las claves (no colisionan entre cuentas)', async () => {
    const a = 'csv:cuenta-corriente';
    const b = 'csv:cuenta-ahorro';
    expect(a).not.toBe(b);
    const classified = classifyStatement([mv()]);
    const ka = buildBankImportPlan(classified, { userId: 'u1', bank: a }).rows[0].import_key;
    const kb = buildBankImportPlan(classified, { userId: 'u1', bank: b }).rows[0].import_key;
    expect(ka).not.toBe(kb);
  });

  it('mappingStorageKey firma solo los nombres de cabecera', async () => {
    const mod = await loadExtras();
    expect(typeof mod.mappingStorageKey, 'bankImportMapper.js debe exportar mappingStorageKey').toBe('function');
    const k1 = mod.mappingStorageKey(['Fecha', 'Importe', 'Concepto']);
    const k2 = mod.mappingStorageKey(['Fecha', 'Importe', 'Concepto']);
    const k3 = mod.mappingStorageKey(['Date', 'Amount', 'Description']);
    expect(k1).toBe(k2);
    expect(k1).not.toBe(k3);
  });

  it('import_key no se recalcula al editar a mano la fila', async () => {
    const mod = await loadExtras();
    expect(typeof mod.preserveImportKeyOnEdit, 'debe exportar preserveImportKeyOnEdit').toBe('function');
    const row = { import_key: 'csv:cuenta|2026-03-15|-12.50|comercio alfa||0', notes: 'Comercio Alfa', amount: 12.5 };
    const patched = mod.preserveImportKeyOnEdit(row, { notes: 'Comercio Alfa (editado)', amount: 15 });
    expect(patched.import_key).toBe(row.import_key);
    expect(patched.notes).toMatch(/editado/);
  });
});

describe('P1-1a — reintento tras 23505', () => {
  it('retryPlanAfterUniqueViolation recarga claves, replanifica y reintenta una vez', async () => {
    const mod = await loadExtras();
    expect(typeof mod.retryPlanAfterUniqueViolation, 'debe exportar retryPlanAfterUniqueViolation').toBe('function');
    const err = { code: '23505' };
    let reloads = 0;
    let rebuilds = 0;
    let inserts = 0;
    const result = await mod.retryPlanAfterUniqueViolation({
      error: err,
      reloadKeys: async () => { reloads += 1; return new Set(['already']); },
      rebuildPlan: (keys) => { rebuilds += 1; expect(keys.has('already')).toBe(true); return { rows: [{ import_key: 'new' }] }; },
      insertRows: async (rows) => { inserts += 1; return rows; },
    });
    expect(reloads).toBe(1);
    expect(rebuilds).toBe(1);
    expect(inserts).toBe(1);
    expect(result.retried).toBe(true);
  });
});
