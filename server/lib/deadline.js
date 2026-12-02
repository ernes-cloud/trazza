/**
 * ADMIN-USERS-TIMEOUT · presupuesto de tiempo por petición (spec, apartado 1).
 *
 * Puro: sin I/O ni timers fuera del `guard`. Cada petición admin crea un deadline
 * de 10 s y su `guard` compone cada llamada a Supabase con el presupuesto; cuando
 * expira, `onExpire` puede abortar la petición en curso (`abortSignal(signal)`,
 * `AbortController.abort()`). Si la librería no acepta abort, es best-effort: el
 * `finally` evita temporizadores huérfanos.
 */

export class DeadlineError extends Error {
  constructor(ms) {
    super(`deadline ${ms}ms`);
    this.name = 'DeadlineError';
    this.code = 'upstream_timeout';
    this.budgetMs = ms;
  }
}

export function createDeadline(ms, clock = () => Date.now()) {
  const expiresAt = clock() + ms;
  const remaining = () => Math.max(0, expiresAt - clock());
  return {
    ms,
    expiresAt,
    remaining,
    expired: () => remaining() === 0,
    async guard(promise, onExpire) {
      let timer;
      try {
        return await Promise.race([
          promise,
          new Promise((_, reject) => {
            timer = setTimeout(() => { onExpire?.(); reject(new DeadlineError(ms)); }, remaining());
          }),
        ]);
      } finally {
        clearTimeout(timer);
      }
    },
  };
}

/** Presupuesto restante para el tramo de una ruta admin: el global de la spec
 * MENOS el tiempo ya gastado en requireAdmin (auth.getUser + lectura de plan,
 * hasta 4 + 4 s, que requireAdmin apunta en req.adminUsedMs). Sin contabilidad
 * (requireAdmin simulado en tests) resta 0. Así la petición completa no supera
 * su presupuesto: no suma 4 + 4 + 10 = 18 s. */
export function remainingBudget(req, budgetMs) {
  const used = req && typeof req === 'object' && typeof req.adminUsedMs === 'number'
    ? req.adminUsedMs
    : 0;
  return Math.max(0, budgetMs - used);
}
