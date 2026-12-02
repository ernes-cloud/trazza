import { describe, it, expect } from 'vitest';
import { keywords, relatedPosts, MIN_RELATED_SCORE } from './relatedPosts';

describe('keywords', () => {
  it('quita acentos y mayúsculas', () => {
    expect(keywords('Retención de DIVIDENDOS')).toEqual(new Set(['retencion', 'dividendos']));
  });

  it('descarta palabras vacías y números sueltos', () => {
    expect(keywords('Cómo declarar en la Renta 2025 con el Modelo 720')).toEqual(
      new Set(['declarar', 'renta', 'modelo']),
    );
  });
});

describe('relatedPosts', () => {
  const posts = [
    { slug: 'retencion-dividendos', title: 'Retención de dividendos por país', excerpt: 'Doble imposición y deducción en la Renta.' },
    { slug: 'dividendos-broker-extranjero', title: 'Declarar dividendos de un broker extranjero', excerpt: 'Qué retiene el broker y qué se declara en la Renta.' },
    { slug: 'regla-dos-meses', title: 'La regla de los dos meses en pérdidas de bolsa', excerpt: 'Cuándo Hacienda no deja restar la pérdida.' },
    { slug: 'mejoras-julio', title: 'Mejoras de julio', excerpt: 'Correcciones y ajustes del producto.' },
  ];

  it('nunca devuelve el propio artículo', () => {
    const current = posts[0];
    expect(relatedPosts(current, posts).map((p) => p.slug)).not.toContain(current.slug);
  });

  it('ordena por parecido y descarta lo que no tiene relación', () => {
    const related = relatedPosts(posts[0], posts);
    expect(related.map((p) => p.slug)).toEqual(['dividendos-broker-extranjero']);
  });

  it('respeta el límite', () => {
    const current = { slug: 'x', title: 'Renta dividendos broker extranjero pérdidas', excerpt: 'Hacienda bolsa' };
    expect(relatedPosts(current, posts, 2)).toHaveLength(2);
  });

  it('no enseña nada si ningún artículo llega al mínimo', () => {
    const current = { slug: 'y', title: 'Backtest de carteras', excerpt: 'Simulador histórico.' };
    expect(relatedPosts(current, posts)).toEqual([]);
    expect(MIN_RELATED_SCORE).toBeGreaterThan(0);
  });

  it('desempata por slug para ser determinista', () => {
    const current = { slug: 'z', title: 'Dividendos retención Renta', excerpt: '' };
    const a = { slug: 'b', title: 'Dividendos retención Renta', excerpt: '' };
    const b = { slug: 'a', title: 'Dividendos retención Renta', excerpt: '' };
    expect(relatedPosts(current, [a, b]).map((p) => p.slug)).toEqual(['a', 'b']);
  });

  it('tolera datos incompletos', () => {
    expect(relatedPosts(null, posts)).toEqual([]);
    expect(relatedPosts({ slug: 'x' }, null)).toEqual([]);
    expect(relatedPosts({ slug: 'x' }, [null, {}, { slug: 'x' }])).toEqual([]);
  });
});
