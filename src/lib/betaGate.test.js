import { describe, it, expect } from 'vitest';
import { shouldBlockForBeta } from './betaGate';
import { BETA_GATE_ENABLED } from './featureFlags';

describe('shouldBlockForBeta', () => {
  describe('con la puerta ABIERTA (beta libre)', () => {
    const open = { gateEnabled: false };

    it('deja pasar a un usuario sin fila de beta_access', () => {
      expect(shouldBlockForBeta({ ...open, status: null })).toBe(false);
    });

    it('deja pasar incluso a quien quedo en pending de la beta privada', () => {
      expect(shouldBlockForBeta({ ...open, status: 'pending' })).toBe(false);
    });

    it('deja pasar a quien fue rechazado en su dia', () => {
      expect(shouldBlockForBeta({ ...open, status: 'rejected' })).toBe(false);
    });
  });

  describe('con la puerta CERRADA (beta privada)', () => {
    const closed = { gateEnabled: true };

    it('bloquea a quien no tiene fila', () => {
      expect(shouldBlockForBeta({ ...closed, status: null })).toBe(true);
    });

    it('bloquea pending y rejected', () => {
      expect(shouldBlockForBeta({ ...closed, status: 'pending' })).toBe(true);
      expect(shouldBlockForBeta({ ...closed, status: 'rejected' })).toBe(true);
    });

    it('deja pasar a un aprobado', () => {
      expect(shouldBlockForBeta({ ...closed, status: 'approved' })).toBe(false);
    });

    it('NUNCA bloquea al admin (antibloqueo)', () => {
      expect(shouldBlockForBeta({ ...closed, isAdmin: true, status: 'rejected' })).toBe(false);
    });

    it('NUNCA bloquea el modo demo (no tiene fila en la BD)', () => {
      expect(shouldBlockForBeta({ ...closed, isDemoMode: true, status: null })).toBe(false);
    });
  });

  it('el flag vigente deja el acceso ABIERTO', () => {
    // Fija la decision de producto: si alguien vuelve a poner el flag en true
    // sin querer, este test lo dice.
    expect(BETA_GATE_ENABLED).toBe(false);
    expect(shouldBlockForBeta({ status: null })).toBe(false);
  });
});
