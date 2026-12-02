/**
 * P1-1b — MerchantRulesDialog, abierto desde el diálogo de import
 * (el diálogo se abre desde el import; este test cubre el componente, no el flag).
 *
 * Firma:
 *   <MerchantRulesDialog
 *     open, onOpenChange,
 *     rules,
 *     onCreate, onUpdate, onSetActive, onDelete
 *   />
 *
 * Alta / edición / activar / borrar (con confirmación). i18n merchant_rules.*
 * en es y en. XSS: el patrón se escapa. Privacidad: no se vuelca el patrón
 * a console. Fixtures sintéticos («Comercio Alfa»).
 */
import { describe, it, expect, beforeAll, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import { loadMergedLocale } from '@/i18n/loadMergedLocale.js';

const DIALOG_SPEC = './MerchantRulesDialog.jsx';
const IMPORT_DIALOG = fileURLToPath(new URL('./BankImportDialog.jsx', import.meta.url));

async function loadDialog() {
  try {
    return await import(DIALOG_SPEC);
  } catch (err) {
    return { __missing: err };
  }
}

const RULE = {
  id: '11111111-1111-4111-8111-111111111111',
  user_id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
  entry_type: 'expense',
  match_type: 'contains',
  pattern: 'comercio alfa',
  category: 'leisure',
  active: true,
};

const XSS_RULE = {
  ...RULE,
  id: '22222222-2222-4222-8222-222222222222',
  pattern: '<img src=x onerror=alert(1)>comercio alfa',
};

describe('P1-1b MerchantRulesDialog', () => {
  beforeAll(async () => {
    const es = loadMergedLocale('es');
    await i18next.use(initReactI18next).init({
      lng: 'es',
      resources: { es: { translation: es } },
    });
  });

  it('el módulo existe y exporta el componente', async () => {
    const mod = await loadDialog();
    expect(
      mod.__missing,
      `falta src/components/expenses/MerchantRulesDialog.jsx: ${mod.__missing?.message || ''}`,
    ).toBeUndefined();
    expect(typeof (mod.default || mod.MerchantRulesDialog)).toBe('function');
  });

  it('lista reglas, usa claves merchant_rules y escapa un patrón con HTML', async () => {
    const mod = await loadDialog();
    expect(mod.__missing, 'falta MerchantRulesDialog.jsx').toBeUndefined();
    const Cmp = mod.default || mod.MerchantRulesDialog;
    const html = renderToStaticMarkup(
      createElement(Cmp, {
        open: true,
        onOpenChange: () => {},
        rules: [RULE, XSS_RULE],
        onCreate: () => {},
        onUpdate: () => {},
        onSetActive: () => {},
        onDelete: () => {},
      }),
    );
    expect(html.length).toBeGreaterThan(0);
    expect(html).toMatch(/merchant_rules\.|comercio alfa/i);
    expect(html).not.toMatch(/<img src=x onerror/i);
    expect(html).toMatch(/&lt;img|comercio alfa/i);
  });

  it('BankImportDialog referencia MerchantRulesDialog o merchant_rules (apertura desde el import)', () => {
    expect(existsSync(IMPORT_DIALOG), 'BankImportDialog.jsx debe existir').toBe(true);
    const src = readFileSync(IMPORT_DIALOG, 'utf8');
    expect(
      src,
      'BankImportDialog debe abrir MerchantRulesDialog o usar claves merchant_rules',
    ).toMatch(/MerchantRulesDialog|merchant_rules/);
  });

  it('no vuelca el patrón a console al renderizar', async () => {
    const mod = await loadDialog();
    expect(mod.__missing, 'falta MerchantRulesDialog.jsx').toBeUndefined();
    const Cmp = mod.default || mod.MerchantRulesDialog;
    const spy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const info = vi.spyOn(console, 'info').mockImplementation(() => {});
    const debug = vi.spyOn(console, 'debug').mockImplementation(() => {});
    try {
      renderToStaticMarkup(
        createElement(Cmp, {
          open: true,
          onOpenChange: () => {},
          rules: [RULE],
          onCreate: () => {},
          onUpdate: () => {},
          onSetActive: () => {},
          onDelete: () => {},
        }),
      );
      const dumped = [...spy.mock.calls, ...info.mock.calls, ...debug.mock.calls]
        .map((c) => c.map(String).join(' '))
        .join('\n');
      expect(dumped).not.toMatch(/comercio alfa/i);
    } finally {
      spy.mockRestore();
      info.mockRestore();
      debug.mockRestore();
    }
  });
});
