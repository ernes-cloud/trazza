/**
 * P1-1a — el diálogo existente debe usar decodeBankFile, límites y logs
 * sin contenido, y no volcar el error entero a consola.
 *
 * Aserción de cableado sobre la fuente (sin selectores CSS).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const DIALOG = path.join(ROOT, 'src/components/expenses/BankImportDialog.jsx');
const PAGE = path.join(ROOT, 'src/pages/ExpensesPage.jsx');

describe('P1-1a BankImportDialog / ExpensesPage — cableado de decode, límites y hook', () => {
  it('el diálogo usa decodeBankFile y no lee el fichero como utf-8 crudo sin fallback', () => {
    const src = fs.readFileSync(DIALOG, 'utf8');
    expect(src).toMatch(/decodeBankFile|bankFileDecode/);
  });

  it('rechaza tamaño o número de filas con assertBankImportLimits (o las constantes)', () => {
    const src = fs.readFileSync(DIALOG, 'utf8');
    expect(
      /assertBankImportLimits|BANK_IMPORT_MAX_BYTES|BANK_IMPORT_MAX_ROWS/.test(src),
      'BankImportDialog debe aplicar los límites de tamaño/filas',
    ).toBe(true);
  });

  it('el log de error no vuelca el objeto de error entero (solo name/code)', () => {
    const src = fs.readFileSync(DIALOG, 'utf8');
    expect(src).not.toMatch(/console\.error\([^)]*file processing failed:\s*['"],\s*e\)/);
    expect(src).toMatch(/serializeBankImportLog|name,\s*code|err\.name/);
  });

  it('ExpensesPage usa useBankImport para el I/O (open/confirm extraídos)', () => {
    const src = fs.readFileSync(PAGE, 'utf8');
    expect(src).toMatch(/useBankImport/);
  });
});
