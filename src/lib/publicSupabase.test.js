import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

// El blog es contenido PÚBLICO: no puede depender del modo demo. Hasta el
// 2026-10-26 lo leía el Proxy de customSupabaseClient, que con
// `trazza_demo_mode=true` (visitante que salió de la demo sin cerrar sesión) o
// sin credenciales (build en casa) iba al mock, que no tenía `blog_posts`:
// /blog pintaba el error de carga y el prerender se quedaba en 16/17.

function memoryStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    clear: () => m.clear(),
  };
}

const loadClient = async () => {
  vi.resetModules();
  return import('./customSupabaseClient');
};

const listPublished = (client) => client
  .from('blog_posts')
  .select('id, slug, title, excerpt, created_at')
  .eq('published', true)
  .order('created_at', { ascending: false });

describe('publicSupabase (contenido público: blog)', () => {
  beforeEach(() => { vi.stubGlobal('localStorage', memoryStorage()); });
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

  it('con credenciales es el cliente real AUNQUE el flag de demo siga puesto', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'anon');
    localStorage.setItem('trazza_demo_mode', 'true');
    const { publicSupabase, realSupabase } = await loadClient();
    expect(realSupabase).not.toBeNull();
    expect(publicSupabase).toBe(realSupabase);
  });

  it('sin credenciales lee el mock: listado vacío SIN error y sin activar el modo demo', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', '');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');
    const { publicSupabase, realSupabase } = await loadClient();
    expect(realSupabase).toBeNull();
    const { data, error } = await listPublished(publicSupabase);
    expect(error).toBeNull();
    expect(data).toEqual([]);
    expect(localStorage.getItem('trazza_demo_mode')).toBeNull();
  });

  it('el mock (modo demo) también declara blog_posts: un artículo inexistente es null, no error', async () => {
    const { default: mock } = await import('./mockSupabaseClient');
    const { data, error } = await mock.from('blog_posts').select('slug').eq('slug', 'x').eq('published', true).maybeSingle();
    expect(error).toBeNull();
    expect(data).toBeNull();
    const list = await listPublished(mock);
    expect(list.error).toBeNull();
  });
});
