/**
 * Product — BankImportDialog recibe privacyMode desde Gastos y no lo hardcodea en el mapper.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

describe('BankImportDialog — privacyMode wiring', () => {
  it('ExpensesPage pasa privacyMode al diálogo', () => {
    const src = readFileSync(join(root, 'pages/ExpensesPage.jsx'), 'utf8');
    expect(src).toMatch(/<BankImportDialog[\s\S]*privacyMode=\{privacyMode\}/);
  });

  it('BankImportDialog reenvía privacyMode al mapper (sin hardcodear false)', () => {
    const src = readFileSync(join(root, 'components/expenses/BankImportDialog.jsx'), 'utf8');
    expect(src).not.toMatch(/privacyMode=\{false\}/);
    expect(src).toMatch(/privacyMode=\{privacyMode\}/);
    expect(src).toMatch(/PRIVACY_MASK|••••/);
  });
});
