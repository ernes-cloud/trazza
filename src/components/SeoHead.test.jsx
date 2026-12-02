import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Helmet } from 'react-helmet';
import SeoHead from '@/components/SeoHead';

/**
 * SeoHead es el único sitio donde se decide el JSON-LD del navegador. El HTML
 * prerenderizado lo escribe tools/generate-seo.js con los MISMOS datos; si este
 * componente llama a `structuredDataFor` sin lo que el esquema necesita,
 * react-helmet borra al hidratar los script[data-react-helmet] del prerender y
 * el JSON-LD se pierde (bug de /blog, Reviewer 2026-12-01).
 */

const jsonLd = () => [...Helmet.renderStatic().script.toString().matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)]
  .map((m) => JSON.parse(m[1]));

describe('SeoHead → datos estructurados', () => {
  it('reenvía `items` a structuredDataFor: blog_index sale con ItemList', () => {
    const items = [
      { name: 'Qué es el TWR', url: 'https://trazza.cloud/blog/twr' },
      { name: 'Precio medio o FIFO', url: 'https://trazza.cloud/blog/fifo' },
    ];
    renderToStaticMarkup(
      <SeoHead title="Blog — Trazza" description="D" path="/blog" schema="blog_index" items={items} />,
    );
    const collection = jsonLd().find((o) => o['@type'] === 'CollectionPage');
    expect(collection).toBeTruthy();
    expect(collection.mainEntity['@type']).toBe('ItemList');
    expect(collection.mainEntity.itemListElement).toHaveLength(2);
    expect(collection.mainEntity.itemListElement[0]).toEqual({
      '@type': 'ListItem', position: 1, name: 'Qué es el TWR', url: 'https://trazza.cloud/blog/twr',
    });
  });

  it('sin `items` la colección sigue siendo válida (carga pendiente), sin ItemList', () => {
    renderToStaticMarkup(
      <SeoHead title="Blog — Trazza" description="D" path="/blog" schema="blog_index" />,
    );
    const collection = jsonLd().find((o) => o['@type'] === 'CollectionPage');
    expect(collection).toBeTruthy();
    expect(collection.mainEntity).toBeUndefined();
  });

  it('sin `schema` no escribe ningún JSON-LD', () => {
    renderToStaticMarkup(<SeoHead title="T" description="D" />);
    expect(jsonLd()).toEqual([]);
  });
});
