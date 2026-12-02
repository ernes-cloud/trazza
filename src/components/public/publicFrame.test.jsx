import { describe, it, expect, beforeAll } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import { loadMergedLocale } from '@/i18n/loadMergedLocale.js';

const es = loadMergedLocale('es');
const en = loadMergedLocale('en');
import { PUBLIC_PAGES } from '@/lib/siteMeta';
import { PUBLIC_FOOTER_LINKS, PublicFooterLinks } from './publicFrame';

describe('pie público: enlaces internos', () => {
  beforeAll(async () => {
    await i18next.use(initReactI18next).init({
      lng: 'es',
      resources: { es: { translation: es }, en: { translation: en } },
    });
  });

  it('cada enlace del pie es una página pública (no un 404 de la SPA)', () => {
    const paths = new Set(PUBLIC_PAGES.map((p) => p.path));
    for (const { to } of PUBLIC_FOOTER_LINKS) expect(paths.has(to)).toBe(true);
  });

  it('pinta un enlace por ruta con su texto traducido', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <PublicFooterLinks />
      </MemoryRouter>,
    );
    for (const { to, key } of PUBLIC_FOOTER_LINKS) {
      expect(html).toContain(`href="${to}"`);
      expect(html).toContain(es.landing[key.replace('landing.', '')]);
    }
  });

  it('las etiquetas existen también en inglés', () => {
    for (const { key } of PUBLIC_FOOTER_LINKS) {
      const k = key.replace('landing.', '');
      expect(typeof en.landing[k]).toBe('string');
    }
  });
});
