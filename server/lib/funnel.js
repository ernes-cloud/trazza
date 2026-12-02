/**
 * Embudo de activación — PURO, sin I/O. Entra lo que devuelve la RPC
 * `admin_user_funnel()` (una fila por usuario, sin emails) y sale el embudo
 * que pinta el panel de admin.
 *
 * Decisiones (2026-10-03, análisis a mano con los datos reales):
 *  - La actividad sale de las SESIONES, no de `last_sign_in_at`: quien vuelve
 *    con la sesión guardada no inicia sesión, y con el login 3 usuarios activos
 *    parecían abandonados desde junio.
 *  - "Cartera real" = 2 o más posiciones abiertas. Varias cuentas añadieron UNA
 *    posición a mano el primer día y no volvieron: eso es probar el botón, no
 *    tener la cartera dentro.
 *  - Fuera del embudo: cuentas rechazadas en la beta (eran pruebas) y los ids
 *    de `excludeIds` (las cuentas del owner). NO se excluye por `plan = 'admin'`:
 *    privilegio y "cuenta interna" no son lo mismo — un usuario real con plan
 *    admin desaparecía del embudo, y era justo el más activo.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

export const PORTFOLIO_MIN_POSITIONS = 2;
export const ACTIVE_WINDOW_DAYS = 30;
export const RETAINED_AFTER_DAYS = 7;

export function isInternalUser(row, excludeIds = []) {
  return row.beta_status === 'rejected' || excludeIds.includes(row.user_id);
}

const ts = (v) => (v ? new Date(v).getTime() : NaN);

/**
 * @param {Array} rows   filas de admin_user_funnel()
 * @param {{ now?: Date, excludeIds?: string[], days?: number }} opts
 * @returns {{ steps: Array<{ key, count }>, signupsByDay: Object, excluded: number, lastSignupAt: string|null }}
 */
export function computeFunnel(rows, { now = new Date(), excludeIds = [], days = 30 } = {}) {
  const nowMs = now.getTime();
  const users = (rows || []).filter((r) => !isInternalUser(r, excludeIds));

  const withBroker = users.filter((u) => (u.brokers || 0) > 0);
  const withPortfolio = withBroker.filter((u) => (u.open_positions || 0) >= PORTFOLIO_MIN_POSITIONS);
  // Volvió: tuvo actividad al menos una semana después de registrarse.
  const retained = withPortfolio.filter((u) => ts(u.last_activity) - ts(u.created_at) >= RETAINED_AFTER_DAYS * DAY_MS);
  const active = users.filter((u) => nowMs - ts(u.last_activity) <= ACTIVE_WINDOW_DAYS * DAY_MS);

  // Altas por día en la ventana (UTC, como el log de nginx con el que se cruzan).
  const signupsByDay = {};
  const from = nowMs - days * DAY_MS;
  for (const u of users) {
    const t = ts(u.created_at);
    if (!(t >= from)) continue;
    const day = new Date(t).toISOString().slice(0, 10);
    signupsByDay[day] = (signupsByDay[day] || 0) + 1;
  }

  const lastSignup = users.reduce(
    (max, u) => (Number.isFinite(ts(u.created_at)) && (max === null || ts(u.created_at) > ts(max)) ? u.created_at : max),
    null,
  );

  return {
    steps: [
      { key: 'registered', count: users.length },
      { key: 'with_broker', count: withBroker.length },
      { key: 'with_portfolio', count: withPortfolio.length },
      { key: 'retained', count: retained.length },
    ],
    activeLast30: active.length,
    signupsByDay,
    excluded: (rows || []).length - users.length,
    lastSignupAt: lastSignup ? new Date(lastSignup).toISOString() : null,
  };
}

export const CHANNELS_WINDOW_DAYS = 90;
const MAX_LANDINGS = 8;

/**
 * De dónde llegaron las altas de los últimos `days` días (2026-10-04).
 *
 * El origen lo guarda el cliente al registrarse en los metadatos de la cuenta
 * (src/lib/signupSource.js); la regla de qué es buscador, red social, etc. es
 * `classifySignupSource`, la MISMA del cliente. Las cuentas anteriores no lo
 * tienen y salen como 'unknown': no se puede reconstruir.
 *
 * @param {Array} rows          filas de admin_user_funnel() (para excluir cuentas internas)
 * @param {Array} authUsers     cuentas de Supabase Auth (id, created_at, user_metadata)
 * @param {{ now?: Date, excludeIds?: string[], days?: number, classify: Function }} opts
 */
export function computeSignupChannels(rows, authUsers, { now = new Date(), excludeIds = [], days = CHANNELS_WINDOW_DAYS, classify } = {}) {
  const internal = new Set((rows || []).filter((r) => isInternalUser(r, excludeIds)).map((r) => r.user_id));
  const from = now.getTime() - days * DAY_MS;
  const channels = {};
  const landings = {};
  let total = 0;

  for (const u of authUsers || []) {
    if (internal.has(u.id) || excludeIds.includes(u.id)) continue;
    if (!(ts(u.created_at) >= from)) continue;
    total++;
    const source = u.user_metadata?.signup_source || null;
    const channel = classify(source);
    channels[channel] = (channels[channel] || 0) + 1;
    if (source?.landing) landings[source.landing] = (landings[source.landing] || 0) + 1;
  }

  const sortDesc = (obj, keyName) => Object.entries(obj)
    .map(([k, count]) => ({ [keyName]: k, count }))
    .sort((a, b) => b.count - a.count || String(a[keyName]).localeCompare(String(b[keyName])));

  return {
    days,
    total,
    channels: sortDesc(channels, 'key'),
    landings: sortDesc(landings, 'path').slice(0, MAX_LANDINGS),
  };
}
