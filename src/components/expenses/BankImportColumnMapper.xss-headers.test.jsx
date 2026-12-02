/**
 * Product — cabeceras maliciosas se renderizan como texto, no HTML ejecutable.
 */
import { describe, it, expect, beforeAll } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import { loadMergedLocale } from '@/i18n/loadMergedLocale.js';
import BankImportColumnMapper from './BankImportColumnMapper.jsx';

const es = loadMergedLocale('es');

describe('BankImportColumnMapper — XSS en cabeceras', () => {
  beforeAll(async () => {
    await i18next.use(initReactI18next).init({
      lng: 'es',
      resources: { es: { translation: es } },
    });
  });

  it('no deja pasar un tag img crudo en el nombre de columna', () => {
    const evil = '<img src=x onerror=alert(1)>Fecha';
    const html = renderToStaticMarkup(
      <BankImportColumnMapper
        headers={[evil, 'Importe']}
        previewRows={[]}
        mapping={{ date: evil }}
        accountLabel="Cuenta"
        onChangeMapping={() => {}}
        onChangeAccountLabel={() => {}}
      />,
    );
    expect(html).not.toMatch(/<img src=x onerror=/);
    expect(html).toContain('&lt;img');
  });
});
