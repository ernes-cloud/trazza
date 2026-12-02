/**
 * P1-1a — el slug de cuenta no puede colisionar entre etiquetas distintas.
 *
 * csvBankSlug(label) → `csv:<slug>`. Dos etiquetas que el usuario distingue
 * (p. ej. "!!!" vs "@@@", o "A" vs "A!!!") no pueden compartir clave:
 * el índice único (user_id, import_key) las trataría como la misma cuenta
 * y un reimport de una silenciaría movimientos de la otra.
 *
 * También se rechaza un slug vacío (`csv:`): requireAccountLabel no basta
 * con trim si luego la normalización borra todos los caracteres.
 */
import { describe, it, expect } from 'vitest';

async function loadMapper() {
  try {
    return await import('./bankImportMapper.js');
  } catch (err) {
    return { __missing: err };
  }
}

describe('P1-1a csvBankSlug — sin colisiones entre cuentas', () => {
  it('exporta csvBankSlug y requireAccountLabel', async () => {
    const mod = await loadMapper();
    expect(typeof mod.csvBankSlug).toBe('function');
    expect(typeof mod.requireAccountLabel).toBe('function');
  });

  it('etiquetas solo de puntuación no comparten slug ni producen csv: vacío', async () => {
    const { csvBankSlug, requireAccountLabel } = await loadMapper();
    const a = csvBankSlug(requireAccountLabel('!!!'));
    const b = csvBankSlug(requireAccountLabel('@@@'));
    expect(a).toMatch(/^csv:.+/);
    expect(b).toMatch(/^csv:.+/);
    expect(a).not.toBe('csv:');
    expect(b).not.toBe('csv:');
    expect(a).not.toBe(b);
  });

  it('"A" y "A!!!" no colisionan', async () => {
    const { csvBankSlug } = await loadMapper();
    expect(csvBankSlug('A')).not.toBe(csvBankSlug('A!!!'));
  });
});
