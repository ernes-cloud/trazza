import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CONF = path.join(ROOT, 'deploy/nginx/trazza.cloud.conf');
const RELEASES_LINE = 'location ^~ /releases/ { return 404; }';

function stripComments(text) {
  return text.split('\n').map((line) => line.replace(/(^|\s)#.*$/, '')).join('\n');
}

function serverBlocks(text) {
  const blocks = [];
  const re = /server\s*\{/g;
  let match;
  while ((match = re.exec(text))) {
    let depth = 1;
    let i = re.lastIndex;
    while (depth > 0 && i < text.length) {
      if (text[i] === '{') depth += 1;
      else if (text[i] === '}') depth -= 1;
      i += 1;
    }
    blocks.push(text.slice(re.lastIndex, i - 1));
  }
  return blocks;
}

describe('nginx releases marker block', () => {
  it('adds releases deny inside trazza.cloud app server block and before location /', () => {
    const conf = stripComments(fs.readFileSync(CONF, 'utf8'));
    const candidate = serverBlocks(conf).find((block) => (
      /server_name\s+trazza\.cloud\s+www\.trazza\.cloud;/.test(block)
      && /location\s+\/\s*\{/.test(block)
    ));

    expect(candidate, 'no se encontró el server block esperado').toBeTruthy();
    const releasesAt = candidate.indexOf(RELEASES_LINE);
    const rootLocationAt = candidate.indexOf('location / {');

    expect(releasesAt, 'falta el bloqueo de /releases/').toBeGreaterThan(-1);
    expect(rootLocationAt, 'falta location / { en el mismo bloque').toBeGreaterThan(-1);
    expect(releasesAt).toBeLessThan(rootLocationAt);
  });
});
