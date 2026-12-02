import { describe, it, expect, beforeAll } from 'vitest';

/** ADMIN-USERS-TIMEOUT · línea de log por petición admin (duración y estado). */
let timing;
beforeAll(async () => {
  try { timing = await import('./adminTiming.js'); } catch { timing = {}; }
});

describe('formatAdminLog', () => {
  it('E19: formato [admin] <método> <ruta> <estado> <ms>ms user=<id corto>', () => {
    expect(timing.formatAdminLog({
      method: 'GET',
      path: '/api/admin/users',
      status: 200,
      ms: 412,
      userId: '3f2a1b0c-1111-2222-3333-444455556666',
    })).toBe('[admin] GET /api/admin/users 200 412ms user=3f2a1b0c');
  });

  it('E19: nunca arrastra query string ni token', () => {
    const line = timing.formatAdminLog({
      method: 'GET',
      path: '/api/admin/users?q=ana&access_token=secreto',
      status: 504,
      ms: 10_002,
    });
    expect(line).not.toContain('?');
    expect(line).not.toContain('secreto');
    expect(line).toContain('/api/admin/users');
    expect(line).toContain('504');
    expect(line).toContain('10002ms');
  });
});
