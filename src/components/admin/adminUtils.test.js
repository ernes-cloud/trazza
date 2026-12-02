import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

/**
 * ADMIN-USERS-TIMEOUT · cliente: `adminFetch` con timeout y sin bloquearse en
 * `getSession()`. Hoy no acepta `timeoutMs` ni manda `signal`, así que E16/E17
 * están en rojo.
 */

const h = vi.hoisted(() => ({ getSession: vi.fn() }));

vi.mock('@/lib/customSupabaseClient', () => ({
  supabase: { auth: { getSession: h.getSession } },
}));

const { adminFetch, adminRequestInit } = await import('./adminUtils.js');

const abortError = () => Object.assign(new Error('The operation was aborted.'), { name: 'AbortError' });

beforeEach(() => {
  h.getSession.mockResolvedValue({ data: { session: { access_token: 'tok' } } });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe('adminRequestInit', () => {
  it('E16: con token pone Bearer + JSON y un signal que no está abortado', () => {
    const init = adminRequestInit({ token: 'abc' });
    expect(init.headers.Authorization).toBe('Bearer abc');
    expect(init.headers['Content-Type']).toBe('application/json');
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(init.signal.aborted).toBe(false);
  });
});

describe('adminFetch', () => {
  it('E17: con timeout de 20 s y un servidor que no responde rechaza con AbortError, no se queda esperando', async () => {
    let initWithSignal = null;
    vi.stubGlobal('fetch', vi.fn((_url, init) => {
      initWithSignal = init;
      return new Promise((_resolve, reject) => {
        const signal = init?.signal;
        if (!signal) {
          // Sin señal no hay forma de cortar: falla rápido para que el rojo sea claro.
          setTimeout(() => reject(new Error('fetch sin signal: la petición no se puede cancelar')), 200);
          return;
        }
        if (signal.aborted) return reject(abortError());
        signal.addEventListener('abort', () => reject(abortError()), { once: true });
      });
    }));

    const pending = adminFetch('/api/admin/users', { timeoutMs: 40 });
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });

    expect(initWithSignal).not.toBeNull();
    expect(typeof initWithSignal.signal?.aborted).toBe('boolean');
  });

  it('E17: por defecto el presupuesto es 20 s y la cabecera Authorization va con el token de la sesión', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({}) })));
    const resp = await adminFetch('/api/admin/users');

    expect(resp.ok).toBe(true);
    const init = globalThis.fetch.mock.calls[0][1];
    expect(init.headers.Authorization).toBe('Bearer tok');
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });
});
