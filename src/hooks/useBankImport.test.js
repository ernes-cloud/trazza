/**
 * P1-1a — hook de import (extraído de ExpensesPage).
 *
 * Firmas (plan §3 y §6):
 *   BANK_IMPORT_MAX_BYTES = 5 * 1024 * 1024
 *   BANK_IMPORT_MAX_ROWS = 20000
 *   BANK_IMPORT_INSERT_BATCH = 500
 *   assertBankImportLimits({ byteLength, rowCount })
 *     → { ok: true } | { ok: false, code: 'file_too_large'|'too_many_rows' }
 *   serializeBankImportLog(err) → { name, code }  (nunca filas ni cabeceras)
 *   useBankImport(...) — I/O: claves paginadas, insert por lotes, reintento 23505
 *
 * No implementa el hook: si el módulo falta, el fallo es de producto.
 */
import { describe, it, expect } from 'vitest';

const HOOK_SPEC = './useBankImport.js';
async function loadHook() {
  try {
    return await import(HOOK_SPEC);
  } catch (err) {
    return { __missing: err };
  }
}

describe('P1-1a useBankImport — límites, logs y contrato', () => {
  it('exporta límites, assertBankImportLimits, serializeBankImportLog y useBankImport', async () => {
    const mod = await loadHook();
    expect(
      mod.__missing,
      `falta src/hooks/useBankImport.js: ${mod.__missing?.message || ''}`,
    ).toBeUndefined();
    expect(mod.BANK_IMPORT_MAX_BYTES).toBe(5 * 1024 * 1024);
    expect(mod.BANK_IMPORT_MAX_ROWS).toBe(20000);
    expect(mod.BANK_IMPORT_INSERT_BATCH).toBe(500);
    expect(typeof mod.assertBankImportLimits).toBe('function');
    expect(typeof mod.serializeBankImportLog).toBe('function');
    expect(typeof mod.useBankImport).toBe('function');
  });

  it('rechaza un fichero de más de 5 MB o más de 20 000 filas', async () => {
    const { assertBankImportLimits, BANK_IMPORT_MAX_BYTES, BANK_IMPORT_MAX_ROWS } = await loadHook();
    expect(assertBankImportLimits({ byteLength: BANK_IMPORT_MAX_BYTES, rowCount: 1 })).toEqual({ ok: true });
    expect(assertBankImportLimits({ byteLength: BANK_IMPORT_MAX_BYTES + 1, rowCount: 1 })).toMatchObject({
      ok: false, code: 'file_too_large',
    });
    expect(assertBankImportLimits({ byteLength: 10, rowCount: BANK_IMPORT_MAX_ROWS })).toEqual({ ok: true });
    expect(assertBankImportLimits({ byteLength: 10, rowCount: BANK_IMPORT_MAX_ROWS + 1 })).toMatchObject({
      ok: false, code: 'too_many_rows',
    });
  });

  it('serializeBankImportLog no incluye filas, cabeceras ni el mensaje crudo', async () => {
    const { serializeBankImportLog } = await loadHook();
    const err = Object.assign(new Error('Fecha;Importe;Comercio Alfa\n15/03/2026;-12,50'), {
      name: 'BankImportError',
      code: 'parse_failed',
      rows: [{ merchant: 'Comercio Alfa', amount: -12.5 }],
    });
    const logged = serializeBankImportLog(err);
    const blob = JSON.stringify(logged);
    expect(logged).toMatchObject({ name: 'BankImportError', code: 'parse_failed' });
    expect(blob).not.toMatch(/Comercio Alfa/);
    expect(blob).not.toMatch(/-12,50/);
    expect(blob).not.toMatch(/Fecha;Importe/);
  });
});
