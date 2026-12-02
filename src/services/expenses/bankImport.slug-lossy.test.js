/**
 * Product — csvBankSlug distingue etiquetas cuando la normalización es lossy (espacio vs guión).
 */
import { describe, it, expect } from 'vitest';
import { csvBankSlug } from './bankImportMapper.js';

describe('csvBankSlug — normalización lossy sin colisión', () => {
  it("'Cuenta 1' y 'Cuenta-1' no comparten slug", () => {
    expect(csvBankSlug('Cuenta 1')).not.toBe(csvBankSlug('Cuenta-1'));
    expect(csvBankSlug('Cuenta 1')).toMatch(/^csv:.+/);
    expect(csvBankSlug('Cuenta-1')).toMatch(/^csv:cuenta-1$/);
  });

  it('etiquetas solo alfabéticas siguen bajo csv:', () => {
    expect(csvBankSlug('Cuenta Corriente')).toMatch(/^csv:/);
  });
});
