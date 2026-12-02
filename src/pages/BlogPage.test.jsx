import { describe, it, expect, beforeAll, vi } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Helmet } from 'react-helmet';
import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import { loadMergedLocale } from '@/i18n/loadMergedLocale.js';
const es = loadMergedLocale('es');

vi.mock('@/lib/customSupabaseClient', () => ({
  supabase: { auth: { getSession: vi.fn(async () => ({ data: { session: null } })) } },
  publicSupabase: {},
}));

const { default: BlogPage } = await import('./BlogPage');
const { default: BlogPostPage } = await import('./BlogPostPage');

// Sin reintentos: el estado de la caché es exactamente el que se pinta.
const client = () => new QueryClient({ defaultOptions: { queries: { retry: false, retryOnMount: false } } });

function seedError(qc, queryKey) {
  qc.getQueryCache().build(qc, { queryKey }).setState({ status: 'error', error: new Error('red'), fetchStatus: 'idle' });
}

function render(qc, path) {
  return renderToStaticMarkup(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/blog" element={<BlogPage />} />
          <Route path="/blog/:slug" element={<BlogPostPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('blog: marcas para el prerender y error visible', () => {
  beforeAll(async () => {
    await i18next.use(initReactI18next).init({ lng: 'es', resources: { es: { translation: es } } });
  });

  it('listado cargando → data-prerender="pending" (el prerender espera)', () => {
    expect(render(client(), '/blog')).toContain('data-prerender="pending"');
  });

  it('listado con error → data-prerender="error" y el aviso, NO "no hay artículos"', () => {
    const qc = client();
    seedError(qc, ['blog_posts']);
    const html = render(qc, '/blog');
    expect(html).toContain('data-prerender="error"');
    expect(html).toContain(es.blog.load_error);
    expect(html).not.toContain(es.blog.empty);
  });

  it('listado cargado → sin marca de prerender', () => {
    const qc = client();
    qc.setQueryData(['blog_posts'], [{ id: 1, slug: 'twr', title: 'TWR', excerpt: 'e', created_at: '2026-10-01' }]);
    const html = render(qc, '/blog');
    expect(html).not.toContain('data-prerender');
    expect(html).toContain('href="/blog/twr"');
    // El blog no tenía enlaces de salida propios: el pie común los pone.
    expect(html).toContain('href="/guias"');
    expect(html).toContain('href="/privacy"');
  });

  it('listado cargado → CollectionPage + ItemList en el JSON-LD que pinta Helmet (no se pierde al hidratar)', () => {
    // Bug real (Reviewer, 2026-12-01): BlogPage pasaba SeoHead sin `schema` y
    // react-helmet borra los script[data-react-helmet] del prerender al hidratar:
    // el CollectionPage/ItemList del HTML estático desaparecía del DOM.
    const qc = client();
    qc.setQueryData(['blog_posts'], [
      { id: 1, slug: 'twr', title: 'Qué es el TWR', excerpt: 'e', created_at: '2026-10-02' },
      { id: 2, slug: 'fifo', title: 'Precio medio o FIFO', excerpt: 'e', created_at: '2026-10-01' },
    ]);
    Helmet.renderStatic(); // limpia lo que dejaron los renders anteriores del fichero
    render(qc, '/blog');
    const scripts = Helmet.renderStatic().script.toString();
    const ld = [...scripts.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)]
      .map((m) => JSON.parse(m[1]))
      .find((o) => o['@type'] === 'CollectionPage');
    expect(ld, 'falta el CollectionPage en el <head>').toBeTruthy();
    expect(ld.name).toBe(es.blog.page_title);
    expect(ld.mainEntity['@type']).toBe('ItemList');
    expect(ld.mainEntity.itemListElement.map((i) => i.url)).toEqual([
      'https://trazza.cloud/blog/twr',
      'https://trazza.cloud/blog/fifo',
    ]);
    expect(ld.mainEntity.itemListElement[1].position).toBe(2);
  });

  it('artículo cargando → data-prerender="pending"', () => {
    expect(render(client(), '/blog/twr')).toContain('data-prerender="pending"');
  });

  it('artículo con error → data-prerender="error" y el aviso, NO la 404', () => {
    const qc = client();
    seedError(qc, ['blog_post', 'twr']);
    const html = render(qc, '/blog/twr');
    Helmet.renderStatic();
    expect(html).toContain('data-prerender="error"');
    expect(html).toContain(es.blog.load_error);
    expect(html).not.toContain(es.not_found.heading);
  });

  it('artículo que no existe → NotFoundPage con noindex y SIN canonical a /blog (nada de 200 disfrazado)', () => {
    const qc = client();
    qc.setQueryData(['blog_post', 'no-existe'], null);
    const html = render(qc, '/blog/no-existe');
    const head = Helmet.renderStatic();
    expect(html).toContain(es.not_found.heading);
    expect(html).not.toContain('data-prerender');
    expect(head.meta.toString()).toContain('name="robots" content="noindex, nofollow"');
    expect(head.link.toString()).not.toContain('rel="canonical"');
  });

  it('artículo cargando → nunca la 404 (todavía no se sabe)', () => {
    const html = render(client(), '/blog/twr');
    Helmet.renderStatic();
    expect(html).not.toContain(es.not_found.heading);
  });

  it('artículo cargado → su h1 y sin marca de prerender', () => {
    const qc = client();
    qc.setQueryData(['blog_post', 'twr'], { slug: 'twr', title: 'Qué es el TWR', excerpt: 'e', content: 'Hola', created_at: '2026-10-01' });
    const html = render(qc, '/blog/twr');
    expect(html).toContain('Qué es el TWR</h1>');
    expect(html).not.toContain('data-prerender');
  });
  it('artículo cargado → enlaza los artículos relacionados y nunca a sí mismo', () => {
    const qc = client();
    qc.setQueryData(['blog_post', 'fifo'], {
      slug: 'fifo',
      title: 'Precio medio frente a FIFO: qué calcula tu broker',
      excerpt: 'Dos métodos, dos ganancias.',
      content: 'Hola',
      created_at: '2026-10-01',
    });
    qc.setQueryData(['blog_posts'], [
      { id: 1, slug: 'fifo', title: 'Precio medio frente a FIFO: qué calcula tu broker', excerpt: 'Dos métodos, dos ganancias.' },
      { id: 2, slug: 'coste-medio', title: 'Coste medio frente a FIFO: tu broker y Hacienda', excerpt: 'Por qué no coinciden.' },
    ]);
    const html = render(qc, '/blog/fifo');
    expect(html).toContain(es.blog.related_title);
    expect(html).toContain('href="/blog/coste-medio"');
    // El enlace al propio artículo no se repite dentro de la sección.
    expect(html.match(/href="\/blog\//g)).toHaveLength(1);
  });

  it('artículo sin relacionados → no pinta la sección (mejor nada que ruido)', () => {
    const qc = client();
    qc.setQueryData(['blog_post', 'twr'], { slug: 'twr', title: 'Qué es el TWR', excerpt: 'e', content: 'Hola', created_at: '2026-10-01' });
    qc.setQueryData(['blog_posts'], [{ id: 1, slug: 'twr', title: 'Qué es el TWR', excerpt: 'e' }]);
    const html = render(qc, '/blog/twr');
    expect(html).not.toContain(es.blog.related_title);
  });
});
