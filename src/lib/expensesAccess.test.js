/**
 * Contrato al abrir Gastos: allowlist vacía, cualquier email de sesión no
 * vacío entra, sin sesión no hay feature, y las cuentas demo siguen fuera
 * (aunque en demoData traigan expenses_enabled: true). La normalización es
 * la de isExpensesFeatureAllowed: trim + toLowerCase.
 *
 * Las cuentas demo no se inventan: se toman de DEMO_USER y GILBERTO_USER
 * en src/lib/demoData.js, que es la lista de usuarios demo del producto.
 */
import { describe, it, expect } from 'vitest';
import { isExpensesFeatureAllowed, EXPENSES_ALLOWED_EMAILS } from './expensesAccess';
import { DEMO_USER, GILBERTO_USER } from './demoData';

const DEMO_EMAILS = [DEMO_USER.email, GILBERTO_USER.email].filter(Boolean);

describe('isExpensesFeatureAllowed', () => {
  it('EXPENSES_ALLOWED_EMAILS queda vacía', () => {
    expect(EXPENSES_ALLOWED_EMAILS).toEqual([]);
  });

  it('deja entrar a un email normal', () => {
    expect(isExpensesFeatureAllowed('usuario@example.test')).toBe(true);
    expect(isExpensesFeatureAllowed('otra.cuenta@example.org')).toBe(true);
    expect(isExpensesFeatureAllowed('plus+tag@example.net')).toBe(true);
  });

  it('normaliza mayúsculas y espacios', () => {
    expect(isExpensesFeatureAllowed('  Usuario@Example.COM  ')).toBe(true);
    expect(isExpensesFeatureAllowed('\totra.cuenta@EXAMPLE.org\n')).toBe(true);
  });

  it('sin email no hay feature', () => {
    expect(isExpensesFeatureAllowed(undefined)).toBe(false);
    expect(isExpensesFeatureAllowed(null)).toBe(false);
    expect(isExpensesFeatureAllowed('')).toBe(false);
    expect(isExpensesFeatureAllowed('   ')).toBe(false);
  });

  // Las cuentas demo se sembraron con expenses_enabled: true en demoData, así
  // que la exclusión tiene que ganarle al opt-in o la demo pública enseñaría
  // la pantalla. Misma normalización que el resto del helper.
  it('las cuentas demo quedan fuera', () => {
    expect(DEMO_EMAILS.length, 'demoData tiene que exportar las cuentas demo').toBeGreaterThan(0);
    for (const email of DEMO_EMAILS) {
      expect(isExpensesFeatureAllowed(email)).toBe(false);
      expect(isExpensesFeatureAllowed(`  ${String(email).toUpperCase()}  `)).toBe(false);
    }
  });
});
