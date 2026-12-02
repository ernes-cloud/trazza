/**
 * P1-1a — decodificación de fichero bancario (ArrayBuffer → texto).
 *
 * Firma:
 *   decodeBankFile(buffer: ArrayBuffer) → string
 *
 * BOM UTF-8 / UTF-16, UTF-8 con fatal, si falla windows-1252. Sin el
 * decode, un CSV Latin-1 de Excel rompe acentos y, con ellos, las claves.
 * Fixtures sintéticos (Comercio Alfa, Café Alfa).
 */
import { describe, it, expect } from 'vitest';

const DECODE_SPEC = './bankFileDecode.js';
async function loadDecode() {
  try {
    return await import(DECODE_SPEC);
  } catch (err) {
    return { __missing: err };
  }
}

describe('P1-1a decodeBankFile', () => {
  it('exporta decodeBankFile', async () => {
    const mod = await loadDecode();
    expect(
      mod.__missing,
      `falta src/lib/parsers/bank/bankFileDecode.js: ${mod.__missing?.message || ''}`,
    ).toBeUndefined();
    expect(typeof mod.decodeBankFile).toBe('function');
  });

  it('UTF-8 sin BOM', async () => {
    const { decodeBankFile } = await loadDecode();
    const text = 'Comercio Alfa;15,00';
    const buf = new TextEncoder().encode(text).buffer;
    expect(decodeBankFile(buf)).toBe(text);
  });

  it('UTF-8 con BOM se recorta', async () => {
    const { decodeBankFile } = await loadDecode();
    const body = new TextEncoder().encode('Comercio Alfa');
    const buf = new Uint8Array(3 + body.length);
    buf.set([0xEF, 0xBB, 0xBF], 0);
    buf.set(body, 3);
    expect(decodeBankFile(buf.buffer)).toBe('Comercio Alfa');
  });

  it('Latin-1 / windows-1252 conserva el acento de un concepto sintético', async () => {
    const { decodeBankFile } = await loadDecode();
    // "é" in windows-1252 is 0xE9 — a mistaken UTF-8 decode would mojibake it.
    const prefix = 'Caf';
    const suffix = ' Alfa';
    const bytes = Uint8Array.from([
      ...[...prefix].map((c) => c.charCodeAt(0)),
      0xE9,
      ...[...suffix].map((c) => c.charCodeAt(0)),
    ]);
    expect(decodeBankFile(bytes.buffer)).toBe('Café Alfa');
  });

  it('UTF-16 LE con BOM', async () => {
    const { decodeBankFile } = await loadDecode();
    const text = 'Comercio Alfa';
    const buf = new ArrayBuffer(2 + text.length * 2);
    const view = new DataView(buf);
    view.setUint8(0, 0xFF);
    view.setUint8(1, 0xFE);
    for (let i = 0; i < text.length; i += 1) {
      view.setUint16(2 + i * 2, text.charCodeAt(i), true);
    }
    expect(decodeBankFile(buf)).toBe(text);
  });
});
