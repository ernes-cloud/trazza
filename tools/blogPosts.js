import fs from 'node:fs';

/**
 * Artículos publicados del blog para el postbuild (tools/generate-seo.js).
 *
 * Se leen de Supabase con la clave PÚBLICA (la policy deja leer los publicados).
 * Sin REQUIRE_BLOG, si fallan o no hay ninguno se avisa y se sigue sin ellos: los
 * jobs verify y e2e-smoke del CI compilan con credenciales de relleno y no pueden
 * caerse por el blog. Con REQUIRE_BLOG=1 (lo pone `npm run build:deploy`,
 * del plan de despliegue) el fallo rompe la build, y también una lista con menos de
 * BLOG_MIN_POSTS artículos (1 por defecto): un dist/ sin blog/<slug>/ publicado con
 * el rsync --delete de c2 borraría los artículos del VPS. Una policy que no deja
 * leer devuelve `[]` SIN error (caso G5 de la 5.ª revisión): por eso el mínimo.
 *
 * Los AVISO van por warn (stderr; el log del build se captura con 2>&1).
 */

/**
 * Mínimo de artículos que exige un build de despliegue. Sin REQUIRE_BLOG=1, 0 (no
 * se mira BLOG_MIN_POSTS). Con él, BLOG_MIN_POSTS (entero ≥ 0 en decimal) o 1 si
 * no viene; un valor inválido lanza. Lo usan generate-seo (vía loadBlogPosts) y
 * tools/buildDeploy.mjs para contar dist/blog: una sola definición.
 */
export function blogMinPosts(env = process.env) {
  if (env.REQUIRE_BLOG !== '1') return 0;
  const raw = env.BLOG_MIN_POSTS;
  if (raw === undefined || raw === '') return 1;
  if (!/^\d+$/.test(raw)) throw new Error(`BLOG_MIN_POSTS tiene que ser un entero ≥ 0: ${JSON.stringify(raw)}`);
  return Number(raw);
}

export async function loadBlogPosts({ url, key, env = process.env, fetchImpl = fetch, logger = console } = {}) {
  const required = env.REQUIRE_BLOG === '1';
  let min;
  try {
    min = blogMinPosts(env);
  } catch (e) {
    throw new Error(`[generate-seo] REQUIRE_BLOG=1 y ${e.message}`);
  }
  const fail = (msg) => {
    if (required) throw new Error(`[generate-seo] REQUIRE_BLOG=1 y ${msg}: no se publica un dist/ sin blog`);
    logger.warn(`[generate-seo] AVISO: ${msg}: sitemap sin artículos`);
    return [];
  };
  if (!url || !key) return fail('sin credenciales públicas de Supabase');
  let rows;
  try {
    const r = await fetchImpl(`${url}/rest/v1/blog_posts?select=slug,title,excerpt,updated_at,created_at&published=eq.true&order=created_at.desc`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(10_000),
    });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    rows = await r.json();
    if (!Array.isArray(rows)) throw new Error('la respuesta no es una lista');
  } catch (e) {
    return fail(`no se pudieron leer los artículos (${e.message})`);
  }
  if (required) {
    if (rows.length < min) fail(`solo hay ${rows.length} artículos publicados y BLOG_MIN_POSTS=${min}`);
  } else if (!rows.length) {
    fail('0 artículos publicados (¿una policy que no deja leer?)');
  }
  return rows;
}

/** Slug que puede ser una carpeta de dist/blog/: solo [a-z0-9-] (ni eñe, ni espacio, ni ../). */
export const BLOG_SLUG_RE = /^[a-z0-9-]+$/i;

/**
 * Separa los artículos con slug válido. Un slug inválido (`fiscalidad-año-2026`,
 * `con espacio`, `../../escape`) no se puede escribir en dist/ y antes se saltaba EN
 * SILENCIO (6.ª revisión, hallazgo 2: «BUILD OK» con 5 filas y 2 páginas). Con
 * REQUIRE_BLOG=1 es un error explícito (exit 1 del postbuild); sin él, un AVISO.
 */
export function selectBlogPosts(posts, { env = process.env, logger = console } = {}) {
  const invalid = posts.filter((p) => typeof p?.slug !== 'string' || !BLOG_SLUG_RE.test(p.slug));
  if (invalid.length) {
    const msg = `${invalid.length} artículo(s) con slug inválido (solo [a-z0-9-]): `
      + invalid.map((p) => JSON.stringify(p?.slug ?? null)).join(', ');
    if (env.REQUIRE_BLOG === '1') throw new Error(`[generate-seo] REQUIRE_BLOG=1 y ${msg}: no se escriben y no se publica un dist/ sin ellos`);
    logger.warn(`[generate-seo] AVISO: ${msg}: no se escriben`);
  }
  return posts.filter((p) => !invalid.includes(p));
}

/**
 * Escribe un artículo con `writeOne(post)` y comprueba que su fichero (`fileFor(post)`)
 * existe de verdad. Devuelve cuántos se ESCRIBIERON (no cuántas filas llegaron): ese
 * número es el que imprime generate-seo y el que lee el bloque b) como N. Si uno válido
 * no queda escrito, lanza.
 */
export function writeBlogPages(posts, { writeOne, fileFor, exists = fs.existsSync }) {
  let written = 0;
  for (const post of posts) {
    writeOne(post);
    const file = fileFor(post);
    if (!exists(file)) throw new Error(`[generate-seo] el artículo ${JSON.stringify(post.slug)} no se escribió (${file})`);
    written += 1;
  }
  return written;
}
