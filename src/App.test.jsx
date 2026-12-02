import { describe, it, expect, vi, beforeAll } from 'vitest';

vi.mock('@/lib/customSupabaseClient', () => ({ supabase: {} }));

/**
 * LandingPage debe ir con lazyPage (+ .preload) para no meter el chunk de la
 * portada en el grafo estático junto a Sentry/supabase (M-C). matchPublicRoute
 * es la misma lista que usa el router y la precarga de main.jsx.
 */
let matchPublicRoute;

beforeAll(async () => {
  ({ matchPublicRoute } = await import('@/App'));
}, 30_000);

describe('App rutas públicas', () => {
  it('LandingPage es lazy con preload', () => {
    const hit = matchPublicRoute('/');
    expect(hit).not.toBeNull();
    expect(typeof hit.Page.preload).toBe('function');
  });
});
