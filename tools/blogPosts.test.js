import { describe, it, expect, vi } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadBlogPosts, blogMinPosts, selectBlogPosts, writeBlogPages } from './blogPosts.js';

const creds = { url: 'https://x.supabase.co', key: 'anon' };
const okFetch = (rows) => vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => rows });

describe('tools/blogPosts · loadBlogPosts', () => {
  it('devuelve los artículos publicados', async () => {
    const logger = { warn: vi.fn() };
    const rows = [{ slug: 'a', title: 'A' }];
    await expect(loadBlogPosts({ ...creds, env: {}, fetchImpl: okFetch(rows), logger })).resolves.toEqual(rows);
    expect(logger.warn).not.toHaveBeenCalled();
  });

  it('sin REQUIRE_BLOG, un fallo AVISA y sigue sin artículos (CI: verify y e2e-smoke no tienen Supabase)', async () => {
    const logger = { warn: vi.fn() };
    const fetchImpl = vi.fn().mockResolvedValue({ ok: false, status: 401 });
    await expect(loadBlogPosts({ ...creds, env: {}, fetchImpl, logger })).resolves.toEqual([]);
    expect(logger.warn.mock.calls.flat().join(' ')).toMatch(/\[generate-seo\] AVISO: no se pudieron leer los artículos \(HTTP 401\)/);

    const logger2 = { warn: vi.fn() };
    await expect(loadBlogPosts({ url: '', key: '', env: {}, fetchImpl, logger: logger2 })).resolves.toEqual([]);
    expect(logger2.warn.mock.calls.flat().join(' ')).toMatch(/AVISO: sin credenciales/);
  });

  it('con REQUIRE_BLOG=1 un fallo de lectura FALLA: si no, c2 (--delete) borraría los artículos del VPS', async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new Error('fetch failed'));
    await expect(loadBlogPosts({ ...creds, env: { REQUIRE_BLOG: '1' }, fetchImpl, logger: { warn: vi.fn() } }))
      .rejects.toThrow(/REQUIRE_BLOG=1.*no se pudieron leer los artículos \(fetch failed\)/);
  });

  it('con REQUIRE_BLOG=1 y sin credenciales también FALLA', async () => {
    await expect(loadBlogPosts({ url: undefined, key: undefined, env: { REQUIRE_BLOG: '1' }, fetchImpl: vi.fn(), logger: { warn: vi.fn() } }))
      .rejects.toThrow(/REQUIRE_BLOG=1.*sin credenciales/);
  });

  it('con REQUIRE_BLOG=1 una respuesta que no es una lista FALLA (no se toma por "0 artículos")', async () => {
    await expect(loadBlogPosts({ ...creds, env: { REQUIRE_BLOG: '1' }, fetchImpl: okFetch({ message: 'x' }), logger: { warn: vi.fn() } }))
      .rejects.toThrow(/REQUIRE_BLOG=1/);
  });

  // Caso G5 de la 5.ª revisión: una policy que no deja leer devuelve [] SIN error. Con
  // 0 artículos el build daba «BUILD OK» y c2 (--delete) habría borrado los 6 del VPS.
  it('con REQUIRE_BLOG=1 una lista VACÍA falla (BLOG_MIN_POSTS vale 1 por defecto)', async () => {
    await expect(loadBlogPosts({ ...creds, env: { REQUIRE_BLOG: '1' }, fetchImpl: okFetch([]), logger: { warn: vi.fn() } }))
      .rejects.toThrow(/REQUIRE_BLOG=1.*0 artículos.*BLOG_MIN_POSTS=1/);
  });

  it('con REQUIRE_BLOG=1 y BLOG_MIN_POSTS=0, una lista vacía pasa sin AVISO', async () => {
    const logger = { warn: vi.fn() };
    await expect(loadBlogPosts({ ...creds, env: { REQUIRE_BLOG: '1', BLOG_MIN_POSTS: '0' }, fetchImpl: okFetch([]), logger }))
      .resolves.toEqual([]);
    expect(logger.warn).not.toHaveBeenCalled();
  });

  it('con REQUIRE_BLOG=1, menos artículos que BLOG_MIN_POSTS falla; los mismos o más pasan', async () => {
    const rows = [{ slug: 'a' }, { slug: 'b' }];
    const env = (n) => ({ REQUIRE_BLOG: '1', BLOG_MIN_POSTS: n });
    await expect(loadBlogPosts({ ...creds, env: env('3'), fetchImpl: okFetch(rows), logger: { warn: vi.fn() } }))
      .rejects.toThrow(/2 artículos.*BLOG_MIN_POSTS=3/);
    await expect(loadBlogPosts({ ...creds, env: env('2'), fetchImpl: okFetch(rows), logger: { warn: vi.fn() } })).resolves.toEqual(rows);
  });

  it.each(['-1', '1.5', 'abc', ' ', '1e2', '0x2'])('con REQUIRE_BLOG=1, BLOG_MIN_POSTS=%j inválido FALLA sin leer Supabase', async (v) => {
    const fetchImpl = okFetch([{ slug: 'a' }, { slug: 'b' }]);
    await expect(loadBlogPosts({ ...creds, env: { REQUIRE_BLOG: '1', BLOG_MIN_POSTS: v }, fetchImpl, logger: { warn: vi.fn() } }))
      .rejects.toThrow(/BLOG_MIN_POSTS/);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('sin REQUIRE_BLOG, una lista vacía AVISA y sigue (y BLOG_MIN_POSTS no cuenta, ni siquiera inválido)', async () => {
    const logger = { warn: vi.fn() };
    await expect(loadBlogPosts({ ...creds, env: { BLOG_MIN_POSTS: 'abc' }, fetchImpl: okFetch([]), logger })).resolves.toEqual([]);
    expect(logger.warn.mock.calls.flat().join(' ')).toMatch(/\[generate-seo\] AVISO: .*0 artículos/);
  });
});

describe('tools/blogPosts · blogMinPosts', () => {
  it('sin REQUIRE_BLOG no hay mínimo; con él, 1 por defecto o el entero ≥ 0 de BLOG_MIN_POSTS', () => {
    expect(blogMinPosts({})).toBe(0);
    expect(blogMinPosts({ BLOG_MIN_POSTS: '7' })).toBe(0);
    expect(blogMinPosts({ REQUIRE_BLOG: '1' })).toBe(1);
    expect(blogMinPosts({ REQUIRE_BLOG: '1', BLOG_MIN_POSTS: '' })).toBe(1);
    expect(blogMinPosts({ REQUIRE_BLOG: '1', BLOG_MIN_POSTS: '0' })).toBe(0);
    expect(blogMinPosts({ REQUIRE_BLOG: '1', BLOG_MIN_POSTS: '6' })).toBe(6);
    expect(() => blogMinPosts({ REQUIRE_BLOG: '1', BLOG_MIN_POSTS: '-1' })).toThrow(/BLOG_MIN_POSTS/);
  });
});

describe('tools/blogPosts · slugs inválidos y páginas escritas (6.ª revisión, hallazgo 2)', () => {
  const rows = [
    { slug: 'valido-uno' }, { slug: 'fiscalidad-año-2026' }, { slug: '../../escape' },
    { slug: 'con espacio' }, { slug: 'valido-dos' }, { slug: null }, {},
  ];

  it('con REQUIRE_BLOG=1 un slug inválido es un error explícito que los nombra', () => {
    expect(() => selectBlogPosts(rows, { env: { REQUIRE_BLOG: '1' }, logger: { warn: vi.fn() } }))
      .toThrow(/REQUIRE_BLOG=1 y 5 artículo\(s\) con slug inválido.*"fiscalidad-año-2026".*"\.\.\/\.\.\/escape".*"con espacio"/);
  });

  it('sin REQUIRE_BLOG, AVISO con los nombres y solo se devuelven los válidos', () => {
    const logger = { warn: vi.fn() };
    expect(selectBlogPosts(rows, { env: {}, logger }).map((p) => p.slug)).toEqual(['valido-uno', 'valido-dos']);
    expect(logger.warn.mock.calls.flat().join('\n')).toMatch(/AVISO: 5 artículo\(s\) con slug inválido/);
  });

  it('todos válidos: ni error ni AVISO', () => {
    const logger = { warn: vi.fn() };
    const ok = [{ slug: 'a-1' }, { slug: 'B-2' }];
    expect(selectBlogPosts(ok, { env: { REQUIRE_BLOG: '1' }, logger })).toEqual(ok);
    expect(logger.warn).not.toHaveBeenCalled();
  });

  it('writeBlogPages cuenta las páginas ESCRITAS y falla si una válida no queda en disco', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'blog-pages-'));
    try {
      const fileFor = (p) => path.join(dir, 'blog', p.slug, 'index.html');
      const writeOne = (p) => { fs.mkdirSync(path.dirname(fileFor(p)), { recursive: true }); fs.writeFileSync(fileFor(p), 'x'); };
      expect(writeBlogPages([{ slug: 'a' }, { slug: 'b' }], { writeOne, fileFor })).toBe(2);
      const flaky = (p) => { if (p.slug !== 'pierde') writeOne(p); };
      expect(() => writeBlogPages([{ slug: 'c' }, { slug: 'pierde' }], { writeOne: flaky, fileFor }))
        .toThrow(/el artículo "pierde" no se escribió/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
