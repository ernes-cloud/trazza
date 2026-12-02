import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * La config de nginx versionada (deploy/nginx/) es lo que hace que el prerender
 * sirva: 404 real para lo que no existe, shell neutro (app.html) para la app y
 * los artículos nuevos del blog, y la MISMA CSP en todas las páginas HTML.
 * Este test no arranca nginx: lee el fichero y comprueba esas piezas.
 */

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CONF_PATH = path.join(ROOT, 'deploy/nginx/trazza.cloud.conf');
const SNIPPET_PATH = path.join(ROOT, 'deploy/nginx/snippets/trazza-html-headers.conf');
const HTML_SNIPPET_INCLUDE = 'include snippets/trazza-html-headers.conf;';

/** Quita los comentarios `# …` (el texto de los comentarios no es config). */
const stripComments = (text) => text.split('\n').map((l) => l.replace(/(^|\s)#.*$/, '')).join('\n');

/** Bloques `location <match> { … }` del server HTTPS, con su cuerpo (sin anidar). */
function parseLocations(text) {
  const out = new Map();
  const re = /location\s+([^{]+?)\s*\{/g;
  let m;
  while ((m = re.exec(text))) {
    let depth = 1;
    let i = re.lastIndex;
    while (depth > 0 && i < text.length) {
      if (text[i] === '{') depth += 1;
      else if (text[i] === '}') depth -= 1;
      i += 1;
    }
    out.set(m[1].replace(/\s+/g, ' ').trim(), text.slice(re.lastIndex, i - 1));
  }
  return out;
}

/** Lo que hay a nivel de server (fuera de cualquier location) en el bloque 443. */
function serverLevel(text) {
  const start = text.indexOf('listen 443');
  expect(start).toBeGreaterThan(-1);
  let depth = 0;
  let out = '';
  for (let i = start; i < text.length; i += 1) {
    const c = text[i];
    if (c === '{') { depth += 1; continue; }
    if (c === '}') { if (depth === 0) break; depth -= 1; continue; }
    if (depth === 0) out += c;
  }
  return out;
}

const conf = stripComments(fs.readFileSync(CONF_PATH, 'utf8'));
const snippet = stripComments(fs.readFileSync(SNIPPET_PATH, 'utf8'));
const locations = parseLocations(conf);

const HTML_LOCATIONS = ['= /index.html', '/', '= /app', '^~ /app/', '= /auth', '^~ /blog/'];
const SHELL_LOCATIONS = ['= /app', '^~ /app/', '= /auth', '^~ /blog/'];

describe('deploy/nginx/trazza.cloud.conf', () => {
  it('a nivel de server, una URL que no existe se responde con dist/404.html y estado 404', () => {
    expect(serverLevel(conf)).toMatch(/^\s*error_page\s+404\s+\/404\.html;/m);
  });

  describe('ficheros con punto (/.htaccess, /.git, /.env…)', () => {
    const DOTFILE_IF = 'if ($uri ~ "/\\.(?!well-known/)") { return 404; }';

    it('se responden con 404 desde un `if` a nivel de server, salvo /.well-known/', () => {
      // A nivel de server y no como location regex: las locations `^~` y `=` cortan
      // la búsqueda de regex (/app/.env, /blog/.git/… se las saltarían).
      expect(conf).toContain(DOTFILE_IF);
      expect(serverLevel(conf)).toContain('if ($uri ~ "/\\.(?!well-known/)")');
      for (const [loc, body] of locations) expect(body, `location ${loc}`).not.toContain('$uri ~ "/\\.');
      // 404 (pasa por error_page), no deny/403.
      expect(serverLevel(conf)).toMatch(/^\s*error_page\s+404\s+\/404\.html;/m);
    });

    it('la expresión casa con los ficheros ocultos y deja pasar /.well-known/ y las rutas normales', () => {
      const re = /\/\.(?!well-known\/)/;
      for (const uri of ['/.htaccess', '/.env', '/.git/config', '/app/.env', '/blog/.git/HEAD', '/.well-known']) {
        expect(re.test(uri), uri).toBe(true);
      }
      for (const uri of ['/.well-known/acme-challenge/x', '/assets/index-abc.js', '/app.html', '/api/yahoo/BRK.B', '/404.html']) {
        expect(re.test(uri), uri).toBe(false);
      }
    });

    it('no hay ningún `allow` ni una location que sirva ficheros con punto', () => {
      expect(conf).not.toMatch(/^\s*allow\s/m);
      for (const loc of locations.keys()) {
        expect(loc, loc).not.toMatch(/\/\\?\.(?!well-known)/);
      }
    });
  });

  it('location / termina en =404: ninguna ruta inventada cae en la portada con 200', () => {
    expect(locations.get('/')).toMatch(/try_files \$uri \$uri\/index\.html =404;/);
  });

  it.each(SHELL_LOCATIONS)('location %s cae al shell neutro /app.html', (loc) => {
    expect(locations.has(loc), `falta location ${loc}`).toBe(true);
    expect(locations.get(loc)).toMatch(/try_files \$uri \$uri\/index\.html \/app\.html;/);
  });

  it('sin prefijos /app o /auth sin barra, ni ^~ /auth/: no capturan /apple-touch-icon.png, /authors…', () => {
    // `^~ /app` casa con todo lo que EMPIECE por /app (/apple-touch-icon.png,
    // /appointments) y corta las regex: 200 con el shell = soft-404. El router
    // solo tiene /auth (sin subrutas) y Supabase redirige a /auth y /app.
    const matches = [...locations.keys()];
    for (const loc of matches) {
      expect(loc, loc).not.toMatch(/^(\^~|~\*?)?\s*\/(app|auth)$/);
      expect(loc, loc).not.toMatch(/^\/(app|auth)\b/);
      expect(loc, loc).not.toMatch(/^\^~ \/auth\//);
    }
  });

  it('/health va al Express', () => {
    const health = locations.get('= /health');
    expect(health, 'falta location = /health').toBeDefined();
    expect(health).toMatch(/proxy_pass\s+http:\/\/127\.0\.0\.1:4000\/health;/);
    expect(health).toMatch(/access_log\s+off;/);
  });

  it.each(HTML_LOCATIONS)('location %s lleva las cabeceras de HTML del snippet (y ninguna suelta)', (loc) => {
    const body = locations.get(loc);
    expect(body, `falta location ${loc}`).toBeDefined();
    expect(body).toContain(HTML_SNIPPET_INCLUDE);
    // El include es textual: un add_header propio se sumaría a los del snippet y
    // duplicaría cabeceras. Las de HTML viven SOLO en el snippet.
    expect(body).not.toMatch(/add_header/);
  });

  it('ningún try_files cae a /index.html (la portada) ni usa `$uri/` suelto (301 con barra)', () => {
    const tryFiles = conf.match(/try_files[^;]*;/g) || [];
    expect(tryFiles.length).toBeGreaterThan(0);
    for (const tf of tryFiles) {
      expect(tf, tf).not.toMatch(/\s\/index\.html;$/);
      expect(tf, tf).not.toMatch(/\$uri\/(\s|;)/);
    }
  });

  it('el snippet trae las cabeceras de HTML, con la misma CSP que /share/', () => {
    for (const h of ['Cache-Control', 'Pragma', 'Strict-Transport-Security', 'X-Frame-Options',
      'X-Content-Type-Options', 'Referrer-Policy', 'Permissions-Policy', 'Content-Security-Policy']) {
      expect(snippet).toMatch(new RegExp(`add_header ${h} "[^"]+" always;`));
    }
    const csp = (text) => text.match(/add_header Content-Security-Policy "([^"]+)" always;/)?.[1];
    expect(csp(snippet)).toBeTruthy();
    expect(csp(locations.get('^~ /share/'))).toBe(csp(snippet));
  });
});

// M6 (auditoría 7f2c915d): un add_header dentro de una location anula TODOS los
// heredados del server, así que la location de caché de assets servía JS, CSS,
// SVG y PNG sin nosniff ni HSTS.
describe('cabeceras de seguridad en las locations con add_header propio (M6)', () => {
  const STATIC_SNIPPET_PATH = path.join(ROOT, 'deploy/nginx/snippets/trazza-static-headers.conf');
  const STATIC_SNIPPET_INCLUDE = 'include snippets/trazza-static-headers.conf;';
  const staticSnippet = stripComments(fs.readFileSync(STATIC_SNIPPET_PATH, 'utf8'));
  const SECURITY = ['Strict-Transport-Security', 'X-Frame-Options', 'X-Content-Type-Options', 'Referrer-Policy', 'Permissions-Policy'];
  const headerValue = (text, h) => text.match(new RegExp(`add_header ${h} "([^"]+)" always;`))?.[1];

  it('el snippet de estáticos trae las de seguridad, iguales a las de HTML, sin CSP ni Cache-Control', () => {
    for (const h of SECURITY) {
      expect(headerValue(staticSnippet, h), h).toBeTruthy();
      expect(headerValue(staticSnippet, h), h).toBe(headerValue(snippet, h));
    }
    expect(headerValue(staticSnippet, 'X-Content-Type-Options')).toBe('nosniff');
    expect(staticSnippet).not.toMatch(/Content-Security-Policy|Cache-Control/);
  });

  it('TODA location con add_header propio lleva las cabeceras de seguridad (snippet o literales)', () => {
    const offenders = [];
    for (const [loc, body] of locations) {
      if (!/add_header/.test(body)) continue;
      const viaSnippet = body.includes(HTML_SNIPPET_INCLUDE) || body.includes(STATIC_SNIPPET_INCLUDE);
      const literal = SECURITY.every((h) => headerValue(body, h));
      if (!viaSnippet && !literal) offenders.push(loc);
    }
    expect(offenders).toEqual([]);
  });

  describe('location ^~ /assets/ (Vite, con hash)', () => {
    const assets = locations.get('^~ /assets/');

    it('existe como prefijo ^~ (ninguna regex se la queda) y sirve solo lo que hay', () => {
      expect(assets, 'falta location ^~ /assets/').toBeDefined();
      expect(assets).toMatch(/try_files \$uri =404;/);
    });

    it('inmutable un año, con las cabeceras de seguridad y sin CSP', () => {
      expect(assets).toContain(STATIC_SNIPPET_INCLUDE);
      expect(assets).toMatch(/add_header Cache-Control "public, max-age=31536000, immutable" always;/);
      expect(assets).not.toMatch(/Content-Security-Policy/);
      expect(assets).not.toMatch(/^\s*expires\s/m); // duplicaría Cache-Control
    });

    it('`types` completo y con .mjs como JavaScript (el worker de pdf.js; con nosniff, octet-stream no carga)', () => {
      const types = assets.match(/types\s*\{([^}]*)\}/)?.[1];
      expect(types, 'falta el bloque types').toBeTruthy();
      const map = new Map();
      for (const line of types.split(';').map((l) => l.trim()).filter(Boolean)) {
        const [mime, ...exts] = line.split(/\s+/);
        for (const e of exts) map.set(e, mime);
      }
      expect(map.get('mjs')).toBe('application/javascript');
      expect(map.get('js')).toBe('application/javascript');
      // `types` dentro de una location sustituye el mapa entero: todo lo que emite el build.
      for (const [ext, mime] of [['css', 'text/css'], ['svg', 'image/svg+xml'], ['png', 'image/png'], ['woff2', 'font/woff2'], ['json', 'application/json']]) {
        expect(map.get(ext), ext).toBe(mime);
      }
      const built = fs.existsSync(path.join(ROOT, 'dist/assets'))
        ? new Set(fs.readdirSync(path.join(ROOT, 'dist/assets')).map((f) => f.split('.').pop()))
        : new Set();
      for (const ext of built) expect(map.has(ext), `dist/assets tiene .${ext} sin tipo`).toBe(true);
    });
  });

  it('solo /assets/ es inmutable: los estáticos sin hash de la raíz llevan caché corta', () => {
    const immutable = [...locations].filter(([, body]) => /immutable/.test(body)).map(([loc]) => loc);
    expect(immutable).toEqual(['^~ /assets/']);
    const rootStatic = [...locations].find(([loc]) => loc.startsWith('~*') && /svg/.test(loc));
    expect(rootStatic, 'falta la location de estáticos de la raíz').toBeDefined();
    expect(rootStatic[1]).toContain(STATIC_SNIPPET_INCLUDE);
    const maxAge = Number(rootStatic[1].match(/max-age=(\d+)/)?.[1]);
    expect(maxAge).toBeGreaterThan(0);
    expect(maxAge).toBeLessThanOrEqual(86400);
  });
});
