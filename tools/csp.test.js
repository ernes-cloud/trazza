import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildHeadTags } from '../src/lib/seoHead.js';
import { PUBLIC_PAGES, structuredDataFor } from '../src/lib/siteMeta.js';

/**
 * CSP de las páginas HTML (deploy/nginx/). Hasta el 2026-10-26 `script-src`
 * llevaba 'unsafe-inline' y 'unsafe-eval' (herencia de la plantilla de
 * Hostinger Horizons): con ellos la CSP no frena un XSS. El build no tiene
 * <script> inline ejecutables (los scripts del editor de Horizons son solo de
 * `npm run dev`; el único inline es JSON-LD, que es un bloque de datos y
 * script-src no lo toca) y no hay eval en tiempo de ejecución (pdf.js va con
 * `isEvalSupported: false`), así que basta con 'self'. Medido con Playwright
 * escuchando `securitypolicyviolation` en la web pública y en la demo: 0.
 *
 * Si algo nuevo necesita un inline o un eval, NO se vuelve a abrir: se
 * externaliza a un fichero de /assets o se añade su hash 'sha256-…'.
 */

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const stripComments = (text) => text.split('\n').map((l) => l.replace(/(^|\s)#.*$/, '')).join('\n');

const CSP_RE = /add_header Content-Security-Policy "([^"]+)" always;/g;

/** Todas las CSP que pone la config versionada (snippet de HTML + copia de /share/). */
const allCsps = () => [
  ...stripComments(read('deploy/nginx/snippets/trazza-html-headers.conf')).matchAll(CSP_RE),
  ...stripComments(read('deploy/nginx/trazza.cloud.conf')).matchAll(CSP_RE),
].map((m) => m[1]);

/** "a b; c d" → Map { a → [b], c → [d] } */
function parseCsp(csp) {
  const out = new Map();
  for (const part of csp.split(';').map((s) => s.trim()).filter(Boolean)) {
    const [name, ...values] = part.split(/\s+/);
    expect(out.has(name), `directiva repetida: ${name}`).toBe(false);
    out.set(name, values);
  }
  return out;
}

/** <script> con código ejecutable (sin src y que no sea un bloque de datos JSON). */
function inlineExecutableScripts(html) {
  return [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
    .filter(([, attrs, body]) => !/\bsrc\s*=/.test(attrs) && body.trim() !== '')
    .filter(([, attrs]) => !/type\s*=\s*"application\/(ld\+)?json"/i.test(attrs))
    .map(([tag]) => tag.slice(0, 120));
}

describe('CSP de las páginas HTML', () => {
  const csps = allCsps();

  it('la config pone CSP en el snippet y en /share/, y es la misma', () => {
    expect(csps.length).toBe(2);
    expect(new Set(csps).size).toBe(1);
  });

  it("script-src es solo 'self': ni 'unsafe-inline' ni 'unsafe-eval' ni comodines", () => {
    for (const csp of csps) {
      const d = parseCsp(csp);
      expect(d.get('script-src')).toEqual(["'self'"]);
      // Sin script-src-elem/-attr que la reabran por detrás.
      expect(d.has('script-src-elem')).toBe(false);
      expect(d.has('script-src-attr')).toBe(false);
      // default-src (lo que heredan worker-src, object-src…) tampoco abre nada.
      expect(d.get('default-src')).toEqual(["'self'"]);
      expect(csp).not.toMatch(/'unsafe-eval'|'wasm-unsafe-eval'/);
      expect(csp).not.toMatch(/script-src[^;]*('unsafe-inline'|\*|https?:|data:|blob:)/);
    }
  });

  it("ninguna directiva lleva 'unsafe-*' (M1, auditoría 7f2c915d): style-src incluido", () => {
    for (const csp of csps) {
      expect(csp).not.toMatch(/'unsafe-[a-z-]+'/);
      const d = parseCsp(csp);
      expect(d.get('style-src')).toEqual(["'self'", 'https://fonts.googleapis.com']);
      expect(d.has('style-src-attr')).toBe(false);
      expect(d.has('style-src-elem')).toBe(false);
    }
  });

  it('connect-src no lleva orígenes que nada usa (generativelanguage, n8n.example.invalid)', () => {
    for (const csp of csps) {
      const connect = parseCsp(csp).get('connect-src');
      expect(connect).not.toContain('https://generativelanguage.googleapis.com');
      expect(connect).not.toContain('https://n8n.example.invalid');
    }
  });

  it('el index.html de la app no lleva style="…" ni <style> (style-src sin unsafe-inline)', () => {
    const html = read('index.html');
    expect(html).not.toMatch(/\sstyle="/);
    expect(html).not.toMatch(/<style[\s>]/i);
  });

  it('mantiene los cierres de siempre (frame-ancestors, base-uri, form-action)', () => {
    for (const csp of csps) {
      const d = parseCsp(csp);
      expect(d.get('frame-ancestors')).toEqual(["'none'"]);
      expect(d.get('base-uri')).toEqual(["'self'"]);
      expect(d.get('form-action')).toEqual(["'self'"]);
    }
  });

  it('el index.html de la app no lleva <script> inline ejecutables', () => {
    expect(inlineExecutableScripts(read('index.html'))).toEqual([]);
  });

  it('el <head> que escribe generate-seo solo lleva JSON-LD inline (no lo bloquea script-src)', () => {
    for (const page of PUBLIC_PAGES) {
      const tags = buildHeadTags({
        title: 'T', description: 'D', url: 'https://trazza.cloud' + page.path, siteName: 'Trazza',
        ld: structuredDataFor(page.schema, { title: 'T', description: 'D', url: 'U' }),
      });
      expect(inlineExecutableScripts(tags.join('\n')), page.path).toEqual([]);
    }
  });

  it('los scripts inline del editor de Horizons siguen siendo solo de `npm run dev`', () => {
    const cfg = read('vite.config.js');
    const block = cfg.slice(cfg.indexOf("name: 'add-transform-index-html'"));
    expect(block.slice(0, 600)).toMatch(/apply:\s*'serve'/);
  });

  it('pdf.js se abre con isEvalSupported: false (sin unsafe-eval no puede compilar con new Function)', () => {
    expect(read('src/lib/fileToImages.js')).toMatch(/getDocument\(\{[^}]*isEvalSupported:\s*false/);
  });
});
