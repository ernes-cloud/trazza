/**
 * P1-1a — orden de los límites, cableado de privacyMode y XSS de la etiqueta.
 *
 *  - El tamaño se comprueba con file.size ANTES de arrayBuffer / decode / parse
 *    (un fichero de varios GB no debe cargarse entero para luego rechazarlo).
 *  - BankImportDialog recibe privacyMode (no hardcodeado a false) y enmascara
 *    importes con •••• en el mapeo y en la revisión.
 *  - ExpensesPage pasa privacyMode al diálogo.
 *  - La etiqueta de cuenta se renderiza como texto, sin dangerouslySetInnerHTML.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';

const here = dirname(fileURLToPath(import.meta.url));

function readSrc(rel) {
  try {
    return readFileSync(join(here, rel), 'utf8');
  } catch (err) {
    if (err && err.code === 'ENOENT') return null;
    throw err;
  }
}

describe('P1-1a BankImportDialog — límites antes de cargar', () => {
  it('consulta file.size antes de arrayBuffer', () => {
    const dialogSrc = readSrc('BankImportDialog.jsx');
    expect(dialogSrc, 'falta BankImportDialog.jsx').toBeTruthy();
    const sizeIdx = dialogSrc.search(/file\.size\b/);
    const bufIdx = dialogSrc.search(/arrayBuffer\s*\(/);
    expect(sizeIdx, 'debe mirar file.size (sin leer el fichero)').toBeGreaterThan(-1);
    expect(bufIdx, 'sigue habiendo una lectura arrayBuffer').toBeGreaterThan(-1);
    expect(sizeIdx, 'file.size tiene que ir antes de arrayBuffer').toBeLessThan(bufIdx);
  });
});

describe('P1-1a — privacyMode en el import', () => {
  it('ExpensesPage pasa privacyMode a BankImportDialog', () => {
    const pageSrc = readSrc('../../pages/ExpensesPage.jsx');
    expect(pageSrc, 'falta ExpensesPage.jsx').toBeTruthy();
    const m = pageSrc.match(/<BankImportDialog\b([\s\S]*?)\/>/);
    expect(m, 'tiene que haber un <BankImportDialog ... />').toBeTruthy();
    expect(m[1]).toMatch(/privacyMode=\{privacyMode\}/);
  });

  it('BankImportDialog no fuerza privacyMode={false}; lo propaga al mapper y enmascara importes en revisión', () => {
    const dialogSrc = readSrc('BankImportDialog.jsx');
    expect(dialogSrc, 'falta BankImportDialog.jsx').toBeTruthy();
    expect(dialogSrc).not.toMatch(/privacyMode=\{false\}/);
    expect(dialogSrc).toMatch(/privacyMode/);
    expect(dialogSrc).toMatch(/••••|maskMoney|maskAmount|privacyMode=\{privacyMode\}/);
  });
});

describe('P1-1a — etiqueta de cuenta sin HTML crudo', () => {
  it('BankImportColumnMapper no usa dangerouslySetInnerHTML en la etiqueta', () => {
    const mapperSrc = readSrc('BankImportColumnMapper.jsx');
    expect(mapperSrc, 'falta BankImportColumnMapper.jsx').toBeTruthy();
    expect(mapperSrc).not.toMatch(/dangerouslySetInnerHTML/);
  });
});
