import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * CSP versionada (snippet HTML + copia en /share/). M1: script-src sin
 * 'unsafe-inline' ni 'unsafe-eval', y las dos copias idénticas.
 */

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SNIPPET = path.join(ROOT, 'deploy/nginx/snippets/trazza-html-headers.conf');
const CONF = path.join(ROOT, 'deploy/nginx/trazza.cloud.conf');

const stripComments = (text) => text.split('\n').map((l) => l.replace(/(^|\s)#.*$/, '')).join('\n');
const CSP_RE = /add_header Content-Security-Policy "([^"]+)" always;/g;

/** Valor de la CSP normalizado (espacios colapsados) desde un .conf. */
function normalizedCspFrom(filePath) {
  const text = stripComments(fs.readFileSync(filePath, 'utf8'));
  const values = [...text.matchAll(CSP_RE)].map((m) => m[1].trim().replace(/\s+/g, ' '));
  expect(values.length, `CSP en ${path.relative(ROOT, filePath)}`).toBe(1);
  return values[0];
}

function allCsps() {
  return [
    ...stripComments(fs.readFileSync(SNIPPET, 'utf8')).matchAll(CSP_RE),
    ...stripComments(fs.readFileSync(CONF, 'utf8')).matchAll(CSP_RE),
  ].map((m) => m[1]);
}

function scriptSrc(csp) {
  const part = csp.split(';').map((s) => s.trim()).find((s) => s.startsWith('script-src '));
  return part ? part.slice('script-src '.length).split(/\s+/) : [];
}

describe('CSP headers (M-B)', () => {
  it('script-src no contiene unsafe-inline ni unsafe-eval', () => {
    const csps = allCsps();
    expect(csps.length).toBeGreaterThanOrEqual(2);
    for (const csp of csps) {
      const values = scriptSrc(csp);
      expect(values, csp).not.toContain("'unsafe-inline'");
      expect(values, csp).not.toContain("'unsafe-eval'");
    }
  });

  it('CSP de snippet y trazza.cloud.conf son idénticas (valor Content-Security-Policy normalizado)', () => {
    const fromSnippet = normalizedCspFrom(SNIPPET);
    const fromConf = normalizedCspFrom(CONF);
    expect(fromSnippet).toBe(fromConf);
  });
});
