/**
 * Quién ve el módulo de Gastos y ahorro.
 *
 * La feature sigue siendo opt-in por usuario (`user_preferences.expenses_enabled`),
 * pero cualquier cuenta con sesión puede activarla salvo las dos cuentas demo del
 * producto (`DEMO_USER` y `GILBERTO_USER` en `demoData.js`), que quedan fuera
 * aunque sus preferencias sembradas traigan `expenses_enabled: true`.
 *
 * Puerta ÚNICA: `ExpensesFeatureContext` la aplica una sola vez y de ahí cuelgan
 * el item de navegación, la ruta y el gate de Ajustes. No repliques el test de
 * email en una pantalla nueva — consume `useExpensesFeature()`.
 */
import { DEMO_USER, GILBERTO_USER } from './demoData.js';

/** Vacía desde 2026-11: se conserva exportada para compatibilidad de tests. */
export const EXPENSES_ALLOWED_EMAILS = [];

const DEMO_EMAILS = [DEMO_USER?.email, GILBERTO_USER?.email]
  .filter(Boolean)
  .map((e) => String(e).trim().toLowerCase());

/**
 * @param {string|null|undefined} email  email de la sesión (`user.email`)
 * @returns {boolean} true si esa cuenta puede activar/ver el módulo de Gastos.
 */
export function isExpensesFeatureAllowed(email) {
  if (typeof email !== 'string') return false;
  const normalized = email.trim().toLowerCase();
  if (!normalized) return false;
  if (DEMO_EMAILS.includes(normalized)) return false;
  return true;
}
