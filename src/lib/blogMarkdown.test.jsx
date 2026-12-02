import { describe, it, expect } from 'vitest';
import { parseMarkdownBlocks, renderInline } from './blogMarkdown';

describe('parseMarkdownBlocks', () => {
  it('parses headings, paragraphs and lists', () => {
    const md = [
      '## Ajustes',
      '',
      'Primer párrafo con texto.',
      'Misma frase continúa.',
      '',
      '- punto uno',
      '- punto dos',
      '',
      '### Detalle',
      'Otro párrafo.',
    ].join('\n');

    expect(parseMarkdownBlocks(md)).toEqual([
      { type: 'h2', text: 'Ajustes' },
      { type: 'p', text: 'Primer párrafo con texto. Misma frase continúa.' },
      { type: 'ul', items: ['punto uno', 'punto dos'] },
      { type: 'h3', text: 'Detalle' },
      { type: 'p', text: 'Otro párrafo.' },
    ]);
  });

  it('treats # as h2 (single article page already has the h1 title)', () => {
    expect(parseMarkdownBlocks('# Título')).toEqual([{ type: 'h2', text: 'Título' }]);
  });

  it('a list right after a paragraph closes the paragraph', () => {
    expect(parseMarkdownBlocks('texto\n- item')).toEqual([
      { type: 'p', text: 'texto' },
      { type: 'ul', items: ['item'] },
    ]);
  });

  it('handles CRLF and empty input', () => {
    expect(parseMarkdownBlocks('hola\r\n\r\nmundo')).toEqual([
      { type: 'p', text: 'hola' },
      { type: 'p', text: 'mundo' },
    ]);
    expect(parseMarkdownBlocks('')).toEqual([]);
    expect(parseMarkdownBlocks(null)).toEqual([]);
  });
});

describe('renderInline', () => {
  it('renders **bold** as <strong>', () => {
    const parts = renderInline('esto es **importante** hoy');
    const strong = parts.find(p => p?.type === 'strong');
    expect(strong).toBeTruthy();
    expect(strong.props.children).toBe('importante');
  });

  it('renders [text](url) as a link', () => {
    const parts = renderInline('ver [contacto](/contact) aquí');
    const a = parts.find(p => p?.type === 'a');
    expect(a.props.href).toBe('/contact');
    expect(a.props.children).toBe('contacto');
    expect(a.props.target).toBeUndefined(); // internal link: same tab
  });

  it('external links open in a new tab with rel noopener', () => {
    const parts = renderInline('[docs](https://example.test)');
    const a = parts.find(p => p?.type === 'a');
    expect(a.props.target).toBe('_blank');
    expect(a.props.rel).toBe('noopener noreferrer');
  });

  it('plain text passes through untouched', () => {
    expect(renderInline('sin formato')).toEqual(['sin formato']);
  });
});
