/**
 * Única fuente de verdad de la disponibilidad de EODHD en el cliente.
 *
 * La matriz es pequeña pero cada rama evita (o permite) una petición que el
 * proxy `/api/eodhd-secure/calendar/*` contestaría con 403 (fail-closed
 * deliberado, cubierto en `marketProxy.eodhd.test.js`). El estado vive en la
 * sesión del navegador, igual que las cachés de `dividendService`/`earningsService`:
 * no hay que persistirlo porque una recarga vuelve a aprenderlo en la primera
 * petición del Dashboard.
 *
 * Las dos señales de entrada:
 * - Plataforma: `eodhdPlatformConfigured` que trae `GET /api/market-calendar/:kind`
 *   (el server la calcula de `EODHD_PLATFORM_KEY` sin exponerla). `null` significa
 *   «sin señal» — dev sin Express, ruta con 503 — y permite el sondeo único.
 * - Usuario: `user_preferences.eodhd_api_key`, sincronizada por `UserPreferencesContext`.
 */

/** boolean | null — `null` = sin señal de plataforma todavía. */
let platformConfigured = null;
let userKeyConfigured = false;
/** Calendarios (`dividends` | `earnings`) marcados no disponibles en esta sesión. */
const unavailable = new Set();

/**
 * @param {boolean|null} configured  `null` vuelve al estado «sin señal».
 */
export function setPlatformEodhdConfigured(configured) {
  platformConfigured = typeof configured === 'boolean' ? configured : null;
}

/**
 * @param {boolean} configured
 *   Al pasar a `true` (el usuario guardó una key en Ajustes) se limpia el corte
 *   por sesión: EODHD vuelve a usarse sin recargar la página.
 */
export function setUserEodhdKeyConfigured(configured) {
  userKeyConfigured = configured === true;
  if (userKeyConfigured) unavailable.clear();
}

/** Marca un calendario como no disponible para el resto de la sesión (403/401 upstream). */
export function markEodhdCalendarUnavailable(kind) {
  if (kind) unavailable.add(kind);
}

/**
 * Matriz de decisión (fijada por los tests, no «simplificar»):
 * - corte por sesión → false
 * - key de usuario → true (aunque la plataforma no tenga)
 * - key de plataforma → true
 * - plataforma `false` y usuario sin key → false (el 403 es seguro: no se pregunta)
 * - sin señal de plataforma (`null`) → true (sondeo único; si responde 403/401,
 *   el servicio marca `unavailable` y aquí ya no se vuelve a permitir)
 */
export function canUseEodhdCalendar(kind) {
  if (unavailable.has(kind)) return false;
  if (userKeyConfigured) return true;
  if (platformConfigured === true) return true;
  if (platformConfigured === false) return false;
  return true;
}

/** Estado inicial de sesión — para tests. */
export function resetEodhdAvailability() {
  platformConfigured = null;
  userKeyConfigured = false;
  unavailable.clear();
}
