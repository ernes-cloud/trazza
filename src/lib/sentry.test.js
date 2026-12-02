import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

/**
 * Sentry diferido (M-C): los errores anteriores a cargar el SDK se encolan y
 * se reenvían al inicializar. Sin buffer se pierden fallos del primer render.
 */

const sdk = vi.hoisted(() => ({
  init: vi.fn(),
  captureException: vi.fn(),
}));

vi.mock('@sentry/react', () => ({
  init: sdk.init,
  captureException: sdk.captureException,
}));

describe('sentry buffer diferido', () => {
  beforeEach(() => {
    sdk.init.mockClear();
    sdk.captureException.mockClear();
    vi.resetModules();
    vi.stubEnv('VITE_SENTRY_DSN', 'https://key@o0.ingest.de.sentry.io/1');
    vi.stubEnv('VITE_SENTRY_DEV', '1');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('Antes de cargar el SDK, captureException encola el error y lo reenvía al cargar', async () => {
    const { captureException, initSentry } = await import('./sentry.js');
    expect(typeof captureException).toBe('function');

    const early = new Error('fallo antes del SDK');
    captureException(early);
    expect(sdk.captureException).not.toHaveBeenCalled();

    await Promise.resolve(initSentry());
    // Si init carga el SDK de forma async (import dinámico), espera el flush.
    await vi.waitFor(() => {
      expect(sdk.captureException).toHaveBeenCalled();
    });
    expect(sdk.captureException.mock.calls[0][0]).toBe(early);
  });
});
