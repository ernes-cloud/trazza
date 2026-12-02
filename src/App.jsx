import React, { Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, matchPath } from 'react-router-dom';
import { lazyPage } from '@/lib/lazyPage';
import { appRedirectRoutes } from '@/lib/appRedirects';
import LanguageRouteSync from '@/components/LanguageRouteSync';
import AppTranslationsGate from '@/components/AppTranslationsGate';
import SignupSourceTracker from '@/components/SignupSourceTracker';
import { Helmet } from 'react-helmet';
import { useTranslation } from 'react-i18next';
import { SupabaseAuthProvider } from '@/contexts/SupabaseAuthContext';
import { UserPreferencesProvider } from '@/contexts/UserPreferencesContext';
import { Toaster } from '@/components/ui/toaster';
import ProtectedRoute from '@/components/ProtectedRoute';
import CookieConsent from '@/components/CookieConsent';
import { ErrorBoundary } from '@/components/ErrorBoundary';
// ── Carga diferida por ruta ──────────────────────────────────────────────────
// Antes TODO se importaba de golpe y el build salía en UN chunk de 2,85 MB:
// quien abría la landing, el blog o la calculadora se descargaba además el
// AdminDashboard, los cuatro parsers de broker, Recharts y decimal.js para no
// usar nada de eso. Es justo lo contrario de lo que necesitan las páginas
// públicas, que son las que se indexan y las que se abren desde el móvil.
//
// Landing también va con `lazyPage`: el HTML prerenderizado + preload en
// main.jsx pintan el primer píxel sin Suspense, y el chunk de framer-motion
// no entra en el grafo estático de `/` (bundle budget M-C).
//
// Ojo al añadir una página: si la importas de forma estática aquí o desde un
// componente que ya está en el chunk inicial, vuelve a entrar en él y el split
// se deshace en silencio (nada falla, solo engorda el bundle).
//
// Las páginas PÚBLICAS van con `lazyPage` (lazy + preload): main.jsx precarga
// la de la URL antes del primer render cuando el HTML viene prerenderizado, y
// así React la pinta sin pasar por el spinner de Suspense (lib/lazyPage.jsx).
const LandingPage          = lazyPage(() => import('@/pages/LandingPage'));
const AuthPage             = lazyPage(() => import('@/pages/AuthPage'));
const PrivacyPage          = lazyPage(() => import('@/pages/PrivacyPage'));
const TermsPage            = lazyPage(() => import('@/pages/TermsPage'));
const ContactPage          = lazyPage(() => import('@/pages/ContactPage'));
const CompoundInterestPage = lazyPage(() => import('@/pages/CompoundInterestPage'));
const DividendCalculatorPage = lazyPage(() => import('@/pages/DividendCalculatorPage'));
const FireCalculatorPage = lazyPage(() => import('@/pages/FireCalculatorPage'));
const BrokerGuidesPage = lazyPage(() => import('@/pages/BrokerGuidesPage'));
const CapitalGainsCalculatorPage = lazyPage(() => import('@/pages/CapitalGainsCalculatorPage'));
const AverageCostCalculatorPage = lazyPage(() => import('@/pages/AverageCostCalculatorPage'));
const BrokerTaxCalculatorPage = lazyPage(() => import('@/pages/BrokerTaxCalculatorPage'));
const BrokerGuidePage = lazyPage(() => import('@/pages/BrokerGuidePage'));
const BlogPage             = lazyPage(() => import('@/pages/BlogPage'));
const BlogPostPage         = lazyPage(() => import('@/pages/BlogPostPage'));
const SharedPortfolioPage  = lazyPage(() => import('@/pages/SharedPortfolioPage'));
const NotFoundPage         = lazyPage(() => import('@/pages/NotFoundPage'));

// Rutas públicas: UNA lista para el router y para la precarga de main.jsx.
// `/app/*` está solo para que la precarga no la confunda con una 404.
const PUBLIC_ROUTES = [
  { path: '/', Page: LandingPage },
  { path: '/auth', Page: AuthPage },
  { path: '/privacy', Page: PrivacyPage },
  { path: '/terms', Page: TermsPage },
  { path: '/contact', Page: ContactPage },
  { path: '/calculadora-interes-compuesto', Page: CompoundInterestPage },
  { path: '/calculadora-dividendos', Page: DividendCalculatorPage },
  { path: '/calculadora-fire', Page: FireCalculatorPage },
  { path: '/calculadora-plusvalias', Page: CapitalGainsCalculatorPage },
  { path: '/calculadora-renta-broker', Page: BrokerTaxCalculatorPage },
  { path: '/calculadora-precio-medio', Page: AverageCostCalculatorPage },
  { path: '/guias', Page: BrokerGuidesPage },
  { path: '/guias/:slug', Page: BrokerGuidePage },
  { path: '/blog', Page: BlogPage },
  { path: '/blog/:slug', Page: BlogPostPage },
  { path: '/share/:token', Page: SharedPortfolioPage, boundary: true },
];
const APP_PREFIX = '/app';

/** Página pública que pinta el router para `pathname` (null = la app privada). */
export function matchPublicRoute(pathname) {
  if (pathname === APP_PREFIX || pathname.startsWith(`${APP_PREFIX}/`)) return null;
  const hit = PUBLIC_ROUTES.find((r) => matchPath(r.path, pathname));
  return { Page: hit ? hit.Page : NotFoundPage };
}

/** Descarga el chunk de la página de `pathname` (sin esperar a que React la pida). */
export function preloadRoute(pathname) {
  const hit = matchPublicRoute(pathname);
  return hit?.Page?.preload ? hit.Page.preload() : Promise.resolve();
}

const DashboardLayout      = lazy(() => import('@/components/DashboardLayout'));
const Dashboard            = lazy(() => import('@/pages/Dashboard'));
const CarteraPage          = lazy(() => import('@/pages/CarteraPage'));
const FavoritesPage        = lazy(() => import('@/pages/FavoritesPage'));
const NotificationsPage    = lazy(() => import('@/pages/NotificationsPage'));
const RebalancingCalculator= lazy(() => import('@/pages/RebalancingCalculator'));
const BacktestPage         = lazy(() => import('@/pages/BacktestPage'));
const ExpensesPage         = lazy(() => import('@/pages/ExpensesPage'));
const SettingsPage         = lazy(() => import('@/pages/SettingsPage'));
const AdminDashboard       = lazy(() => import('@/pages/AdminDashboard'));

// Fallback neutro mientras llega el chunk. Sin texto (no hay locale garantizado
// en este punto) y sobre el mismo papel que usan las páginas públicas, para que
// el cambio de ruta no dé un fogonazo blanco-oscuro-blanco.
function RouteFallback() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
      <div
        role="status"
        aria-label="…"
        className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"
      />
    </div>
  );
}

/**
 * Las <Route> que App monta dentro de <Routes>, tal cual. Exportadas para que
 * los tests comprueben el árbol REAL (redirecciones de /app, 404…) y no una copia.
 */
export function appRouteElements() {
  return (
    <>
      {/* Public Routes */}
      {PUBLIC_ROUTES.map(({ path, Page, boundary }) => (
        <Route key={path} path={path} element={boundary ? <ErrorBoundary><Page /></ErrorBoundary> : <Page />} />
      ))}

      {/* Protected Routes */}
      <Route path="/app" element={<ProtectedRoute><AppTranslationsGate><DashboardLayout /></AppTranslationsGate></ProtectedRoute>}>
        <Route index element={<Dashboard />} />
        <Route path="brokers" element={<CarteraPage />} />
        <Route path="favorites" element={<ErrorBoundary><FavoritesPage /></ErrorBoundary>} />
        <Route path="notificaciones" element={<ErrorBoundary><NotificationsPage /></ErrorBoundary>} />
        {/* REMOVED ASSETS ROUTE */}
        <Route path="rebalance" element={<ErrorBoundary><RebalancingCalculator /></ErrorBoundary>} />
        <Route path="backtest" element={<BacktestPage />} />
        <Route path="gastos" element={<ErrorBoundary><ExpensesPage /></ErrorBoundary>} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="admin"   element={<AdminDashboard />} />
        {/* /app/cartera → /app/brokers, /app/favoritos → /app/favorites */}
        {appRedirectRoutes()}
      </Route>

      {/* Cualquier otra URL: la 404 (antes redirigía a la portada con un 200). */}
      <Route path="*" element={<NotFoundPage />} />
    </>
  );
}

function App() {
  const { t } = useTranslation();
  return (
    <SupabaseAuthProvider>
    <UserPreferencesProvider>
      <Helmet>
        <title>{t('app.title')}</title>
        <meta name="description" content={t('app.description')} />
      </Helmet>
      <Router future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        {/* Web pública en español por defecto, app según el navegador, y lo
            que el visitante elija manda (i18n/resolveLanguage.js). */}
        <LanguageRouteSync />
        <SignupSourceTracker />
        {/* Un solo Suspense envuelve todo el árbol de rutas: cada `lazy` que se
            resuelva dentro reutiliza este fallback, así no hay que repetirlo
            ruta por ruta ni anidar Suspense en el layout. */}
        <Suspense fallback={<RouteFallback />}>
          <Routes>{appRouteElements()}</Routes>
        </Suspense>
      </Router>
      <Toaster />
      <CookieConsent />
    </UserPreferencesProvider>
    </SupabaseAuthProvider>
  );
}

export default App;
