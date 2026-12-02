/**
 * P1-1a — paso de mapeo del CSV genérico.
 *
 * Firma del componente (plan §8):
 *   <BankImportColumnMapper
 *     headers, previewRows, mapping, accountLabel,
 *     onChangeMapping, onChangeAccountLabel, preferredCurrency,
 *     privacyMode, rates
 *   />
 *
 * Sugiere mapeo, exige fecha + importe (o cargo/abono) + etiqueta de cuenta,
 * previsualiza 5 filas. Privacidad: importes como ••••. Sin FX inventado
 * (si la moneda del fichero ≠ preferida y no hay tasa: «sin conversión»).
 * XSS: el concepto se escapa (texto, no HTML crudo).
 *
 * Fixtures sintéticos. Sin selectores frágiles de CSS: se mira el markup
 * y las props/callbacks exportadas si las hay.
 */
import { describe, it, expect, beforeAll } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import { loadMergedLocale } from '@/i18n/loadMergedLocale.js';

const MAPPER_SPEC = './BankImportColumnMapper.jsx';
async function loadMapper() {
  try {
    return await import(MAPPER_SPEC);
  } catch (err) {
    return { __missing: err };
  }
}

const es = loadMergedLocale('es');

const headers = ['Fecha', 'Importe', 'Concepto', 'Divisa'];
const previewRows = Array.from({ length: 6 }, (_, i) => ({
  date: `2026-03-${String(15 + i).padStart(2, '0')}`,
  amount: -10 - i,
  merchant: i === 0 ? '<img src=x onerror=alert(1)>Comercio Alfa' : 'Comercio Alfa',
  currency: 'USD',
}));

describe('P1-1a BankImportColumnMapper', () => {
  beforeAll(async () => {
    await i18next.use(initReactI18next).init({
      lng: 'es',
      resources: { es: { translation: es } },
    });
  });

  it('el módulo existe y exporta el componente', async () => {
    const mod = await loadMapper();
    expect(
      mod.__missing,
      `falta src/components/expenses/BankImportColumnMapper.jsx: ${mod.__missing?.message || ''}`,
    ).toBeUndefined();
    expect(typeof (mod.default || mod.BankImportColumnMapper)).toBe('function');
  });

  it('exige fecha, importe y etiqueta de cuenta (markup o atributo de validación)', async () => {
    const mod = await loadMapper();
    const Cmp = mod.default || mod.BankImportColumnMapper;
    const htmlMissing = renderToStaticMarkup(
      <Cmp
        headers={headers}
        previewRows={previewRows}
        mapping={{}}
        accountLabel=""
        onChangeMapping={() => {}}
        onChangeAccountLabel={() => {}}
        preferredCurrency="EUR"
      />,
    );
    expect(htmlMissing.length).toBeGreaterThan(0);
    expect(htmlMissing).toMatch(/cuenta|etiqueta|account|fecha|importe|amount|date|required|obligator/i);
    const htmlOk = renderToStaticMarkup(
      <Cmp
        headers={headers}
        previewRows={previewRows}
        mapping={{ date: 'Fecha', amount: 'Importe', concept: 'Concepto', decimalSeparator: ',' }}
        accountLabel="Cuenta Corriente"
        onChangeMapping={() => {}}
        onChangeAccountLabel={() => {}}
        preferredCurrency="EUR"
      />,
    );
    expect(htmlOk).toMatch(/Cuenta Corriente/);
  });

  it('previsualiza como máximo 5 filas', async () => {
    const mod = await loadMapper();
    const Cmp = mod.default || mod.BankImportColumnMapper;
    const html = renderToStaticMarkup(
      <Cmp
        headers={headers}
        previewRows={previewRows}
        mapping={{ date: 'Fecha', amount: 'Importe', concept: 'Concepto' }}
        accountLabel="Cuenta Corriente"
        onChangeMapping={() => {}}
        onChangeAccountLabel={() => {}}
        preferredCurrency="EUR"
      />,
    );
    expect(html).toContain('2026-03-15');
    expect(html).toContain('2026-03-19');
    expect(html).not.toContain('2026-03-20');
  });

  it('en privacidad enmascara importes con •••• y no pinta el valor', async () => {
    const mod = await loadMapper();
    const Cmp = mod.default || mod.BankImportColumnMapper;
    const html = renderToStaticMarkup(
      <Cmp
        headers={headers}
        previewRows={previewRows.slice(0, 1)}
        mapping={{ date: 'Fecha', amount: 'Importe', concept: 'Concepto' }}
        accountLabel="Cuenta Corriente"
        privacyMode
        preferredCurrency="EUR"
        rates={{ USD: 0.9 }}
        onChangeMapping={() => {}}
        onChangeAccountLabel={() => {}}
      />,
    );
    expect(html).toContain('••••');
    expect(html).not.toContain('10,00 USD');
    expect(html).not.toContain('10,00 €');
  });

  it('sin tasa no inventa FX: muestra la moneda del fichero y «sin conversión»', async () => {
    const mod = await loadMapper();
    const Cmp = mod.default || mod.BankImportColumnMapper;
    const html = renderToStaticMarkup(
      <Cmp
        headers={headers}
        previewRows={previewRows.slice(0, 1)}
        mapping={{ date: 'Fecha', amount: 'Importe', concept: 'Concepto', currency: 'Divisa' }}
        accountLabel="Cuenta Corriente"
        preferredCurrency="EUR"
        rates={{}}
        onChangeMapping={() => {}}
        onChangeAccountLabel={() => {}}
      />,
    );
    expect(html).toMatch(/USD/);
    expect(html).toMatch(/sin conversión|no conversion/i);
    expect(html).not.toMatch(/0,92|0.92/);
  });

  it('el concepto HTML se escapa (no hay XSS)', async () => {
    const mod = await loadMapper();
    const Cmp = mod.default || mod.BankImportColumnMapper;
    const html = renderToStaticMarkup(
      <Cmp
        headers={headers}
        previewRows={previewRows.slice(0, 1)}
        mapping={{ date: 'Fecha', amount: 'Importe', concept: 'Concepto' }}
        accountLabel="Cuenta Corriente"
        preferredCurrency="EUR"
        onChangeMapping={() => {}}
        onChangeAccountLabel={() => {}}
      />,
    );
    expect(html).not.toMatch(/<img src=x onerror=/i);
    expect(html).toMatch(/&lt;img|Comercio Alfa/);
  });
});
