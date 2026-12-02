import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildLlmsTxt, localeFilePath, lookup, readMessages } from './generate-llms.js';
import { PUBLIC_PAGES } from '../src/lib/siteMeta.js';

const MESSAGES = {
  landing: { title: 'Trazza — cartera multi-broker', meta_description: 'Tu cartera de varios brókers en una vista.' },
  calc_page: { title: 'Calculadora de interés compuesto', meta: 'Simula el interés compuesto.' },
  div_calc: { title: 'Calculadora de dividendos', meta: 'Del bruto al neto.' },
  fire_calc: { title: 'Calculadora FIRE', meta: 'Cuándo puedes dejar de trabajar.' },
  cg_calc: { title: 'Calculadora de plusvalías', meta: 'FIFO y regla de dos meses.' },
  renta_calc: { title: 'Renta desde el CSV de DEGIRO', meta: 'Plusvalías para la Renta.' },
  avg_calc: { title: 'Calculadora de precio medio', meta: 'Coste real por acción.' },
  blog: { page_title: 'Blog', meta_description: 'Fiscalidad y cartera.' },
  guides: {
    index: { title: 'Guías por bróker', meta: 'Cómo declarar cada bróker.' },
    degiro: { title: 'Guía DEGIRO', meta: 'DEGIRO paso a paso.' },
  },
  contact: { page_title: 'Contacto', meta_description: 'Escríbenos.' },
  privacy: { page_title: 'Privacidad', meta_description: 'Qué datos tratamos.' },
  terms: { page_title: 'Términos', meta_description: 'Condiciones de uso.' },
};

// Los textos de estas páginas existen en es.json; para el test basta con que la
// clave resuelva a algo parecido a un título.
const t = (key) => {
  const value = lookup(MESSAGES, key);
  if (typeof value === 'string') return value;
  const slug = key.split('.').slice(-2).join('.');
  return `texto ${slug}`;
};

const txt = buildLlmsTxt(PUBLIC_PAGES, t);

describe('llms.txt', () => {
  it('empieza por el nombre del sitio y un resumen', () => {
    expect(txt.startsWith('# Trazza\n')).toBe(true);
    expect(txt).toMatch(/^# Trazza\n\n> .+\n/);
  });

  it('enlaza todas las páginas públicas con su URL absoluta', () => {
    for (const page of PUBLIC_PAGES) {
      expect(txt).toContain(`(https://trazza.cloud${page.path})`);
    }
  });

  it('no cuela rutas privadas de la app ni entradas sin texto', () => {
    for (const bad of ['/dashboard', '/admindashboard', '/cartera', '/app', '/share']) {
      expect(txt).not.toContain(`(${bad})`);
      expect(txt).not.toContain(`(https://trazza.cloud${bad}`);
    }
    expect(txt).not.toContain('Untitled Page');
    expect(txt).not.toContain('No description available');
  });

  it('agrupa calculadoras, guías, blog y legal, y el índice de guías va primero', () => {
    const toolsAt = txt.indexOf('## Herramientas gratuitas');
    const guidesAt = txt.indexOf('## Guías por bróker');
    const blogAt = txt.indexOf('## Blog');
    const legalAt = txt.indexOf('## Legal y contacto');
    expect(toolsAt).toBeGreaterThan(-1);
    expect(toolsAt).toBeLessThan(guidesAt);
    expect(guidesAt).toBeLessThan(blogAt);
    expect(blogAt).toBeLessThan(legalAt);
    expect(txt.indexOf('(https://trazza.cloud/guias)')).toBeLessThan(txt.indexOf('(https://trazza.cloud/guias/degiro)'));
  });

  it('incluye la calculadora de precio medio en herramientas', () => {
    const chunk = txt.slice(txt.indexOf('## Herramientas gratuitas'), txt.indexOf('## Guías por bróker'));
    expect(chunk).toContain('https://trazza.cloud/calculadora-precio-medio');
  });

  it('es determinista, sin líneas en blanco repetidas y acaba en salto de línea', () => {
    expect(buildLlmsTxt(PUBLIC_PAGES, t)).toBe(txt);
    expect(txt).not.toMatch(/\n{3}/);
    expect(txt.endsWith('\n')).toBe(true);
  });

  it('si falta un texto, falla en vez de publicar una entrada rota', () => {
    const strict = (key) => {
      const value = lookup(MESSAGES, key);
      if (typeof value !== 'string') throw new Error(key);
      return value;
    };
    // PUBLIC_PAGES trae guías y páginas que este mapa no tiene: tiene que romper.
    expect(() => buildLlmsTxt(PUBLIC_PAGES, strict)).toThrow();
  });
});

describe('generate-llms: fichero de textos según la rama', () => {
  const makeRoot = (files) => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'llms-'));
    const dir = path.join(root, 'src', 'i18n', 'locales');
    fs.mkdirSync(dir, { recursive: true });
    for (const [name, content] of Object.entries(files)) {
      fs.writeFileSync(path.join(dir, name), JSON.stringify(content));
    }
    return root;
  };

  it('con es.public.json (integracion/2026-12-01) lee ese fichero', () => {
    // La división del 2026-12-01 dejó las claves públicas FUERA de es.json:
    // leer es.json a secas dejaba el prebuild sin textos y fallaba en silencio.
    const root = makeRoot({
      'es.public.json': { landing: { title: 'Público', meta_description: 'D' } },
      'es.app.json': { dashboard: { title: 'App' } },
    });
    expect(path.basename(localeFilePath(root))).toBe('es.public.json');
    expect(readMessages(root).landing.title).toBe('Público');
  });

  it('sin es.public.json (ramas sin dividir) cae a es.json', () => {
    const root = makeRoot({ 'es.json': { landing: { title: 'Entero', meta_description: 'D' } } });
    expect(path.basename(localeFilePath(root))).toBe('es.json');
    expect(readMessages(root).landing.title).toBe('Entero');
  });

  it('si están los dos, gana es.public.json', () => {
    const root = makeRoot({
      'es.public.json': { landing: { title: 'Publico', meta_description: 'D' } },
      'es.json': { landing: { title: 'Entero', meta_description: 'D' } },
    });
    expect(readMessages(root).landing.title).toBe('Publico');
  });
});
