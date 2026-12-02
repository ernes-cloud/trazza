/**
 * De dónde llega cada registro — SIN cookies ni analítica.
 *
 * Hasta el 2026-10-04 el panel de embudo contaba altas pero no sabía qué las
 * había traído: la portada, una calculadora, un artículo del blog o la cartera
 * compartida de otro usuario. Sin ese dato no se puede saber qué canal de
 * captación funciona.
 *
 * Cómo, sin rastrear a nadie:
 *  - Al cargar la SPA se anota EN MEMORIA la primera página y el dominio de la
 *    web de origen (nunca la URL completa). No se guarda nada en el navegador:
 *    si la persona se va sin registrarse, el dato desaparece con la pestaña.
 *  - Solo si se registra, viaja con el alta y queda en los metadatos de SU
 *    cuenta (`auth.users.raw_user_meta_data.signup_source`).
 *  - Única excepción, el alta con Google: la redirección a Google borra la
 *    memoria, así que el dato se aparca en sessionStorage justo antes y se
 *    recoge (y se borra) al volver.
 *
 * Node-compatible: `classifySignupSource` la usa también el server (panel de
 * admin), así que la regla de qué es "buscador" o "red social" vive en UN sitio.
 */

const MAX_PATH = 80;
const MAX_UTM = 60;
const SITE_HOSTS = ['trazza.cloud', 'www.trazza.cloud', 'localhost'];
const STASH_KEY = 'trazza_signup_source';

const SEARCH_RE = /(^|\.)(google|bing|duckduckgo|ecosia|yahoo|yandex|qwant|startpage|search\.brave|baidu)\./;
const SOCIAL_RE = /(^|\.)(reddit|x|twitter|t|facebook|fb|instagram|linkedin|lnkd|whatsapp|wa|telegram|youtube|youtu|tiktok|threads|mastodon|bsky|forocoches|meneame)\.(com|org|me|be|co|net|social|app)$/;

/** Ruta normalizada: sin query ni hash; los tokens de carteras compartidas fuera. */
export function normalizePath(path) {
  let p = String(path || '/').split(/[?#]/)[0] || '/';
  if (!p.startsWith('/')) p = `/${p}`;
  if (p.length > 1) p = p.replace(/\/+$/, '');
  if (p === '/share' || p.startsWith('/share/')) return '/share';
  if (p === '/app' || p.startsWith('/app/')) return '/app';
  return p.slice(0, MAX_PATH);
}

/** Dominio de la web de origen, o null si es la propia web o no hay. */
export function referrerHost(referrer) {
  if (!referrer) return null;
  let host;
  try { host = new URL(referrer).hostname.toLowerCase(); } catch { return null; }
  if (!host || SITE_HOSTS.includes(host)) return null;
  return host.replace(/^www\./, '').slice(0, MAX_PATH);
}

const cleanUtm = (v) => {
  const s = String(v || '').trim().replace(/[^\w.\-]/g, '').slice(0, MAX_UTM);
  return s || null;
};

/** Primera visita a partir de la URL de entrada y el `document.referrer`. */
export function buildFirstTouch({ href, referrer } = {}) {
  let url;
  try { url = new URL(href); } catch { url = null; }
  const params = url ? url.searchParams : new URLSearchParams();
  const touch = {
    landing: normalizePath(url ? url.pathname : '/'),
    ref: referrerHost(referrer),
  };
  for (const k of ['utm_source', 'utm_medium', 'utm_campaign']) {
    const v = cleanUtm(params.get(k));
    if (v) touch[k] = v;
  }
  return touch;
}

/**
 * Canal de un registro, para agrupar en el panel de admin.
 * @returns {'unknown'|'campaign'|'search'|'social'|'referral'|'share'|'blog'|'tools'|'direct'}
 */
export function classifySignupSource(source) {
  if (!source || typeof source !== 'object') return 'unknown';
  if (source.utm_source) return 'campaign';
  const ref = String(source.ref || '').toLowerCase();
  if (ref) {
    if (SEARCH_RE.test(ref)) return 'search';
    if (SOCIAL_RE.test(ref)) return 'social';
    return 'referral';
  }
  const landing = String(source.landing || '/');
  if (landing === '/share') return 'share';
  if (landing === '/blog' || landing.startsWith('/blog/')) return 'blog';
  if (landing.startsWith('/calculadora-')) return 'tools';
  return 'direct';
}

// ── Estado del navegador (solo en memoria) ──────────────────────────────────

let firstTouch = null;
let lastPublicPage = null;

/** Se llama una vez al arrancar la SPA, antes de que el router toque la URL. */
export function captureFirstTouch(win = typeof window !== 'undefined' ? window : null) {
  if (firstTouch || !win) return firstTouch;
  try {
    firstTouch = buildFirstTouch({ href: win.location.href, referrer: win.document?.referrer });
  } catch {
    firstTouch = null;
  }
  return firstTouch;
}

/** Última página pública vista antes de ir a registrarse. */
export function notePublicPage(pathname) {
  const p = normalizePath(pathname);
  if (p === '/auth' || p === '/app') return;
  lastPublicPage = p;
}

/** Lo que viaja con el alta. */
export function currentSignupSource(lang) {
  const touch = firstTouch || { landing: null, ref: null };
  const source = { ...touch };
  if (lastPublicPage && lastPublicPage !== touch.landing) source.last_page = lastPublicPage;
  if (lang) source.lang = String(lang).slice(0, 5);
  return source;
}

/** Alta con Google: aparca el origen antes de salir hacia Google. */
export function stashSignupSource(lang) {
  try { sessionStorage.setItem(STASH_KEY, JSON.stringify(currentSignupSource(lang))); } catch { /* sin almacenamiento: se pierde el dato, no el alta */ }
}

/** Lo recoge al volver y lo borra: nunca sobrevive a su uso. */
export function takeStashedSignupSource() {
  try {
    const raw = sessionStorage.getItem(STASH_KEY);
    if (!raw) return null;
    sessionStorage.removeItem(STASH_KEY);
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

/** Solo para tests. */
export function _resetSignupSourceState() {
  firstTouch = null;
  lastPublicPage = null;
}
