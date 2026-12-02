import React from 'react';
import ReactDOM from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import '@/index.css';
import { i18nReady } from '@/i18n';
import { installGlobalErrorHandlers } from '@/lib/errorTelemetry';
import { initSentry } from '@/lib/sentry';
import { captureFirstTouch } from '@/lib/signupSource';
import { prerenderBootMode } from '@/lib/prerender';
import { markBootedFromPrerender, isPrerendering } from '@/lib/prerenderBoot';

// App (y con ella React Router, providers, supabase…) en chunk aparte para
// que el entry de `/` quede bajo el presupuesto gzip (M-C). preloadRoute se
// resuelve desde el mismo módulo.
const appModule = import('@/App');

// App importa `@supabase/supabase-js` de forma estática → chunk vendor-supabase.
// En rutas que van a montar App con auth, lo pedimos en paralelo (no en el
// grafo estático del entry de `/`: import() dinámico).
const { pathname: bootPath } = window.location;
if (
  bootPath === '/'
  || bootPath === '/app'
  || bootPath.startsWith('/app/')
  || bootPath === '/auth'
) {
  void import('@supabase/supabase-js').catch(() => {});
}

// Mientras tools/prerender.mjs abre la página en Chromium al compilar no se
// manda nada a Sentry ni a /api/log-error, ni se apunta una "primera visita".
if (!isPrerendering()) {
  // Sentry en diferido (idle / timeout): el SDK no entra en el chunk inicial.
  // Los errores previos se encolan en lib/sentry.js y se reenvían al cargar.
  const scheduleSentry = (fn) => {
    if (typeof requestIdleCallback === 'function') {
      requestIdleCallback(() => { fn(); }, { timeout: 3000 });
    } else {
      setTimeout(fn, 1);
    }
  };
  scheduleSentry(() => { initSentry(); });

  // Registro propio en la BD (UE). Se mantiene junto a Sentry a propósito: es
  // la red que queda si algún día se cae la cuota de Sentry o se retira el
  // proveedor, y no depende de nadie. Ambos escuchan los mismos eventos.
  installGlobalErrorHandlers();

  // Primera página y web de origen, en memoria, antes de que el router toque la
  // URL. Solo sale del navegador si la persona se registra (lib/signupSource.js).
  captureFirstTouch();
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,        // 30 s before background refetch
      gcTime: 5 * 60_000,       // 5 min in cache after last subscriber
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

// Prerender (lib/prerender.js, docs de desarrollo → Prerender): si #root
// trae el HTML de ESTA URL, se precarga el chunk de su página para que React lo
// sustituya en el primer render sin pasar por el spinner de Suspense; si trae
// el de OTRA ruta, se vacía antes de montar. createRoot, no hydrateRoot.
const rootEl = document.getElementById('root');
const { pathname } = window.location;
const bootMode = prerenderBootMode({ prerenderPath: rootEl.dataset.prerenderPath, pathname });
let routeReady = Promise.resolve();
if (bootMode === 'reuse') {
  markBootedFromPrerender();
  // Si la precarga falla, se monta igual: Suspense la vuelve a pedir.
  routeReady = appModule
    .then((m) => m.preloadRoute(pathname))
    .catch((e) => console.warn('[prerender] no se pudo precargar la ruta', e));
} else if (bootMode === 'discard') {
  rootEl.replaceChildren();
}

// Se pinta cuando el idioma inicial y el chunk de App están listos.
Promise.all([i18nReady, routeReady, appModule]).then(([, , mod]) => {
  const App = mod.default;
  ReactDOM.createRoot(rootEl).render(
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  );
});
