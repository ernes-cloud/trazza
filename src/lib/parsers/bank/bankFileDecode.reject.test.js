/**
 * Product — decodeBankFile rechaza UTF-16 BE y binarios obvios.
 */
import { describe, it, expect } from 'vitest';
import { decodeBankFile } from './bankFileDecode.js';

describe('decodeBankFile — rechazos', () => {
  it('UTF-16 BE (BOM FE FF) lanza error con name/code', () => {
    const buf = new ArrayBuffer(4);
    const view = new DataView(buf);
    view.setUint8(0, 0xFE);
    view.setUint8(1, 0xFF);
    view.setUint16(2, 0x0041, false);
    try {
      decodeBankFile(buf);
      expect.fail('should throw');
    } catch (err) {
      expect(err.name).toBe('BankImportDecodeError');
      expect(err.code).toBe('unsupported_encoding');
    }
  });

  it('PNG magic lanza binary_file', () => {
    const bytes = new Uint8Array([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);
    try {
      decodeBankFile(bytes.buffer);
      expect.fail('should throw');
    } catch (err) {
      expect(err.code).toBe('binary_file');
    }
  });

  it('UTF-16 LE y Latin-1 siguen funcionando', () => {
    const text = 'Café Alfa';
    const latin = Uint8Array.from([
      ...[...'Caf'].map((c) => c.charCodeAt(0)),
      0xE9,
      ...[...' Alfa'].map((c) => c.charCodeAt(0)),
    ]);
    expect(decodeBankFile(latin.buffer)).toBe('Café Alfa');

    const le = new ArrayBuffer(2 + text.length * 2);
    const dv = new DataView(le);
    dv.setUint8(0, 0xFF);
    dv.setUint8(1, 0xFE);
    for (let i = 0; i < text.length; i += 1) {
      dv.setUint16(2 + i * 2, text.charCodeAt(i), true);
    }
    expect(decodeBankFile(le)).toBe('Café Alfa');
  });
});
