import { describe, it, expect, beforeAll } from 'vitest';

/** ADMIN-USERS-TIMEOUT · caché TTL (plan 30 s, embudo 60 s). */
let ttl;
beforeAll(async () => {
  try { ttl = await import('./ttlCache.js'); } catch { ttl = {}; }
});

describe('ttlCache', () => {
  it('E5: con TTL de 30 s el valor sigue a los 29 s', () => {
    let now = 0;
    const cache = ttl.createTtlCache({ ttlMs: 30_000, now: () => now });
    cache.set('u1', 'admin');
    now = 29_000;
    expect(cache.get('u1')).toBe('admin');
  });

  it('E6: a los 31 s la entrada ya no existe', () => {
    let now = 0;
    const cache = ttl.createTtlCache({ ttlMs: 30_000, now: () => now });
    cache.set('u1', 'admin');
    now = 31_000;
    expect(cache.get('u1')).toBeUndefined();
    expect(cache.get('u1')).toBeUndefined();
  });

  it('E6b: leer a mitad de TTL NO prorroga la caducidad (es absoluta desde set)', () => {
    let now = 0;
    const cache = ttl.createTtlCache({ ttlMs: 30_000, now: () => now });
    cache.set('u1', 'admin');
    now = 20_000;
    expect(cache.get('u1')).toBe('admin'); // se lee a los 20 s
    now = 40_000;
    expect(cache.get('u1')).toBeUndefined(); // a los 40 s ya caducó: no vivió 20 s más
  });

  it('E7: clear() borra todas las claves', () => {
    let now = 0;
    const cache = ttl.createTtlCache({ ttlMs: 30_000, now: () => now });
    cache.set('u1', 'admin');
    cache.set('u2', 'premium');
    cache.clear();
    expect(cache.get('u1')).toBeUndefined();
    expect(cache.get('u2')).toBeUndefined();
  });
});
