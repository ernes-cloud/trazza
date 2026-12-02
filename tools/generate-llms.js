#!/usr/bin/env node
/**
 * Escribe `public/llms.txt`: el índice que leen los rastreadores de asistentes
 * (ChatGPT, Perplexity, Claude) para saber qué hay en el sitio.
 *
 * Antes este script buscaba `<Helmet>` página a página en `src/pages` y sacaba
 * la ruta de `<Route>` en `App.jsx`. Como las páginas públicas pasaron a
 * `SeoHead` y el router a `PUBLIC_ROUTES`, el resultado era el peor posible en
 * producción: entradas «Untitled Page» sin descripción y rutas PRIVADAS de la
 * app (`/dashboard`, `/admindashboard`, `/cartera`) vendidas como páginas
 * públicas.
 *
 * Ahora usa la misma fuente que el sitemap y el HTML estático (`PUBLIC_PAGES`)
 * y los textos en español de i18n, así que no puede desviarse de lo publicado.
 */
import fs from 'fs';
import path from 'path';
import { PUBLIC_PAGES, PUBLIC_TOOLS, SITE_NAME, SITE_URL, absoluteUrl } from '../src/lib/siteMeta.js';

const SUMMARY = 'Seguimiento de cartera de inversión multi-broker para residentes en España: acciones, ETF y fondos de varios brókers en una sola vista, rentabilidad real y coste FIFO, con calculadoras fiscales gratuitas y guías de importación.';

/** Texto de una clave i18n con puntos («div_calc.title») o undefined. */
export function lookup(messages, key) {
  return key.split('.').reduce((node, part) => (node && typeof node === 'object' ? node[part] : undefined), messages);
}

const TOOL_PATHS = new Set(PUBLIC_TOOLS.map((tool) => tool.path));

/** Sección de una ruta pública, en el orden en que se publica el índice. */
function sectionFor(pagePath) {
  if (pagePath === '/') return 'inicio';
  if (TOOL_PATHS.has(pagePath)) return 'herramientas';
  if (pagePath === '/blog' || pagePath.startsWith('/blog/')) return 'blog';
  if (pagePath === '/guias' || pagePath.startsWith('/guias/')) return 'guias';
  return 'legal';
}

const SECTIONS = [
  ['herramientas', 'Herramientas gratuitas'],
  ['guias', 'Guías por bróker'],
  ['blog', 'Blog'],
  ['legal', 'Legal y contacto'],
];

/**
 * Texto de `llms.txt` a partir de las páginas públicas y un traductor.
 * Puro: los tests le pasan los textos a mano.
 */
export function buildLlmsTxt(pages, t, { siteUrl = SITE_URL, siteName = SITE_NAME, summary = SUMMARY } = {}) {
  const lines = [`# ${siteName}`, '', `> ${summary}`, ''];
  const home = pages.find((page) => page.path === '/');
  if (home) lines.push(`- [${t(home.titleKey)}](${absoluteUrl('/')}): ${t(home.descKey)}`, '');

  for (const [id, heading] of SECTIONS) {
    const entries = pages
      .filter((page) => page.path !== '/' && sectionFor(page.path) === id)
      .sort((a, b) => a.path.localeCompare(b.path));
    if (entries.length === 0) continue;
    lines.push(`## ${heading}`, '');
    for (const page of entries) {
      lines.push(`- [${t(page.titleKey)}](${siteUrl}${page.path}): ${t(page.descKey)}`);
    }
    lines.push('');
  }

  return `${lines.join('\n').trimEnd()}\n`;
}

/**
 * Fichero de textos públicos. En `integracion/2026-12-01` el es.json se partió
 * en `es.public.json` (páginas públicas) y `es.app.json` (la app privada): se
 * prefiere el primero y se cae a `es.json` para las ramas aún sin dividir. Si
 * no, al integrar este script leería un fichero que ya no tiene las claves
 * públicas y el prebuild fallaría en cada build.
 */
export function localeFilePath(root = process.cwd()) {
  const dir = path.join(root, 'src', 'i18n', 'locales');
  for (const name of ['es.public.json', 'es.json']) {
    const file = path.join(dir, name);
    if (fs.existsSync(file)) return file;
  }
  return path.join(dir, 'es.json');
}

/** Mensajes en español de la web pública (ver localeFilePath). */
export function readMessages(root = process.cwd()) {
  return JSON.parse(fs.readFileSync(localeFilePath(root), 'utf8'));
}

function main() {
  const messages = readMessages(process.cwd());
  const localeFile = path.basename(localeFilePath(process.cwd()));
  const t = (key) => {
    const value = lookup(messages, key);
    if (typeof value !== 'string') throw new Error(`llms.txt: falta el texto «${key}» en ${localeFile}`);
    return value.replace(/\s+/g, ' ').trim();
  };

  const output = buildLlmsTxt(PUBLIC_PAGES, t);
  const outputPath = path.join(process.cwd(), 'public', 'llms.txt');
  fs.writeFileSync(outputPath, output, 'utf8');
  console.log(`[llms] ${PUBLIC_PAGES.length} páginas → public/llms.txt`);
}

const isMainModule = import.meta.url === `file://${process.argv[1]}`;

if (isMainModule) {
  main();
}
