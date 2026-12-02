import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * M-D: en producción, sin supabaseAdmin o con fallo de ai_usage → 503
 * (cerrar, no abrir). En desarrollo se mantiene el paso libre.
 */

const { createClient, adminApi } = vi.hoisted(() => {
  const adminApi = {
    auth: { getUser: vi.fn() },
    from: vi.fn(),
    rpc: vi.fn(),
  };
  return {
    adminApi,
    createClient: vi.fn(() => adminApi),
  };
});

vi.mock('@supabase/supabase-js', () => ({ createClient }));
vi.mock('ws', () => ({ default: class WebSocket {} }));

function fakeRes() {
  const res = { statusCode: 200, body: null, headersSent: false };
  res.status = (c) => { res.statusCode = c; return res; };
  res.json = (b) => { res.body = b; res.headersSent = true; return res; };
  return res;
}

function fakeReq(headers = {}) {
  return { headers, userId: undefined, incrementUsage: undefined };
}

const ENV_KEYS = [
  'NODE_ENV',
  'SUPABASE_URL',
  'VITE_SUPABASE_URL',
  'SUPABASE_SERVICE_ROLE_KEY',
];

let savedEnv;

function snapshotEnv() {
  savedEnv = Object.fromEntries(ENV_KEYS.map((k) => [k, process.env[k]]));
}

function restoreEnv() {
  for (const k of ENV_KEYS) {
    if (savedEnv[k] === undefined) delete process.env[k];
    else process.env[k] = savedEnv[k];
  }
}

async function loadLimiter({ production, withAdmin }) {
  vi.resetModules();
  createClient.mockClear();
  createClient.mockImplementation(() => adminApi);
  adminApi.auth.getUser.mockReset();
  adminApi.from.mockReset();
  adminApi.rpc.mockReset();

  process.env.NODE_ENV = production ? 'production' : 'development';
  if (withAdmin) {
    process.env.SUPABASE_URL = 'http://localhost:54321';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'eyJhbGciOiJservice-role-test';
  } else {
    delete process.env.SUPABASE_URL;
    delete process.env.VITE_SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  }

  return import('./rateLimiter.js');
}

describe('withRateLimit (fail-closed en producción)', () => {
  beforeEach(() => {
    snapshotEnv();
  });

  afterEach(() => {
    restoreEnv();
  });

  it('producción sin supabaseAdmin responde 503 y no llama next()', async () => {
    const { withRateLimit } = await loadLimiter({ production: true, withAdmin: false });
    const req = fakeReq();
    const res = fakeRes();
    const next = vi.fn();

    await withRateLimit('chat')(req, res, next);

    expect(res.statusCode).toBe(503);
    expect(res.body).toEqual({ error: 'service_unavailable' });
    expect(next).not.toHaveBeenCalled();
  });

  it('producción con error en ai_usage responde 503', async () => {
    const { withRateLimit } = await loadLimiter({ production: true, withAdmin: true });

    adminApi.auth.getUser.mockResolvedValue({
      data: { user: { id: 'user-1' } },
      error: null,
    });
    adminApi.from.mockImplementation((table) => {
      if (table === 'user_preferences') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: { plan: 'free' }, error: null }),
            }),
          }),
        };
      }
      if (table === 'ai_usage') {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                in: async () => ({ data: null, error: { message: 'relation "ai_usage" does not exist' } }),
              }),
            }),
          }),
        };
      }
      throw new Error(`tabla inesperada: ${table}`);
    });

    const req = fakeReq({ authorization: 'Bearer tok' });
    const res = fakeRes();
    const next = vi.fn();

    await withRateLimit('chat')(req, res, next);

    expect(res.statusCode).toBe(503);
    expect(res.body).toEqual({ error: 'service_unavailable' });
    expect(next).not.toHaveBeenCalled();
  });

  it('desarrollo sin supabaseAdmin mantiene el paso', async () => {
    const { withRateLimit } = await loadLimiter({ production: false, withAdmin: false });
    const req = fakeReq();
    const res = fakeRes();
    const next = vi.fn();

    await withRateLimit('chat')(req, res, next);

    expect(next).toHaveBeenCalledOnce();
    expect(res.headersSent).toBe(false);
    expect(typeof req.incrementUsage).toBe('function');
  });

  it('app.js error handler no filtra err.message', async () => {
    const indexPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../app.js');
    const src = fs.readFileSync(indexPath, 'utf8');

    const noComments = src.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
    expect(noComments).toMatch(/app\.use\(\s*errorHandler\s*\)/);
    expect(noComments).toMatch(/export\s+(async\s+)?function\s+errorHandler\b|export\s+(const|let)\s+errorHandler\b|export\s*\{[^}]*\berrorHandler\b/);

    // Comportamiento: el body genérico del 500 sale del propio errorHandler y no filtra err.message.
    const { errorHandler } = await import('../app.js');
    expect(typeof errorHandler).toBe('function');
    const res = { statusCode: 200, body: undefined };
    res.status = (c) => { res.statusCode = c; return res; };
    res.json = (b) => { res.body = b; return res; };
    const err = new Error('SECRETO-cors-interno-xyz');
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try { errorHandler(err, {}, res, () => {}); } finally { spy.mockRestore(); }
    expect(res.statusCode).toBe(500);
    expect(typeof res.body?.error).toBe('string');
    expect(JSON.stringify(res.body)).not.toMatch(/SECRETO-cors-interno-xyz|\.js:\d+|\bat\s/);

    // Rechazo CORS → 403 (cb(null, false) o status 403), no Error que acaba en 500.
    const corsStart = src.indexOf('app.use(cors(');
    expect(corsStart).toBeGreaterThan(-1);
    const corsSlice = src.slice(corsStart, corsStart + 800);
    expect(corsSlice).not.toMatch(/cb\(\s*new Error/);
    // El 403 lo pone originGate (cors con cb(null,false) no corta la ruta):
    // tiene que estar montado en createApp y responder 403 de verdad.
    const code = src.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
    expect(code).toMatch(/app\.use\(\s*originGate\(/);
    const gatePath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../lib/originGate.js');
    expect(fs.readFileSync(gatePath, 'utf8')).toMatch(/status\(403\)/);
  });
});
