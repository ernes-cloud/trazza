import { describe, it, expect, beforeAll } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { Helmet } from 'react-helmet';
import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import { loadMergedLocale } from '@/i18n/loadMergedLocale.js';

const es = loadMergedLocale('es');
const en = loadMergedLocale('en');
import { GUIDES_UPDATED } from '@/lib/brokerGuides';
import BrokerGuidePage from './BrokerGuidePage';

function render(path) {
  const html = renderToStaticMarkup(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/guias" element={<p>indice-de-guias</p>} />
        <Route path="/guias/:slug" element={<BrokerGuidePage />} />
      </Routes>
    </MemoryRouter>,
  );
  const head = Helmet.renderStatic();
  return { html, meta: head.meta.toString(), link: head.link.toString() };
}

describe('BrokerGuidePage', () => {
  beforeAll(async () => {
    await i18next.use(initReactI18next).init({ lng: 'es', resources: { es: { translation: es } } });
  });

  it('slug inexistente → NotFoundPage con noindex, no una redirección al índice', () => {
    const { html, meta, link } = render('/guias/no-existe');
    expect(html).toContain(es.not_found.heading);
    expect(html).not.toContain('indice-de-guias');
    expect(meta).toContain('name="robots" content="noindex, nofollow"');
    expect(link).not.toContain('rel="canonical"');
  });

  it('slug válido → la guía con su h1 y su canonical', () => {
    const { html, link } = render('/guias/degiro');
    expect(html).toContain(es.guides.degiro.h1);
    expect(html).not.toContain(es.not_found.heading);
    expect(link).toContain('/guias/degiro');
  });

  // Divisas (2026-11-16): criterio de la DGT para acciones en divisa (V1740-17,
  // V0282-22, V0152-26, V5716-26) y el de fondos/IIC (V0775-21). Que no vuelva
  // «cada importe al cambio de su fecha» para acciones.
  it('guías con divisa: criterio de la DGT y aviso junto al enlace a la calculadora', () => {
    const { html } = render('/guias/interactive-brokers');
    expect(html).toContain('V1740-17');
    expect(html).toContain('V0775-21');
    expect(html).toContain(es.guides.common.calc_fx_note.slice(0, 40));
    for (const loc of [es, en]) {
      for (const key of ['ibkr', 'degiro', 't212']) {
        const text = loc.guides[key].declare.join(' ');
        expect(text, `${key}`).toContain('V1740-17');
        expect(text, `${key}`).toContain('V0152-26');
        expect(text, `${key}`).toContain('V0775-21');
        expect(text).not.toMatch(/cada importe se pasa a euros|convert each amount to euros/);
      }
      expect(loc.cg_calc.disclaimer).toContain('V0775-21');
      expect(loc.guides.common.calc_fx_note).toContain('V1740-17');
    }
    expect(GUIDES_UPDATED >= '2026-11-16').toBe(true);
  });
});
