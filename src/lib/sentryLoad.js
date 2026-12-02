/**
 * Carga estática de @sentry/react en un chunk aparte. sentry.js lo importa
 * con `import('./sentryLoad.js')` para que el grafo estático de `/` no arrastre
 * el SDK (bundle budget) y los errores previos al init sigan en el buffer.
 */
import * as Sentry from '@sentry/react';
import { scrubUrl, scrubText } from '@/lib/errorScrub';

const IGNORE = [
  'ResizeObserver loop limit exceeded',
  'ResizeObserver loop completed with undelivered notifications',
  'AbortError',
  'Non-Error promise rejection captured',
];

const DENY_URLS = [
  /extensions\//i,
  /^chrome:\/\//i,
  /^moz-extension:\/\//i,
];

function scrubEvent(event) {
  event.user = { ...(event.user || {}), ip_address: null };
  delete event.user.geo;

  if (event.request?.url) event.request.url = scrubUrl(event.request.url);
  if (event.request?.headers) delete event.request.headers.Referer;

  for (const ex of event.exception?.values || []) {
    if (ex.value) ex.value = scrubText(ex.value, 500);
    for (const f of ex.stacktrace?.frames || []) {
      if (f.filename) f.filename = scrubText(f.filename, 300);
    }
  }
  if (event.message) event.message = scrubText(event.message, 500);

  for (const b of event.breadcrumbs || []) {
    if (b.data?.from) b.data.from = scrubUrl(b.data.from);
    if (b.data?.to)   b.data.to   = scrubUrl(b.data.to);
    if (b.data?.url)  b.data.url  = scrubUrl(b.data.url);
    if (typeof b.message === 'string') b.message = scrubText(b.message, 300);
  }

  return event;
}

export function bootSentry(dsn) {
  Sentry.init({
    dsn,
    environment: import.meta.env.MODE === 'production' ? 'production' : 'development',
    release: import.meta.env.VITE_APP_VERSION || undefined,
    sendDefaultPii: false,
    integrations: [],
    tracesSampleRate: 0,
    ignoreErrors: IGNORE,
    denyUrls: DENY_URLS,
    beforeSend: (event) => {
      try {
        return scrubEvent(event);
      } catch {
        return null;
      }
    },
    beforeBreadcrumb: (crumb) => {
      try {
        if (crumb.data?.from) crumb.data.from = scrubUrl(crumb.data.from);
        if (crumb.data?.to)   crumb.data.to   = scrubUrl(crumb.data.to);
        if (crumb.data?.url)  crumb.data.url  = scrubUrl(crumb.data.url);
        return crumb;
      } catch {
        return null;
      }
    },
  });
  return Sentry;
}
