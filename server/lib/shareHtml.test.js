import { describe, it, expect } from 'vitest';
import { shareHtmlCandidates, normalizeShareBase, readShareBase } from './shareHtml.js';
import { injectRoot, PRERENDER_START, PRERENDER_END } from '../../src/lib/prerender.js';

const SHELL = '<!doctype html><html lang="es"><head><title>Trazza</title></head><body><div id="root"></div><script type="module" src="/assets/index.js"></script></body></html>';
const HOME = injectRoot(SHELL, '<main><h1>Controla tu cartera</h1></main>', '/');

describe('shareHtmlCandidates', () => {
  it('ordena: WEB_APP_HTML, app.html hermano, app.html del VPS, WEB_INDEX_HTML, dist/app.html y las portadas por defecto', () => {
    const list = shareHtmlCandidates({ env: { WEB_APP_HTML: '/x/app.html', WEB_INDEX_HTML: '/y/index.html' }, distDir: '/repo/dist' });
    expect(list).toEqual([
      '/x/app.html',
      '/y/app.html',
      '/srv/webroot/app.html',
      '/y/index.html',
      '/repo/dist/app.html',
      '/srv/webroot/index.html',
      '/repo/dist/index.html',
    ]);
  });
  it('dist/app.html NO gana a WEB_INDEX_HTML aunque esta no tenga un app.html al lado', () => {
    // Antes dist/app.html iba antes que WEB_INDEX_HTML: un despliegue que apuntaba
    // /share a otra portada acababa sirviendo el shell de dist/ (otro build, otros chunks).
    const list = shareHtmlCandidates({ env: { WEB_INDEX_HTML: '/y/index.html' }, distDir: '/repo/dist' });
    expect(list.indexOf('/y/index.html')).toBeLessThan(list.indexOf('/repo/dist/app.html'));
    // …pero el shell del VPS sí gana a una portada configurada (2.ª revisión, punto 5).
    expect(list.indexOf('/srv/webroot/app.html')).toBeLessThan(list.indexOf('/y/index.html'));
  });
  it('con WEB_INDEX_HTML apuntando a la portada del VPS, el app.html del VPS va antes que esa portada', () => {
    const list = shareHtmlCandidates({ env: { WEB_INDEX_HTML: '/srv/webroot/index.html' }, distDir: '/repo/dist' });
    expect(list).toEqual([
      '/srv/webroot/app.html',
      '/srv/webroot/index.html',
      '/repo/dist/app.html',
      '/repo/dist/index.html',
    ]);
  });
  it('sin variables (producción, comprobado el 2026-10-18): primero el app.html del VPS', () => {
    expect(shareHtmlCandidates({ env: {}, distDir: '/srv/dist' })).toEqual([
      '/srv/webroot/app.html',
      '/srv/dist/app.html',
      '/srv/webroot/index.html',
      '/srv/dist/index.html',
    ]);
  });
  it.each([
    [{}],
    [{ WEB_APP_HTML: '/x/app.html' }],
    [{ WEB_INDEX_HTML: '/y/index.html' }],
    [{ WEB_APP_HTML: '/x/app.html', WEB_INDEX_HTML: '/y/index.html' }],
  ])('con env %j, en cada directorio app.html va antes que su index.html', (env) => {
    const list = shareHtmlCandidates({ env, distDir: '/repo/dist' });
    for (const [i, f] of list.entries()) {
      if (!f.endsWith('/index.html')) continue;
      const sibling = list.indexOf(f.replace(/index\.html$/, 'app.html'));
      if (sibling !== -1) expect(sibling, f).toBeLessThan(i);
    }
  });
  it('omite las variables de entorno vacías', () => {
    const list = shareHtmlCandidates({ env: { WEB_APP_HTML: '', WEB_INDEX_HTML: '' }, distDir: '/repo/dist' });
    expect(list[0]).toBe('/srv/webroot/app.html');
    expect(list).toHaveLength(4);
  });
});

describe('normalizeShareBase', () => {
  it('deja intacto un shell con #root vacío', () => {
    expect(normalizeShareBase(SHELL)).toBe(SHELL);
  });
  it('vacía el #root de un index.html prerenderizado (la home no se cuela en /share)', () => {
    const out = normalizeShareBase(HOME);
    expect(out).toContain('<div id="root"></div>');
    expect(out).not.toContain('Controla tu cartera');
    expect(out).not.toContain(PRERENDER_START);
    expect(out).not.toContain(PRERENDER_END);
    expect(out).not.toContain('data-prerender-path');
    expect(out).toContain('/assets/index.js');
  });
  it('quita un data-prerender-path suelto en un #root sin contenido', () => {
    const html = SHELL.replace('<div id="root"></div>', '<div id="root" data-prerender-path="/"></div>');
    expect(normalizeShareBase(html)).toBe(SHELL);
  });
  it('devuelve null si no puede garantizar un #root vacío', () => {
    expect(normalizeShareBase('<html><body><p>sin root</p></body></html>')).toBeNull();
    const roto = SHELL.replace('<div id="root"></div>', `<div id="root">${PRERENDER_START}<p>a medias</p></div>`);
    expect(normalizeShareBase(roto)).toBeNull();
    expect(normalizeShareBase('')).toBeNull();
    expect(normalizeShareBase(null)).toBeNull();
  });
});

describe('readShareBase', () => {
  const reader = (files) => async (file) => {
    if (!(file in files)) throw Object.assign(new Error('ENOENT'), { code: 'ENOENT' });
    return files[file];
  };

  it('prefiere app.html aunque index.html exista', async () => {
    const files = { '/d/app.html': SHELL.replace('Trazza', 'App'), '/d/index.html': HOME };
    const out = await readShareBase(['/d/app.html', '/d/index.html'], reader(files));
    expect(out).toEqual({ file: '/d/app.html', html: SHELL.replace('Trazza', 'App') });
  });
  it('sin app.html cae a index.html con #root vacío', async () => {
    const out = await readShareBase(['/d/app.html', '/d/index.html'], reader({ '/d/index.html': HOME }));
    expect(out.file).toBe('/d/index.html');
    expect(out.html).toContain('<div id="root"></div>');
    expect(out.html).not.toContain('Controla tu cartera');
  });
  it('salta un candidato que no se puede normalizar', async () => {
    const files = { '/d/app.html': '<html>roto</html>', '/d/index.html': HOME };
    const out = await readShareBase(['/d/app.html', '/d/index.html'], reader(files));
    expect(out.file).toBe('/d/index.html');
  });
  it('devuelve null si ningún candidato sirve', async () => {
    expect(await readShareBase(['/a', '/b'], reader({}))).toBeNull();
  });
});
