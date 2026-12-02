/**
 * ADMIN-USERS-TIMEOUT · línea de log por petición admin (duración y estado).
 *
 * Una línea `[admin] GET /api/admin/users 200 412ms user=3f2a1b0c` por petición
 * /api/admin/*. El path se recorta a la ruta (sin query string: ahí puede venir
 * un token) y el usuario se abrevia a sus primeros 8 caracteres.
 */

export function formatAdminLog({ method, path, status, ms, userId }) {
  const route = String(path || '').split('?')[0];
  const user = userId ? ` user=${String(userId).slice(0, 8)}` : '';
  return `[admin] ${method} ${route} ${status} ${Math.round(ms)}ms${user}`;
}

/** Middleware de Express para server/index.js: mide con hrtime y loguea en `finish`. */
export function adminTiming() {
  return (req, res, next) => {
    const start = process.hrtime.bigint();
    res.on('finish', () => {
      const ms = Number(process.hrtime.bigint() - start) / 1e6;
      console.log(formatAdminLog({
        method: req.method,
        path: req.originalUrl || req.url,
        status: res.statusCode,
        ms,
        userId: req.adminUserId,
      }));
    });
    next();
  };
}
