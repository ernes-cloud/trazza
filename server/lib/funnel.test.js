import { describe, it, expect } from 'vitest';
import { computeFunnel, isInternalUser, computeSignupChannels } from './funnel.js';
import { classifySignupSource } from '../../src/lib/signupSource.js';

const NOW = new Date('2026-10-03T12:00:00Z');
const row = (over = {}) => ({
  user_id: over.user_id || Math.random().toString(36).slice(2),
  created_at: '2026-06-20T10:00:00Z',
  last_activity: '2026-06-20T10:05:00Z',
  brokers: 0, open_positions: 0, transactions: 0,
  beta_status: 'approved', plan: 'free',
  ...over,
});

describe('isInternalUser', () => {
  it('fuera: rechazados en la beta (eran pruebas) y la lista de exclusión', () => {
    expect(isInternalUser(row({ beta_status: 'rejected' }))).toBe(true);
    expect(isInternalUser(row({ user_id: 'test-1' }), ['test-1'])).toBe(true);
    expect(isInternalUser(row())).toBe(false);
  });

  it('tener plan admin NO convierte a un usuario en cuenta interna', () => {
    // Caso real 2026-10-03: el usuario más activo tenía plan admin y el
    // embudo lo dejaba fuera, con 0 activos en 30 días.
    expect(isInternalUser(row({ plan: 'admin' }))).toBe(false);
  });
});

describe('computeFunnel', () => {
  // Reproduce el caso real del 2026-10-03 en pequeño.
  const ROWS = [
    row({ user_id: 'owner', plan: 'admin', brokers: 3, open_positions: 9 }),   // el owner: fuera por lista
    row({ beta_status: 'rejected', brokers: 1, open_positions: 1 }),            // prueba: fuera
    row({ brokers: 0 }),                                                        // se registró y ya
    row({ brokers: 1, open_positions: 1, transactions: 1 }),                    // probó UNA posición
    row({ brokers: 2, open_positions: 18, last_activity: '2026-10-03T08:00:00Z' }), // sigue volviendo
    row({ brokers: 1, open_positions: 32, last_activity: '2026-06-22T10:00:00Z' }), // cartera, pero no volvió
  ];

  it('cuenta cada paso sobre los usuarios reales', () => {
    const f = computeFunnel(ROWS, { now: NOW, excludeIds: ['owner'] });
    expect(f.steps).toEqual([
      { key: 'registered', count: 4 },
      { key: 'with_broker', count: 3 },
      { key: 'with_portfolio', count: 2 },
      { key: 'retained', count: 1 },
    ]);
    expect(f.excluded).toBe(2);
  });

  it('una sola posición añadida a mano NO es tener la cartera dentro', () => {
    const f = computeFunnel([row({ brokers: 1, open_positions: 1 })], { now: NOW });
    expect(f.steps.find((s) => s.key === 'with_portfolio').count).toBe(0);
  });

  it('la actividad reciente sale de last_activity (sesiones), en ventana de 30 días', () => {
    expect(computeFunnel(ROWS, { now: NOW, excludeIds: ['owner'] }).activeLast30).toBe(1);
  });

  it('agrupa las altas por día dentro de la ventana y da la última alta', () => {
    const f = computeFunnel([
      row({ created_at: '2026-09-20T09:00:00Z' }),
      row({ created_at: '2026-09-20T18:00:00Z' }),
      row({ created_at: '2026-06-01T09:00:00Z' }), // fuera de la ventana de 30 días
    ], { now: NOW });
    expect(f.signupsByDay).toEqual({ '2026-09-20': 2 });
    expect(f.lastSignupAt).toBe('2026-09-20T18:00:00.000Z');
  });

  it('sin usuarios no explota', () => {
    const f = computeFunnel([], { now: NOW });
    expect(f.steps.every((s) => s.count === 0)).toBe(true);
    expect(f.lastSignupAt).toBeNull();
  });
});

describe('computeSignupChannels', () => {
  const user = (id, created_at, signup_source) => ({ id, created_at, user_metadata: signup_source ? { signup_source } : {} });
  const opts = { now: NOW, classify: classifySignupSource };

  it('agrupa las altas de la ventana por canal y por página de entrada', () => {
    const r = computeSignupChannels([], [
      user('a', '2026-10-01T10:00:00Z', { landing: '/blog/twr', ref: 'google.es' }),
      user('b', '2026-10-02T10:00:00Z', { landing: '/blog/twr', ref: null }),
      user('c', '2026-09-20T10:00:00Z', { landing: '/share', ref: null }),
      user('d', '2026-09-15T10:00:00Z', null),
    ], opts);
    expect(r.total).toBe(4);
    expect(r.channels).toEqual([
      { key: 'blog', count: 1 }, { key: 'search', count: 1 }, { key: 'share', count: 1 }, { key: 'unknown', count: 1 },
    ]);
    expect(r.landings[0]).toEqual({ path: '/blog/twr', count: 2 });
  });

  it('fuera de la ventana y cuentas internas no cuentan', () => {
    const r = computeSignupChannels(
      [row({ user_id: 'rej', beta_status: 'rejected' })],
      [
        user('old', '2026-05-01T10:00:00Z', { landing: '/', ref: null }),
        user('rej', '2026-10-01T10:00:00Z', { landing: '/', ref: null }),
        user('own', '2026-10-01T10:00:00Z', { landing: '/', ref: null }),
        user('ok', '2026-10-01T10:00:00Z', { landing: '/', ref: null }),
      ],
      { ...opts, excludeIds: ['own'] },
    );
    expect(r.total).toBe(1);
    expect(r.channels).toEqual([{ key: 'direct', count: 1 }]);
  });
});
