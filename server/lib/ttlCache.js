/**
 * ADMIN-USERS-TIMEOUT · caché TTL en memoria (plan de admin 30 s, embudo 60 s).
 *
 * Puro: el reloj se inyecta (`now`), sin temporizadores ni limpieza en segundo
 * plano; las entradas caducan al leerse. La caducidad es ABSOLUTA: `expiresAt`
 * se fija en `set` y `get` NUNCA la prorroga — si fuese deslizante, una entrada
 * leída enseguida (admin muy activo) viviría para siempre y un admin degradado
 * conservaría privilegios más allá del ttl de la spec.
 * Independiente de eso, `lastSeenAt` solo vigila la DIRECCIÓN del reloj: una
 * lectura anterior a la anterior lectura (reloj retrocedido o rebobinado) se
 * invalida igual — servir un valor "del futuro" sería mantener estado de una
 * línea temporal que ya no es la actual. Actualizar `lastSeenAt` no toca la
 * caducidad: no es prórroga.
 */

export function createTtlCache({ ttlMs, now = () => Date.now() }) {
  const entries = new Map();

  return {
    get(key) {
      const entry = entries.get(key);
      if (!entry) return undefined;
      // El reloj se consulta en cada llamada, no se captura al crear el caché:
      // con relojes falsificados (tests) la referencia importada quedaría
      // colgada de una instalación anterior.
      const t = now();
      if (t < entry.lastSeenAt || t >= entry.expiresAt) {
        entries.delete(key);
        return undefined;
      }
      entry.lastSeenAt = t; // dirección del reloj, no caducidad.
      return entry.value;
    },
    set(key, value) {
      const t = now();
      entries.set(key, { value, expiresAt: t + ttlMs, lastSeenAt: t });
      return value;
    },
    delete(key) {
      entries.delete(key);
    },
    clear() {
      entries.clear();
    },
  };
}
