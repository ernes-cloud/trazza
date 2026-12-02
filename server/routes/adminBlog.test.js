import { describe, it, expect } from 'vitest';
import { slugify } from './adminBlog.js';

describe('slugify', () => {
  it('lowercases, strips accents and replaces separators with hyphens', () => {
    expect(slugify('Mejoras de julio: ¡ajustes, distribución y Wallet Map!'))
      .toBe('mejoras-de-julio-ajustes-distribucion-y-wallet-map');
  });

  it('trims leading/trailing hyphens', () => {
    expect(slugify('  --Édición nº 5--  ')).toBe('edicion-n-5');
  });

  it('returns empty string for empty/invalid input (caller rejects it)', () => {
    expect(slugify('')).toBe('');
    expect(slugify('¡¡¡')).toBe('');
    expect(slugify(null)).toBe('');
  });

  it('caps length at 80 chars without a trailing hyphen', () => {
    const long = 'palabra '.repeat(30);
    const slug = slugify(long);
    expect(slug.length).toBeLessThanOrEqual(80);
    expect(slug.endsWith('-')).toBe(false);
  });
});
