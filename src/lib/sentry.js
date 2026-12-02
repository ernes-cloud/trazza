/**
 * Sentry — errores de JavaScript del navegador.
 *
 * El SDK se carga en diferido (`sentryLoad.js`) para no meter @sentry/react en
 * el chunk inicial de las páginas públicas. Los errores anteriores al init se
 * encolan y se reenvían al arrancar.
 *
 * ⚠️ REGLA QUE NO SE PUEDE RELAJAR: por esta app circula `/share/:token`, y ese
 * token da acceso PÚBLICO a la cartera de alguien. No puede salir del
 * navegador. El scrubbing vive en `sentryLoad.js` (misma lógica que
 * `lib/errorScrub.js`).
 */

const pending = [];
let sentryApi = null;
let loading = null;

/**
 * Encola el error si el SDK aún no está listo; si ya lo está, lo envía.
 * Exportado para telemetría temprana y para el test del buffer.
 */
export function captureException(error, hint) {
  if (sentryApi) {
    try {
      sentryApi.captureException(error, hint);
    } catch { /* el reporte nunca puede romper la UI */ }
    return;
  }
  pending.push({ error, hint });
}

/**
 * Envía a Sentry un error de render capturado por un ErrorBoundary. React no
 * deja que esos errores lleguen a window.onerror en producción, así que la
 * integración global de Sentry no los ve. Sin Sentry inicializado (sin DSN) es
 * un no-op: queda en el buffer o se descarta al no haber DSN.
 */
export function captureRenderError(error, componentStack) {
  captureException(error, {
    contexts: componentStack ? { react: { componentStack: String(componentStack).slice(0, 4000) } } : undefined,
    tags: { source: 'error-boundary' },
  });
}

function flushPending() {
  if (!sentryApi) return;
  while (pending.length) {
    const item = pending.shift();
    try {
      sentryApi.captureException(item.error, item.hint);
    } catch { /* ignore */ }
  }
}

/**
 * Arranca Sentry de forma diferida. Sin DSN no hace NADA.
 *
 * ⚠️ `VITE_SENTRY_DSN` tiene que estar en el .env del BUILD.
 */
export function initSentry() {
  const dsn = import.meta.env.VITE_SENTRY_DSN;
  if (!dsn) return Promise.resolve();
  // En `npm run dev` tampoco, salvo VITE_SENTRY_DEV=1.
  if (import.meta.env.DEV && import.meta.env.VITE_SENTRY_DEV !== '1') {
    return Promise.resolve();
  }
  if (sentryApi) return Promise.resolve(sentryApi);
  if (loading) return loading;

  loading = import('./sentryLoad.js')
    .then((mod) => {
      sentryApi = mod.bootSentry(dsn);
      flushPending();
      return sentryApi;
    })
    .catch((err) => {
      loading = null;
      console.warn('[sentry] no se pudo cargar el SDK:', err?.message || err);
    });

  return loading;
}
