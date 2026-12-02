#!/usr/bin/env node
/**
 * Postbuild: SEO estático de las páginas públicas (ver src/lib/seoHead.js).
 *
 *   dist/index.html                              ← <head> de la portada
 *   dist/calculadora-interes-compuesto/index.html ← <head> de la calculadora
 *   dist/blog/<slug>/index.html                  ← uno por artículo publicado
 *   dist/404.html                                ← la 404 (noindex)
 *   dist/app.html                                ← shell neutro de la SPA (/app, /auth)
 *   dist/sitemap.xml, dist/robots.txt
 *
 * Después, tools/prerender.mjs rellena el #root de cada una (salvo app.html).
 * Hoy nginx resuelve `try_files $uri $uri/index.html /index.html`; el estado 404 y el uso
 * de app.html llegarán con deploy/nginx/trazza.cloud.conf cuando se aplique
 * (production.md → "nginx: prerender y 404"). Los textos salen del locale
 * español fusionado (es.public + es.app) y la lista de páginas de
 * src/lib/siteMeta.js, la misma que usa SeoHead en el navegador.
 *
 * El blog se lee de Supabase con la clave PÚBLICA (la policy deja leer los
 * artículos publicados), en tools/blogPosts.js. Si falla, se avisa y se sigue
 * sin él (CI), salvo con REQUIRE_BLOG=1 (build de despliegue), que rompe la build.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITE_URL, SITE_NAME, OG_IMAGE, PUBLIC_PAGES, NOT_FOUND_PAGE, ROBOTS_DISALLOW, absoluteUrl, structuredDataFor, blogPostingLd } from '../src/lib/siteMeta.js';
import { buildHeadTags, injectHead, buildSitemap, buildRobots, outputPathFor, buildAppShell, prepareBaseHtml } from '../src/lib/seoHead.js';
import { loadBlogPosts, selectBlogPosts, writeBlogPages } from './blogPosts.js';
import { loadMergedLocale } from '../src/i18n/loadMergedLocale.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const es = loadMergedLocale('es');
const tr = (key) => key.split('.').reduce((o, k) => o?.[k], es);

// vite.config no carga el .env (ver CLAUDE.md) y este script tampoco lo tiene en
// process.env: se lee a mano, solo las dos variables públicas.
function readPublicEnv() {
  const env = { url: process.env.VITE_SUPABASE_URL, key: process.env.VITE_SUPABASE_ANON_KEY };
  const file = path.join(ROOT, '.env');
  if ((!env.url || !env.key) && fs.existsSync(file)) {
    for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*(VITE_SUPABASE_URL|VITE_SUPABASE_ANON_KEY)\s*=\s*"?([^"\s]+)"?/);
      if (m && m[1] === 'VITE_SUPABASE_URL') env.url ||= m[2];
      if (m && m[1] === 'VITE_SUPABASE_ANON_KEY') env.key ||= m[2];
    }
  }
  return env;
}

function writePage(baseHtml, routePath, { title, description, type, ld, noindex = false, file = outputPathFor(routePath) }) {
  const tags = buildHeadTags({ title, description, url: absoluteUrl(routePath), type, siteName: SITE_NAME, image: OG_IMAGE, ld, noindex });
  const out = path.join(DIST, file);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, injectHead(baseHtml, { title, tags, lang: 'es' }));
}

async function main() {
  const indexPath = path.join(DIST, 'index.html');
  if (!fs.existsSync(indexPath)) throw new Error('dist/index.html no existe: ¿se ejecutó vite build?');
  // Se parte SIEMPRE del HTML original de la build (antes de reescribir la portada).
  // Si el postbuild ya corrió, dist/index.html es la portada prerenderizada:
  // prepareBaseHtml le quita el <head> de Helmet y el #root, o falla.
  const baseHtml = prepareBaseHtml(fs.readFileSync(indexPath, 'utf8'));
  // El shell neutro de la SPA (/app, /auth y blog publicado tras el despliegue):
  // del HTML base, nunca de la portada. El prerender no lo toca.
  fs.writeFileSync(path.join(DIST, 'app.html'), buildAppShell(baseHtml, { title: tr('app.title') }));
  const sitemap = [];

  // Los artículos se leen ANTES de las páginas fijas: el JSON-LD de /blog es un
  // CollectionPage/ItemList con ellos (ver structuredDataFor, schema blog_index).
  const posts = selectBlogPosts(await loadBlogPosts(readPublicEnv()));
  const blogItems = posts.slice(0, 20).map((post) => ({ name: post.title, url: absoluteUrl(`/blog/${post.slug}`) }));

  for (const page of PUBLIC_PAGES) {
    const title = tr(page.titleKey);
    const description = tr(page.descKey);
    if (!title) throw new Error(`[generate-seo] falta la clave ${page.titleKey} en es.public/es.app`);
    const url = absoluteUrl(page.path);
    const items = page.schema === 'blog_index' ? blogItems : undefined;
    writePage(baseHtml, page.path, { title, description, type: 'website', ld: structuredDataFor(page.schema, { title, description, url, items }) });
    // `lastmod` SOLO cuando se conoce la fecha real del contenido (guías →
    // GUIDES_UPDATED). Antes se ponía la fecha de la build en todas: cada build
    // decía a Google que las 25 URLs habían cambiado ese día, y eso hace que
    // ignore el lastmod.
    sitemap.push({ url, lastmod: page.lastmod, changefreq: page.changefreq, priority: page.priority });
  }

  // Los AVISO van por console.warn (stderr; el log del build se captura con 2>&1).
  // Este script es otro proceso y nunca cargó vite.config.js, así que sus warn sí
  // salían; el que se perdía era el de tools/prerender.mjs (ver vite.config.js).
  const written = writeBlogPages(posts, {
    fileFor: (post) => path.join(DIST, outputPathFor(`/blog/${post.slug}`)),
    writeOne: (post) => {
      const routePath = `/blog/${post.slug}`;
      writePage(baseHtml, routePath, {
        title: `${post.title} — ${SITE_NAME}`,
        description: post.excerpt || tr('blog.meta_description'),
        type: 'article',
        ld: [blogPostingLd(post)],
      });
      sitemap.push({ url: absoluteUrl(routePath), lastmod: (post.updated_at || post.created_at || '').slice(0, 10) || undefined, changefreq: 'monthly', priority: '0.6' });
    },
  });

  // La 404: fuera del sitemap y con noindex. Con deploy/nginx/trazza.cloud.conf
  // (`error_page 404 /404.html`, aún sin aplicar) se devolverá con estado 404.
  const nfTitle = tr(NOT_FOUND_PAGE.titleKey);
  if (!nfTitle) throw new Error(`[generate-seo] falta la clave ${NOT_FOUND_PAGE.titleKey} en es.public/es.app`);
  writePage(baseHtml, NOT_FOUND_PAGE.path, { title: nfTitle, description: tr(NOT_FOUND_PAGE.descKey), type: 'website', ld: [], noindex: true, file: '404.html' });

  fs.writeFileSync(path.join(DIST, 'sitemap.xml'), buildSitemap(sitemap));
  fs.writeFileSync(path.join(DIST, 'robots.txt'), buildRobots({ siteUrl: SITE_URL, disallow: ROBOTS_DISALLOW }));
  console.log(`[generate-seo] ${PUBLIC_PAGES.length} páginas + ${written} artículos + 404.html, app.html, sitemap.xml y robots.txt`);
}

main().catch((e) => { console.error(e.message); process.exit(1); });
