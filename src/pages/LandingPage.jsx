import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import SeoHead from '@/components/SeoHead';
import LanguageToggle from '@/components/LanguageToggle';
import { useTranslation } from 'react-i18next';
import { motion, AnimatePresence, MotionConfig } from 'framer-motion';
import {
  TrendingUp, BarChart3, ArrowRight, ArrowUpRight,
  Upload, Calculator, Sliders, MessageSquare,
  Globe, Star, Eye, Shield, Lock, ChevronDown, Check,
  FileSpreadsheet, History, LayoutGrid, Sparkles,
} from 'lucide-react';
import { useSupabaseAuth } from '@/contexts/SupabaseAuthContext';
import { BetaBadge } from '@/components/ui/BetaBadge';
// Sin animación de entrada si la página ya llegó pintada (prerender).
import { motionInitial } from '@/lib/prerenderBoot';

/* ─────────────────────────────────────────────────────────────────────────
   "Ledger" design system — un diario financiero impreso: papel y tinta.

   La landing NO sigue el tema de la app: aquí no manda la clase `dark` del
   html, así que un `dark:` en esta página no se aplicaría cuando toca y sí
   se aplicaría cuando no (el visitante puede traer el tema oscuro guardado,
   sobre un papel que sigue siendo blanco). Todo color va FIJO, y estos diez
   tokens son la única fuente: cambiar la paleta es cambiarlos a ellos.
   ───────────────────────────────────────────────────────────────────────── */
const BG         = '#faf9f7';   // papel (base)
const SURFACE    = '#f2f0ea';   // banda
const PANEL      = '#eef2fb';   // paneles de énfasis, tintados de azul
const TEXT       = '#0f172a';   // slate-900
const MUTED      = '#475569';   // slate-600
const FAINT      = '#64748b';   // slate-500 — etiquetas diminutas, 4.8:1 sobre el papel
const RULE       = 'rgba(15,23,42,0.12)';  // filete de tinta
// blue-600 y no el blue-500 de la app: sobre papel el 500 se queda en ~3:1, y
// el acento AQUÍ es texto (numeración, comillas, enlaces), no un adorno.
const ACCENT     = '#2563eb';
const ACCENT_BTN = '#2563eb';   // relleno sólido del CTA, con texto blanco
const MOCK_BG    = '#ffffff';   // la tarjeta del mock, un punto por encima del papel

const PAPER_GRID = {
  backgroundColor: BG,
  backgroundImage:
    'repeating-linear-gradient(to bottom, transparent, transparent 31px, rgba(15,23,42,0.05) 31px, rgba(15,23,42,0.05) 32px)',
};

/* Ejemplo del teaser de la calculadora: 500 €/mes al 7% anual durante 20 años.
   Se calcula aquí en vez de escribirse a mano para que la cifra de la landing no
   pueda desmentir a la calculadora a la que enlaza. */
const CALC_MONTHLY  = 500;
const CALC_RATE     = 0.07;
const CALC_YEARS    = 20;
const CALC_PERIODS  = CALC_YEARS * 12;
const CALC_MONTHLY_RATE = CALC_RATE / 12;
const CALC_FUTURE   = CALC_MONTHLY * ((Math.pow(1 + CALC_MONTHLY_RATE, CALC_PERIODS) - 1) / CALC_MONTHLY_RATE);
const CALC_PAID_IN  = CALC_MONTHLY * CALC_PERIODS;
const CALC_INTEREST = CALC_FUTURE - CALC_PAID_IN;

const rise = {
  hidden:  { opacity: 0, y: 18 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] } },
};
const stagger = { visible: { transition: { staggerChildren: 0.08 } } };

/* ─── mock del terminal (la app, en la misma tinta que la página) ─── */

const DIST_TABS = ['assets', 'regions', 'industries'];
const DIST_DATA = {
  assets:     [{ label: 'AAPL', pct: 72, color: 'bg-blue-500' }, { label: 'MSFT', pct: 55, color: 'bg-indigo-500' }, { label: 'NVDA', pct: 40, color: 'bg-violet-500' }, { label: 'ETFs', pct: 28, color: 'bg-blue-400' }],
  regions:    [{ label: 'EE.UU.', pct: 78, color: 'bg-blue-500' }, { label: 'Europa', pct: 42, color: 'bg-indigo-400' }, { label: 'Asia', pct: 22, color: 'bg-violet-400' }, { label: 'EM', pct: 10, color: 'bg-blue-300' }],
  industries: [{ label: 'Tech', pct: 68, color: 'bg-blue-500' }, { label: 'Salud', pct: 32, color: 'bg-indigo-400' }, { label: 'Finanzas', pct: 24, color: 'bg-violet-400' }, { label: 'Consumo', pct: 18, color: 'bg-blue-300' }],
};

/* Serie del panel de ejemplo. Los extremos NO son decorativos: la cartera cierra
   en +11,2% — el mismo TWR que enseña la casilla de arriba — y el índice en +6,3%.
   Esa distancia entre las dos líneas ES el argumento de la sección "El método";
   quien toque un número tiene que mover el otro. */
const CURVE_PORTFOLIO = [100, 103.4, 101.2, 106.8, 109.1, 111.2];
const CURVE_BENCHMARK = [100, 102.1,  99.4, 103.0, 104.6, 106.3];
const CHART_W = 300;
const CHART_H = 78;

/* Las dos series comparten suelo y techo a propósito: escalar cada una por su
   cuenta las haría acabar a la misma altura y el dibujo diría lo contrario de
   lo que dicen sus cifras. */
const FLOOR = Math.min(...CURVE_PORTFOLIO, ...CURVE_BENCHMARK) - 1.5;
const CEIL  = Math.max(...CURVE_PORTFOLIO, ...CURVE_BENCHMARK) + 1.5;
const toPoints = (serie) => serie.map((v, i) => [
  (i / (serie.length - 1)) * CHART_W,
  CHART_H - ((v - FLOOR) / (CEIL - FLOOR)) * CHART_H,
]);
const toPath = (pts) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');

const PORTFOLIO_PTS  = toPoints(CURVE_PORTFOLIO);
const PATH_PORTFOLIO = toPath(PORTFOLIO_PTS);
const PATH_BENCHMARK = toPath(toPoints(CURVE_BENCHMARK));
const AREA_PORTFOLIO = `${PATH_PORTFOLIO} L${CHART_W} ${CHART_H} L0 ${CHART_H} Z`;
const [LAST_X, LAST_Y] = PORTFOLIO_PTS[PORTFOLIO_PTS.length - 1];

/* El panel enseña dinero, así que lo enseña como lo escribe quien lo lee:
   "124.830 €" en español y "€124,830" en inglés. Un importe con el separador de
   la otra convención es la primera pista de que la captura es de mentira. */
const useMockFormat = () => {
  const { i18n } = useTranslation();
  const locale = (i18n.language || 'es').startsWith('es') ? 'es-ES' : 'en-US';
  const money  = (n) => new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR', maximumFractionDigits: 0, useGrouping: true }).format(n);
  const signed = (n) => `+${money(n)}`;
  const pct    = (n) => `+${new Intl.NumberFormat(locale, { style: 'percent', minimumFractionDigits: 1 }).format(n)}`;
  return { money, signed, pct };
};

const LegendMark = ({ label, dashed }) => (
  <span className="flex items-center gap-1.5">
    <svg width="14" height="4" aria-hidden="true" className="shrink-0 overflow-visible">
      <line
        x1="0" y1="2" x2="14" y2="2" strokeWidth="2" strokeLinecap="round"
        stroke={dashed ? 'rgba(100,116,139,0.8)' : ACCENT}
        strokeDasharray={dashed ? '3 3' : undefined}
      />
    </svg>
    <span className="font-ledger text-[8px] uppercase tracking-[0.12em]" style={{ color: FAINT }}>{label}</span>
  </span>
);

const MockTerminal = () => {
  const { t, i18n } = useTranslation();
  const { money, signed, pct } = useMockFormat();
  const [activeTab, setActiveTab] = useState('assets');
  const months = t('landing.mock_months_ext', { returnObjects: true });
  const monthLabels = Array.isArray(months) ? months : [];
  const tabLabels = {
    assets:     t('landing.mock_tab_assets'),
    regions:    t('landing.mock_tab_regions'),
    industries: t('landing.mock_tab_industries'),
  };

  return (
    <div
      className="w-full rounded-xl border p-4 sm:p-5 space-y-3.5"
      style={{ backgroundColor: MOCK_BG, borderColor: 'rgba(15,23,42,0.10)', boxShadow: '0 24px 60px rgba(15,23,42,0.10)' }}
    >
      {/* Cabecera: el alcance y los brokers activos, como en la pantalla real */}
      <div className="flex items-center justify-between gap-3 pb-3" style={{ borderBottom: `1px solid ${RULE}` }}>
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
          <span className="font-ledger text-[10px] uppercase tracking-[0.16em] truncate" style={{ color: MUTED }}>
            {t('landing.mock_scope')}
          </span>
        </div>
        <div className="flex gap-1.5 shrink-0">
          {['DeGiro', 'IBKR'].map((b) => (
            <span
              key={b}
              className="font-ledger text-[9px] px-2 py-1 rounded-md border"
              style={{ color: MUTED, backgroundColor: 'rgba(15,23,42,0.03)', borderColor: RULE }}
            >
              {b}
            </span>
          ))}
        </div>
      </div>

      {/* La cifra que se busca al abrir la app y, al lado, la que dice si va bien */}
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="font-ledger text-[9px] uppercase tracking-[0.18em] mb-1" style={{ color: FAINT }}>{t('landing.mock_total')}</p>
          <p className="font-display font-black leading-none text-[26px] sm:text-[30px] tabular-nums truncate" style={{ color: TEXT }}>{money(124830)}</p>
        </div>
        <div className="text-right shrink-0">
          <p className="font-ledger text-[9px] uppercase tracking-[0.18em] mb-1" style={{ color: FAINT }}>{t('landing.mock_twr')}</p>
          <p className="font-ledger text-[13px] font-bold text-emerald-600 tabular-nums leading-none">{pct(0.112)}</p>
        </div>
      </div>

      {/* Cartera contra índice: la comparación que justifica calcular un TWR */}
      <div className="rounded-xl px-3 pt-3 pb-2.5 border" style={{ backgroundColor: 'rgba(15,23,42,0.02)', borderColor: 'rgba(15,23,42,0.08)' }}>
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 mb-2">
          <span className="font-ledger text-[9px] uppercase tracking-[0.16em]" style={{ color: FAINT }}>{t('landing.mock_chart_label')}</span>
          <span className="flex items-center gap-2.5">
            <LegendMark label={t('landing.mock_legend_portfolio')} />
            <LegendMark label="S&P 500" dashed />
          </span>
        </div>
        <svg viewBox={`0 0 ${CHART_W} ${CHART_H}`} className="w-full block overflow-visible" role="presentation">
          <defs>
            <linearGradient id="tzCurveFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={ACCENT} stopOpacity="0.30" />
              <stop offset="100%" stopColor={ACCENT} stopOpacity="0" />
            </linearGradient>
          </defs>
          {[0.33, 0.66].map((f) => (
            <line key={f} x1="0" x2={CHART_W} y1={CHART_H * f} y2={CHART_H * f} stroke="rgba(15,23,42,0.07)" strokeWidth="1" />
          ))}
          <path d={AREA_PORTFOLIO} fill="url(#tzCurveFill)" />
          <path d={PATH_BENCHMARK} fill="none" stroke="rgba(100,116,139,0.8)" strokeWidth="1.25" strokeDasharray="3 3" strokeLinecap="round" />
          <path d={PATH_PORTFOLIO} fill="none" stroke={ACCENT} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx={LAST_X} cy={LAST_Y} r="3.2" fill={ACCENT} stroke={MOCK_BG} strokeWidth="2" />
        </svg>
        <div className="flex justify-between mt-1.5">
          {monthLabels.map((mes) => (
            <span key={mes} className="font-ledger text-[8px]" style={{ color: FAINT }}>{mes}</span>
          ))}
        </div>
      </div>

      {/* Ganancia total y de qué se compone — realizado + latente cuadran con ella */}
      <div className="grid grid-cols-3 gap-2">
        {[
          { label: t('landing.mock_gain'),       val: signed(9240), cls: 'text-emerald-600' },
          { label: t('landing.mock_realized'),   val: signed(3120), cls: 'text-emerald-600' },
          { label: t('landing.mock_unrealized'), val: signed(6120), cls: 'text-blue-600' },
        ].map(({ label, val, cls }) => (
          <div key={label} className="rounded-xl p-2.5 border min-w-0" style={{ backgroundColor: 'rgba(15,23,42,0.03)', borderColor: 'rgba(15,23,42,0.08)' }}>
            <p className="text-[9px] mb-1 font-ledger truncate" style={{ color: FAINT }}>{label}</p>
            <p className={`text-[11px] font-bold font-ledger tabular-nums truncate ${cls}`}>{val}</p>
          </div>
        ))}
      </div>

      <div className="rounded-xl p-3 border" style={{ backgroundColor: 'rgba(15,23,42,0.02)', borderColor: 'rgba(15,23,42,0.08)' }}>
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <p className="text-[9px] font-ledger uppercase tracking-[0.16em] truncate" style={{ color: FAINT }}>{t('landing.mock_distribution')}</p>
          <p className="font-ledger text-[9px] shrink-0" style={{ color: MUTED }}>
            {t('landing.mock_score')} <span className="text-blue-600 font-bold tabular-nums">87</span>
          </p>
        </div>
        <div className="flex gap-1 mb-2.5" role="group" aria-label={t('landing.mock_distribution')}>
          {DIST_TABS.map(tab => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              aria-pressed={activeTab === tab}
              className={`px-2.5 py-1.5 rounded-md text-[9px] font-bold font-ledger transition-all border ${activeTab === tab ? 'text-blue-700 border-blue-500/30' : 'text-slate-500 border-transparent hover:text-slate-900'}`}
              style={activeTab === tab ? { backgroundColor: 'rgba(37,99,235,0.10)' } : {}}
            >
              {tabLabels[tab]}
            </button>
          ))}
        </div>
        <div className="space-y-1.5">
          {DIST_DATA[activeTab].map(({ label, pct: share, color }) => (
            <div key={label} className="flex items-center gap-2">
              <span className="text-[8px] w-10 shrink-0 truncate font-ledger" style={{ color: FAINT }}>{label}</span>
              <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'rgba(15,23,42,0.07)' }}>
                <div className={`h-full ${color} rounded-full transition-all duration-300`} style={{ width: `${share}%` }} />
              </div>
              <span className="text-[8px] w-6 text-right font-ledger tabular-nums" style={{ color: FAINT }}>{share}%</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

/* ─── small building blocks ─── */

const Eyebrow = ({ num, label }) => (
  <div className="flex items-baseline gap-3">
    <span className="font-ledger text-sm font-bold" style={{ color: ACCENT }}>{num}</span>
    <span className="font-ledger text-[11px] uppercase tracking-[0.24em]" style={{ color: FAINT }}>{label}</span>
  </div>
);

const SectionHead = ({ num, eyebrow, title, subtitle }) => (
  <div className="grid lg:grid-cols-12 gap-5 lg:gap-10 items-start">
    <div className="lg:col-span-3 lg:pt-3">
      <Eyebrow num={num} label={eyebrow} />
    </div>
    <div className="lg:col-span-9">
      <h2 className="font-display font-black leading-[calc(1.03em+10px)] tracking-tight text-[2rem] md:text-4xl md:leading-10 lg:text-[2.9rem]" style={{ color: TEXT }}>
        {title}
      </h2>
      {subtitle && <p className="mt-3 text-[15px] md:text-base md:leading-6 max-w-2xl leading-relaxed" style={{ color: MUTED }}>{subtitle}</p>}
    </div>
  </div>
);

/* ─── FAQ accordion ─── */

const FaqItem = ({ question, answer, idx }) => {
  const [open, setOpen] = useState(false);
  const panelId = `faq-panel-${idx}`;
  return (
    <div className="border-t" style={{ borderColor: RULE }}>
      {/* Un <button> y no un <div onClick>: si no, la pregunta no se abre con el
          teclado y un lector de pantalla no sabe que hay algo plegado detrás. */}
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        aria-expanded={open}
        aria-controls={panelId}
        className="w-full flex items-center gap-4 sm:gap-5 py-5 text-left transition-colors hover:bg-slate-900/2.5 focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-blue-500/60 rounded-sm"
      >
        <span className="font-ledger text-xs shrink-0 w-8" style={{ color: FAINT }}>{String(idx + 1).padStart(2, '0')}</span>
        <span className="font-display text-lg md:text-xl md:leading-7 font-semibold flex-1 leading-snug" style={{ color: TEXT }}>{question}</span>
        <ChevronDown className="w-4 h-4 shrink-0 transition-transform duration-200" style={{ color: MUTED, transform: open ? 'rotate(180deg)' : 'rotate(0deg)' }} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="body"
            id={panelId}
            initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.24, ease: 'easeInOut' }}
            className="overflow-hidden"
          >
            <p className="text-[15px] leading-relaxed pb-6 max-w-2xl pl-12 sm:pl-13" style={{ color: MUTED }}>{answer}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

/* ─────────────────────────────────────────────────────────────────────────
   Landing page
   ───────────────────────────────────────────────────────────────────────── */

const LandingPage = () => {
  const { t, i18n } = useTranslation();
  const { money } = useMockFormat();
  const { user, signInAsDemo } = useSupabaseAuth();

  if (user) return <Navigate to="/app" replace />;

  const painPoints = [
    { icon: Eye,       title: t('landing.pain_0_title'), body: t('landing.pain_0_body') },
    { icon: BarChart3, title: t('landing.pain_1_title'), body: t('landing.pain_1_body') },
    { icon: Globe,     title: t('landing.pain_2_title'), body: t('landing.pain_2_body') },
  ];

  const steps = [
    { icon: Upload,    title: t('landing.how_0_title'), body: t('landing.how_0_body') },
    { icon: BarChart3, title: t('landing.how_1_title'), body: t('landing.how_1_body') },
    { icon: Sliders,   title: t('landing.how_2_title'), body: t('landing.how_2_body') },
  ];

  const features = [
    { icon: Upload,        title: t('landing.feat_0_title'), body: t('landing.feat_0_body') },
    { icon: TrendingUp,    title: t('landing.feat_1_title'), body: t('landing.feat_1_body') },
    { icon: BarChart3,     title: t('landing.feat_2_title'), body: t('landing.feat_2_body') },
    { icon: Star,          title: t('landing.feat_3_title'), body: t('landing.feat_3_body') },
    { icon: Globe,         title: t('landing.feat_4_title'), body: t('landing.feat_4_body') },
    { icon: Calculator,    title: t('landing.feat_5_title'), body: t('landing.feat_5_body') },
    { icon: Sliders,       title: t('landing.feat_6_title'), body: t('landing.feat_6_body') },
    { icon: MessageSquare, title: t('landing.feat_7_title'), body: t('landing.feat_7_body') },
    { icon: FileSpreadsheet, title: t('landing.feat_8_title'), body: t('landing.feat_8_body') },
    { icon: History,         title: t('landing.feat_9_title'), body: t('landing.feat_9_body') },
    { icon: LayoutGrid,      title: t('landing.feat_10_title'), body: t('landing.feat_10_body') },
    { icon: Sparkles,        title: t('landing.feat_11_title'), body: t('landing.feat_11_body') },
  ];

  const security = [
    { icon: Lock,   title: t('landing.security_0_title'), body: t('landing.security_0_body') },
    { icon: Shield, title: t('landing.security_1_title'), body: t('landing.security_1_body') },
    { icon: Globe,  title: t('landing.security_2_title'), body: t('landing.security_2_body') },
    { icon: Eye,    title: t('landing.security_3_title'), body: t('landing.security_3_body') },
  ];

  const pricingFeatures = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(i => t(`landing.pricing_f${i}`));
  const faqs = [0, 1, 2, 3, 4, 5].map(i => ({ q: t(`landing.faq_${i}_q`), a: t(`landing.faq_${i}_a`) }));

  return (
    /* reducedMotion="user": con "reducir movimiento" activado en el sistema, los
       desplazamientos de entrada pasan a ser sólo opacidad. */
    <MotionConfig reducedMotion="user">
    <div className="min-h-screen antialiased" style={{ ...PAPER_GRID, color: TEXT }}>
      <SeoHead path="/" schema="app" title={t('landing.title')} description={t('landing.meta_description')} lang={i18n.language} />

      {/* ── Masthead ── */}
      <header className="sticky top-0 z-50" style={{ backgroundColor: 'rgba(250,249,247,0.85)', backdropFilter: 'blur(8px)', borderBottom: `1px solid ${RULE}` }}>
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-7 h-7 rounded-md flex items-center justify-center" style={{ backgroundColor: ACCENT }}>
              <TrendingUp className="w-4 h-4" style={{ color: '#fff' }} />
            </div>
            <span className="font-display text-xl font-black tracking-tight" style={{ color: TEXT }}>Trazza</span>
            <span className="hidden sm:inline font-ledger text-[10px] uppercase tracking-[0.2em] pl-3 ml-1" style={{ color: FAINT, borderLeft: `1px solid ${RULE}` }}>
              {t('landing.hero_badge')}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {/* En móvil va en el pie: aquí no cabe sin partir el botón de registro */}
            <LanguageToggle className="hidden sm:flex mr-1" />
            <Link to="/auth">
              <button className="font-ledger text-xs uppercase tracking-wider px-2.5 sm:px-3 py-2 min-h-[40px] lg:min-h-0 whitespace-nowrap transition-colors hover:opacity-70" style={{ color: MUTED }}>
                {t('landing.sign_in')}
              </button>
            </Link>
            <Link to="/auth?mode=signup">
              <button className="font-ledger text-xs font-bold uppercase tracking-wider px-3 sm:px-4 py-2 min-h-[40px] lg:min-h-0 rounded-md whitespace-nowrap transition-transform hover:-translate-y-px" style={{ backgroundColor: ACCENT_BTN, color: '#fff' }}>
                {/* En 360px "Únete a la beta privada" partía el botón en tres renglones */}
                <span className="sm:hidden">{t('landing.get_started_short')}</span>
                <span className="hidden sm:inline">{t('landing.get_started')}</span>
              </button>
            </Link>
          </div>
        </div>
      </header>

      {/* ── Hero (asymmetric) ── */}
      <section className="max-w-6xl mx-auto px-6 pt-14 md:pt-20 pb-10">
        <div className="grid lg:grid-cols-12 gap-12 lg:gap-8 items-start [&>div]:min-w-0">
          <motion.div className="lg:col-span-7" initial={motionInitial('hidden')} animate="visible" variants={stagger}>
            {/* Lo primero que ve quien no nos conoce: en qué estado está esto. */}
            <motion.div variants={rise} className="flex items-center gap-2 mb-5">
              <BetaBadge tone="light" />
              <span className="text-xs font-medium tracking-wide" style={{ color: MUTED }}>{t('beta_badge.note')}</span>
            </motion.div>
            <motion.h1 variants={rise} className="font-display font-black tracking-tight leading-[0.98] text-[clamp(2.35rem,10.5vw,3.4rem)] sm:text-7xl sm:leading-none xl:text-[5.4rem]" style={{ color: TEXT }}>
              {t('landing.hero_h1_1')}<br />
              <span style={{ color: ACCENT, fontStyle: 'italic', fontWeight: 500 }}>{t('landing.hero_h1_2')}</span><br />
              {t('landing.hero_h1_3')}
            </motion.h1>

            <motion.p variants={rise} className="mt-7 text-lg leading-relaxed max-w-xl" style={{ color: MUTED }}>
              {t('landing.hero_subtitle')}
            </motion.p>

            <motion.div variants={rise} className="mt-9 flex flex-wrap items-center gap-3">
              <Link to="/auth?mode=signup">
                <button className="group inline-flex items-center gap-2 font-bold px-7 py-3.5 rounded-lg text-sm transition-transform hover:-translate-y-0.5" style={{ backgroundColor: ACCENT_BTN, color: '#fff', boxShadow: '0 12px 28px rgba(37,99,235,0.24)' }}>
                  {t('landing.cta_primary')}
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                </button>
              </Link>
              <button onClick={signInAsDemo} className="inline-flex items-center gap-2 font-semibold text-sm px-2 py-3.5 transition-colors hover:opacity-70" style={{ color: TEXT, textDecoration: 'underline', textUnderlineOffset: '5px', textDecorationColor: RULE }}>
                {t('landing.cta_demo')}
                <ArrowUpRight className="w-4 h-4" />
              </button>
            </motion.div>

            <motion.p variants={rise} className="mt-7 font-ledger text-[12px] leading-relaxed" style={{ color: FAINT }}>
              {t('landing.brokers_line')}
            </motion.p>
          </motion.div>

          <motion.div
            className="lg:col-span-5 lg:-mr-4 xl:-mr-10"
            initial={motionInitial({ opacity: 0, y: 24 })} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1], delay: 0.15 }}
          >
            <div className="lg:rotate-[1.2deg] lg:hover:rotate-0 transition-transform duration-500">
              <MockTerminal />
            </div>
            <p className="mt-3 font-ledger text-[10px] uppercase tracking-[0.18em] text-right" style={{ color: FAINT }}>
              {t('landing.mock_caption')}
            </p>
          </motion.div>
        </div>
      </section>

      {/* ── 01 · Problem ── */}
      <section className="max-w-6xl mx-auto px-6 py-20 md:py-24">
        <SectionHead num="01" eyebrow={t('landing.eyebrow_problem')} title={t('landing.pain_title')} subtitle={t('landing.pain_subtitle')} />
        <ol className="mt-12">
          {painPoints.map(({ icon: Icon, title, body }, i) => (
            <motion.li
              key={title}
              initial={motionInitial({ opacity: 0, y: 16 })} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.5, delay: i * 0.08 }}
              className="grid md:grid-cols-12 gap-3 md:gap-8 py-7 items-start group transition-colors hover:bg-slate-900/[0.035]"
              style={{ borderTop: `1px solid ${RULE}`, borderBottom: i === painPoints.length - 1 ? `1px solid ${RULE}` : 'none' }}
            >
              <div className="md:col-span-1 flex items-center gap-3">
                <span className="font-ledger text-sm" style={{ color: ACCENT }}>{String(i + 1).padStart(2, '0')}</span>
              </div>
              <div className="md:col-span-4 flex items-center gap-3">
                <Icon className="w-4 h-4 shrink-0" style={{ color: MUTED }} />
                <h3 className="font-display text-xl md:text-2xl font-semibold" style={{ color: TEXT }}>{title}</h3>
              </div>
              <p className="md:col-span-7 text-[15px] leading-relaxed" style={{ color: MUTED }}>{body}</p>
            </motion.li>
          ))}
        </ol>
      </section>

      {/* ── 02 · How it works ── */}
      <section style={{ backgroundColor: SURFACE, borderTop: `1px solid ${RULE}`, borderBottom: `1px solid ${RULE}` }}>
        <div className="max-w-6xl mx-auto px-6 py-20 md:py-24">
          <SectionHead num="02" eyebrow={t('landing.eyebrow_how')} title={t('landing.how_title')} subtitle={t('landing.how_subtitle')} />
          <div className="grid md:grid-cols-3 gap-10 md:gap-6 mt-14">
            {steps.map(({ icon: Icon, title, body }, i) => (
              <motion.div
                key={title}
                initial={motionInitial({ opacity: 0, y: 20 })} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.5, delay: i * 0.1 }}
                className={i === 1 ? 'md:mt-10' : i === 2 ? 'md:mt-20' : ''}
              >
                <div className="flex items-baseline gap-3" style={{ borderTop: `2px solid ${TEXT}`, paddingTop: '1rem' }}>
                  <span className="font-display text-5xl font-black leading-none" style={{ color: TEXT }}>{String(i + 1).padStart(2, '0')}</span>
                  <Icon className="w-5 h-5" style={{ color: ACCENT }} />
                </div>
                <h3 className="font-display text-2xl font-bold mt-4" style={{ color: TEXT }}>{title}</h3>
                <p className="text-[15px] leading-relaxed mt-2 max-w-xs" style={{ color: MUTED }}>{body}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── 03 · Capabilities (spec sheet) ── */}
      <section className="max-w-6xl mx-auto px-6 py-20 md:py-24">
        <SectionHead num="03" eyebrow={t('landing.eyebrow_features')} title={t('landing.features_title')} subtitle={t('landing.features_subtitle')} />
        <div className="grid sm:grid-cols-2 mt-12" style={{ borderTop: `1px solid ${RULE}`, borderLeft: `1px solid ${RULE}` }}>
          {features.map(({ icon: Icon, title, body }, i) => (
            <motion.div
              key={title}
              initial={motionInitial({ opacity: 0 })} whileInView={{ opacity: 1 }} viewport={{ once: true }} transition={{ duration: 0.4, delay: (i % 2) * 0.06 }}
              className="p-6 md:p-7 group transition-colors hover:bg-slate-900/[0.035]"
              style={{ borderRight: `1px solid ${RULE}`, borderBottom: `1px solid ${RULE}` }}
            >
              <div className="flex items-center justify-between mb-4">
                <span className="font-ledger text-[11px]" style={{ color: FAINT }}>F{String(i + 1).padStart(2, '0')}</span>
                <Icon className="w-4 h-4" style={{ color: MUTED }} />
              </div>
              <h3 className="font-display text-lg font-bold mb-1.5 transition-colors group-hover:text-[#2563eb]" style={{ color: TEXT }}>{title}</h3>
              <p className="text-[13.5px] leading-relaxed" style={{ color: MUTED }}>{body}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ── 05 · The method (editorial pull-quote) ── */}
      <section style={{ backgroundColor: PANEL, borderTop: `1px solid ${RULE}`, borderBottom: `1px solid ${RULE}` }}>
        <div className="max-w-6xl mx-auto px-6 py-24 md:py-28">
          <div className="grid lg:grid-cols-12 gap-6 lg:gap-10">
            <div className="lg:col-span-3">
              <Eyebrow num="04" label={t('landing.eyebrow_method')} />
              <p className="font-ledger text-[11px] uppercase tracking-[0.18em] mt-6" style={{ color: MUTED }}>{t('landing.method_lead')}</p>
            </div>
            <div className="lg:col-span-9">
              <p className="font-display font-black leading-[1.1] tracking-tight text-[1.9rem] md:text-4xl md:leading-10 lg:text-[2.9rem]" style={{ color: TEXT }}>
                <span style={{ color: ACCENT }}>“</span>{t('landing.method_quote')}<span style={{ color: ACCENT }}>”</span>
              </p>
              <p className="font-ledger text-[13px] leading-relaxed mt-8 max-w-xl pt-5" style={{ color: MUTED, borderTop: `1px solid ${RULE}` }}>
                {t('landing.method_note')}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── 06 · Compound calculator (teaser → dedicated page for SEO) ── */}
      <section className="max-w-6xl mx-auto px-6 py-20 md:py-24">
        <SectionHead num="05" eyebrow={t('landing.eyebrow_calc')} title={t('landing.calc_title')} subtitle={t('landing.calc_subtitle')} />
        <motion.div
          initial={motionInitial({ opacity: 0, y: 18 })} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.5, delay: 0.1 }}
          className="mt-12 grid lg:grid-cols-12 gap-6 items-center rounded-2xl p-8 md:p-10"
          style={{ border: `1px solid ${RULE}`, backgroundColor: SURFACE }}
        >
          <div className="lg:col-span-8 flex items-start gap-5">
            <div className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: 'rgba(37,99,235,0.08)', border: `1px solid ${RULE}` }}>
              <Calculator className="w-5 h-5" style={{ color: ACCENT }} />
            </div>
            <div className="min-w-0">
              <p className="font-ledger text-[10px] uppercase tracking-[0.2em]" style={{ color: FAINT }}>{t('landing.calc_example_title')}</p>
              <p className="text-[15px] leading-relaxed mt-1.5" style={{ color: MUTED }}>
                {t('landing.calc_example_terms', { amount: money(CALC_MONTHLY), rate: '7%', years: CALC_YEARS })}
              </p>
              <p className="font-display text-3xl md:text-4xl font-black mt-2 tabular-nums" style={{ color: TEXT }}>{money(CALC_FUTURE)}</p>
              <p className="font-ledger text-[12px] leading-relaxed mt-2" style={{ color: FAINT }}>
                {t('landing.calc_example_split', { contributed: money(CALC_PAID_IN), interest: money(CALC_INTEREST) })}
              </p>
            </div>
          </div>
          <div className="lg:col-span-4 lg:text-right">
            <Link to="/calculadora-interes-compuesto" className="inline-block">
              <button className="group inline-flex items-center gap-2 font-bold px-7 py-3.5 rounded-lg text-sm transition-transform hover:-translate-y-0.5" style={{ backgroundColor: ACCENT_BTN, color: '#fff' }}>
                {t('landing.calc_open')}
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
              </button>
            </Link>
          </div>
        </motion.div>
      </section>

      {/* ── 07 · Security ── */}
      <section style={{ backgroundColor: SURFACE, borderTop: `1px solid ${RULE}`, borderBottom: `1px solid ${RULE}` }}>
        <div className="max-w-6xl mx-auto px-6 py-20 md:py-24">
          <SectionHead num="06" eyebrow={t('landing.eyebrow_security')} title={t('landing.security_title')} subtitle={t('landing.security_subtitle')} />
          <div className="grid sm:grid-cols-2 gap-x-10 mt-12">
            {security.map(({ icon: Icon, title, body }, i) => (
              <motion.div
                key={title}
                initial={motionInitial({ opacity: 0, y: 14 })} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.45, delay: (i % 2) * 0.08 }}
                className="flex gap-4 py-6" style={{ borderTop: `1px solid ${RULE}` }}
              >
                <Icon className="w-4 h-4 mt-1 shrink-0" style={{ color: ACCENT }} />
                <div>
                  <h3 className="font-display text-lg font-bold mb-1" style={{ color: TEXT }}>{title}</h3>
                  <p className="text-[14px] leading-relaxed" style={{ color: MUTED }}>{body}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── 08 · FAQ ── */}
      <section className="max-w-6xl mx-auto px-6 py-20 md:py-24">
        <SectionHead num="07" eyebrow={t('landing.eyebrow_faq')} title={t('landing.faq_title')} />
        <div className="mt-12 grid lg:grid-cols-12 gap-10">
          <div className="lg:col-span-8">
            {faqs.map(({ q, a }, i) => (
              <FaqItem key={q} question={q} answer={a} idx={i} />
            ))}
            <div style={{ borderTop: `1px solid ${RULE}` }} />
          </div>
          <div className="lg:col-span-4">
            <div className="rounded-2xl p-6" style={{ border: `1px solid ${RULE}`, backgroundColor: SURFACE }}>
              <MessageSquare className="w-4 h-4 mb-3" style={{ color: ACCENT }} />
              <h3 className="font-display text-lg font-bold" style={{ color: TEXT }}>{t('landing.faq_more_title')}</h3>
              <p className="text-[14px] leading-relaxed mt-2" style={{ color: MUTED }}>{t('landing.faq_more_body')}</p>
              <Link to="/contact" className="inline-flex items-center gap-1.5 mt-3 py-2.5 min-h-[40px] lg:min-h-0 lg:mt-4 lg:py-0 font-ledger text-[11px] uppercase tracking-[0.16em] transition-colors hover:opacity-70" style={{ color: ACCENT }}>
                {t('landing.faq_more_cta')}
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── 09 · Pricing + final CTA ── */}
      <section style={{ backgroundColor: PANEL, borderTop: `1px solid ${RULE}` }}>
        <div className="max-w-6xl mx-auto px-6 py-20 md:py-28">
          <Eyebrow num="08" label={t('landing.eyebrow_pricing')} />
          <div className="grid lg:grid-cols-12 gap-12 items-start mt-12">
            <div className="lg:col-span-5">
              <h2 className="font-display font-black tracking-tight leading-[1.02] text-4xl md:text-5xl md:leading-none" style={{ color: TEXT }}>{t('landing.pricing_title')}</h2>
              <p className="mt-3 text-[15px]" style={{ color: MUTED }}>{t('landing.pricing_subtitle')}</p>

              <div className="flex items-end gap-2 mt-10">
                {/* En Fraunces Black el € tiene barras que se meten dentro del 0 y
                    ninguna separación lo arregla (medido hasta 0.13em, seguían tocándose).
                    Va en la mono del sistema, que es donde vive el resto de las cifras. */}
                <span className="font-ledger text-6xl md:text-7xl md:leading-none font-bold leading-none" style={{ color: TEXT }}>{t('landing.pricing_price')}</span>
                <span className="font-ledger text-sm mb-2" style={{ color: MUTED }}>{t('landing.pricing_period')}</span>
                <span className="font-ledger text-[10px] uppercase tracking-[0.2em] mb-3 ml-2 px-2 py-1 rounded" style={{ color: ACCENT, border: `1px solid ${RULE}` }}>Beta</span>
              </div>
              <p className="mt-3 text-sm" style={{ color: MUTED }}>{t('landing.pricing_desc')}</p>

              <Link to="/auth?mode=signup" className="block mt-9">
                <button className="group inline-flex items-center gap-2 font-bold px-8 py-4 rounded-lg text-sm transition-transform hover:-translate-y-0.5" style={{ backgroundColor: ACCENT_BTN, color: '#fff' }}>
                  {t('landing.pricing_cta')}
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                </button>
              </Link>
            </div>

            <div className="lg:col-span-7 lg:pl-10" style={{ borderLeft: `1px solid ${RULE}` }}>
              <div className="grid sm:grid-cols-2 gap-x-8">
                {pricingFeatures.map((feat) => (
                  <div key={feat} className="flex items-start gap-3 py-3" style={{ borderBottom: `1px solid ${RULE}` }}>
                    <Check className="w-4 h-4 mt-0.5 shrink-0" style={{ color: ACCENT }} />
                    <span className="text-[14px] leading-snug" style={{ color: '#334155' }}>{feat}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Footer (colophon) ── */}
      <footer className="max-w-6xl mx-auto px-6 py-12">
        <div className="flex flex-col md:flex-row items-center justify-between gap-5">
          <div className="flex items-center gap-2.5">
            <div className="w-6 h-6 rounded-md flex items-center justify-center" style={{ backgroundColor: ACCENT }}>
              <TrendingUp className="w-3.5 h-3.5" style={{ color: '#fff' }} />
            </div>
            <span className="font-display font-black text-sm" style={{ color: TEXT }}>Trazza</span>
          </div>
          <p className="font-ledger text-[11px] uppercase tracking-[0.14em]" style={{ color: FAINT }}>{t('landing.footer_copy', { year: new Date().getFullYear() })}</p>
          <div className="flex flex-wrap justify-center gap-x-5 font-ledger text-[11px] uppercase tracking-[0.14em] [&>a]:py-2.5 [&>a]:min-h-[40px] [&>a]:inline-flex [&>a]:items-center lg:[&>a]:min-h-0 lg:[&>a]:py-0">
            {/* Etiqueta corta: con el titular entero ("Simula el poder del interés
                compuesto") la fila sacaba la página 27px fuera de un móvil de 360px */}
            <Link to="/calculadora-interes-compuesto" className="transition-colors hover:opacity-60" style={{ color: MUTED }}>{t('landing.footer_calc')}</Link>
            <Link to="/calculadora-dividendos" className="transition-colors hover:opacity-60" style={{ color: MUTED }}>{t('landing.footer_dividends')}</Link>
            <Link to="/calculadora-fire" className="transition-colors hover:opacity-60" style={{ color: MUTED }}>{t('landing.footer_fire')}</Link>
            <Link to="/calculadora-plusvalias" className="transition-colors hover:opacity-60" style={{ color: MUTED }}>{t('landing.footer_capital_gains')}</Link>
            <Link to="/calculadora-renta-broker" className="transition-colors hover:opacity-60" style={{ color: MUTED }}>{t('landing.footer_renta')}</Link>
            <Link to="/calculadora-precio-medio" className="transition-colors hover:opacity-60" style={{ color: MUTED }}>{t('landing.footer_avg')}</Link>
            <Link to="/guias" className="transition-colors hover:opacity-60" style={{ color: MUTED }}>{t('landing.footer_guides')}</Link>
            <Link to="/blog" className="transition-colors hover:opacity-60" style={{ color: MUTED }}>{t('landing.footer_blog')}</Link>
            <Link to="/privacy" className="transition-colors hover:opacity-60" style={{ color: MUTED }}>{t('landing.footer_privacy')}</Link>
            <Link to="/terms" className="transition-colors hover:opacity-60" style={{ color: MUTED }}>{t('landing.footer_terms')}</Link>
            <Link to="/contact" className="transition-colors hover:opacity-60" style={{ color: MUTED }}>{t('landing.footer_contact')}</Link>
          </div>
          <LanguageToggle className="font-ledger" />
        </div>
      </footer>
    </div>
    </MotionConfig>
  );
};

export default LandingPage;
