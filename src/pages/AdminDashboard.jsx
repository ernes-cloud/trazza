import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Helmet } from 'react-helmet';
import { useNavigate } from 'react-router-dom';
import { Loader2, Users, Zap, ShieldCheck, RefreshCw, Database, Search, UserCog, XCircle, LayoutDashboard, Server, Download, Copy, Award, Percent, Terminal, Trash2, Mail, Plus, Check, X, AtSign, Newspaper } from 'lucide-react';
import { useUserPlan } from '@/hooks/useUserPlan';
import { useToast } from '@/components/ui/use-toast';
import FunnelPanel from '@/components/admin/FunnelPanel';
import { fmtNum, fmtTokens, fmtDate, fmtPct, adminFetch } from '@/components/admin/adminUtils';
import { TabButton, StatCard, InsightCard, GrowthChart, AdoptionPanel, FeatureRow, PlanPill, PlanBadge, BetaStatusChip, PlanDialog, SortTh } from '@/components/admin/AdminWidgets';
import { HealthPanel, ImportHealthPanel, EnvironmentPanel } from '@/components/admin/SystemPanels';
import { BlogTab } from '@/components/admin/BlogTab';
import { LogConsole } from '@/components/admin/LogConsole';

// ── Main page ─────────────────────────────────────────────────────────────────
export default function AdminDashboard() {
  const { t }      = useTranslation();
  const navigate   = useNavigate();
  const { toast }  = useToast();
  const { isAdmin, loading: planLoading } = useUserPlan();

  const [activeTab, setActiveTab] = useState('overview');

  // ── Stats ─────────────────────────────────────────────────────────────────
  const [stats,       setStats]       = useState(null);
  const [statsLoad,   setStatsLoad]   = useState(true);
  const [statsError,  setStatsError]  = useState(null);
  const [lastRefresh, setLastRefresh] = useState(null);

  // ── Health ────────────────────────────────────────────────────────────────
  const [health,    setHealth]    = useState(null);
  const [healthLoad,setHealthLoad]= useState(true);
  const healthTimer = useRef(null);

  // ── Users ─────────────────────────────────────────────────────────────────
  const [users,      setUsers]      = useState([]);
  const [usersPage,  setUsersPage]  = useState(1);
  const [usersTotal, setUsersTotal] = useState(0);
  const [usersLoad,  setUsersLoad]  = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [planFilter, setPlanFilter] = useState('');
  const [sortField,  setSortField]  = useState('createdAt');
  const [sortDir,    setSortDir]    = useState('desc');
  const searchTimer = useRef(null);

  // ── Plan dialog ───────────────────────────────────────────────────────────
  const [planDialog, setPlanDialog] = useState(null);
  const [planSaving, setPlanSaving] = useState(false);

  // ── Beta access ───────────────────────────────────────────────────────────
  const [betaReqs,        setBetaReqs]        = useState([]);
  const [betaLoad,        setBetaLoad]        = useState(false);
  const [betaSearch,      setBetaSearch]      = useState('');
  const [betaStatus,      setBetaStatus]      = useState('pending');  // default to the actionable queue
  const [pendingCount,    setPendingCount]    = useState(0);
  const [decidingId,      setDecidingId]      = useState(null);
  const [rejectDialog,    setRejectDialog]    = useState(null);
  const [allowlist,       setAllowlist]       = useState([]);
  const [allowValue,      setAllowValue]      = useState('');
  const [allowType,       setAllowType]       = useState('email');
  const [allowSaving,     setAllowSaving]     = useState(false);
  const betaSearchTimer   = useRef(null);

  // ── Derived metrics ───────────────────────────────────────────────────────
  const derived = useMemo(() => {
    if (!stats) return {};
    const { totalUsers = 0, activeUsers7d = 0, plans = {}, callsTotal = {} } = stats;
    const nonAdmin = Math.max(1, totalUsers - (plans.admin || 0));
    const totalAI  = Object.values(callsTotal).reduce((a, b) => a + b, 0);
    return {
      conversionRate: ((plans.premium || 0) / nonAdmin) * 100,
      avgAI:          totalAI / Math.max(1, totalUsers),
      activeRate:     (activeUsers7d / Math.max(1, totalUsers)) * 100,
      totalAI,
    };
  }, [stats]);

  // ── Sorted users (client-side) ────────────────────────────────────────────
  const sortedUsers = useMemo(() => {
    const arr = [...users];
    arr.sort((a, b) => {
      let av = a[sortField] ?? '', bv = b[sortField] ?? '';
      if (sortField === 'totalCalls') { av = a.totalCalls || 0; bv = b.totalCalls || 0; }
      else if (sortField === 'createdAt' || sortField === 'lastSignIn') {
        av = new Date(av || 0).getTime(); bv = new Date(bv || 0).getTime();
      } else { av = String(av).toLowerCase(); bv = String(bv).toLowerCase(); }
      if (av < bv) return sortDir === 'asc' ? -1 : 1;
      if (av > bv) return sortDir === 'asc' ?  1 : -1;
      return 0;
    });
    return arr;
  }, [users, sortField, sortDir]);

  // ── Fetch functions ───────────────────────────────────────────────────────
  const fetchStats = useCallback(async () => {
    setStatsLoad(true); setStatsError(null);
    try {
      const resp = await adminFetch('/api/admin/stats');
      if (resp.status === 403) { setStatsError('access_denied'); return; }
      if (!resp.ok) {
        let detail = '';
        try { const b = await resp.json(); detail = b.error || ''; } catch {}
        setStatsError(`fetch_failed: ${resp.status}${detail ? ' — ' + detail : ''}`);
        return;
      }
      setStats(await resp.json());
      setLastRefresh(new Date());
    } catch (err) {
      console.error('[AdminDashboard] stats error:', err);
      setStatsError('fetch_failed');
    } finally { setStatsLoad(false); }
  }, []);

  const fetchHealth = useCallback(async () => {
    setHealthLoad(true);
    try {
      const resp = await adminFetch('/api/admin/health');
      if (resp.ok) setHealth(await resp.json());
      else setHealth(null);
    } catch (err) {
      console.error('[AdminDashboard] health error:', err);
      setHealth(null);
    } finally { setHealthLoad(false); }
  }, []);

  const fetchUsers = useCallback(async (page = 1, q = '', plan = '') => {
    setUsersLoad(true);
    try {
      const params = new URLSearchParams({ page: String(page), ...(q ? { q } : {}), ...(plan ? { plan } : {}) });
      const resp = await adminFetch(`/api/admin/users?${params}`);
      if (!resp.ok) {
        const b = await resp.json().catch(() => ({}));
        toast({ variant: 'destructive', title: t('admin.users_error'), description: b.error || `HTTP ${resp.status}` });
        return;
      }
      const data = await resp.json();
      setUsers(data.users || []);
      setUsersTotal(data.total || 0);
      setUsersPage(page);
    } catch (err) {
      console.error('[AdminDashboard] users error:', err);
      toast({ variant: 'destructive', title: t('admin.users_error'), description: err.message });
    } finally { setUsersLoad(false); }
  }, [t, toast]);

  const fetchBeta = useCallback(async (q = betaSearch, status = betaStatus) => {
    setBetaLoad(true);
    try {
      const params = new URLSearchParams({ ...(q ? { q } : {}), ...(status ? { status } : {}) });
      const resp = await adminFetch(`/api/admin/beta?${params}`);
      if (!resp.ok) {
        const b = await resp.json().catch(() => ({}));
        toast({ variant: 'destructive', title: t('admin.beta_error'), description: b.error || `HTTP ${resp.status}` });
        return;
      }
      const data = await resp.json();
      setBetaReqs(data.requests || []);
      setPendingCount(data.pendingCount || 0);
    } catch (err) {
      console.error('[AdminDashboard] beta error:', err);
      toast({ variant: 'destructive', title: t('admin.beta_error'), description: err.message });
    } finally { setBetaLoad(false); }
  }, [betaSearch, betaStatus, t, toast]);

  const fetchAllowlist = useCallback(async () => {
    try {
      const resp = await adminFetch('/api/admin/beta-allowlist');
      if (!resp.ok) return;
      const data = await resp.json();
      setAllowlist(data.entries || []);
    } catch (err) {
      console.error('[AdminDashboard] allowlist error:', err);
    }
  }, []);

  const decideBeta = useCallback(async (userId, status) => {
    setDecidingId(userId);
    try {
      const resp = await adminFetch(`/api/admin/beta/${userId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      const body = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        toast({ variant: 'destructive', title: t('admin.beta_error'), description: body.error || `HTTP ${resp.status}` });
        return;
      }
      if (body.emailSent) {
        toast({ title: status === 'approved' ? t('admin.beta_approved_toast') : t('admin.beta_rejected_toast') });
      } else {
        // Status changed but the email did not go out — tell the truth.
        toast({
          variant: 'destructive',
          title: t('admin.beta_email_failed_title'),
          description: t('admin.beta_email_failed_desc', { error: body.emailError || '—' }),
        });
      }
      // Drop the row if it no longer matches the active filter, else update in place.
      setBetaReqs(prev => (betaStatus && betaStatus !== status)
        ? prev.filter(r => r.user_id !== userId)
        : prev.map(r => r.user_id === userId ? { ...r, status } : r));
      setPendingCount(c => Math.max(0, c - 1));
    } catch (err) {
      console.error('[AdminDashboard] decide error:', err);
      toast({ variant: 'destructive', title: t('admin.beta_error'), description: err.message });
    } finally { setDecidingId(null); setRejectDialog(null); }
  }, [betaStatus, t, toast]);

  const addAllowlist = useCallback(async () => {
    const value = allowValue.trim();
    if (!value) return;
    setAllowSaving(true);
    try {
      const resp = await adminFetch('/api/admin/beta-allowlist', {
        method: 'POST',
        body: JSON.stringify({ value, type: allowType }),
      });
      const b = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        toast({ variant: 'destructive', title: t('admin.beta_error'), description: b.error || `HTTP ${resp.status}` });
        return;
      }
      setAllowValue('');
      fetchAllowlist();
      toast({ title: t('admin.beta_allow_added') });
    } catch (err) {
      console.error('[AdminDashboard] allowlist add error:', err);
      toast({ variant: 'destructive', title: t('admin.beta_error'), description: err.message });
    } finally { setAllowSaving(false); }
  }, [allowValue, allowType, fetchAllowlist, t, toast]);

  const removeAllowlist = useCallback(async (id) => {
    try {
      const resp = await adminFetch(`/api/admin/beta-allowlist/${id}`, { method: 'DELETE' });
      if (!resp.ok) return;
      setAllowlist(prev => prev.filter(e => e.id !== id));
    } catch (err) {
      console.error('[AdminDashboard] allowlist remove error:', err);
    }
  }, []);

  // ── Lifecycle ─────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!planLoading && !isAdmin) navigate('/app', { replace: true });
  }, [planLoading, isAdmin, navigate]);

  // Keep the pending badge fresh once the admin is in.
  useEffect(() => {
    if (isAdmin) fetchBeta('', 'pending');
  }, [isAdmin]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!isAdmin) return;
    fetchStats();
    fetchHealth();
    healthTimer.current = setInterval(fetchHealth, 60_000);
    return () => clearInterval(healthTimer.current);
  }, [isAdmin, fetchStats, fetchHealth]);

  useEffect(() => {
    if (activeTab === 'users' && !users.length) fetchUsers(1, userSearch, planFilter);
    if (activeTab === 'beta') { fetchBeta(betaSearch, betaStatus); fetchAllowlist(); }
  }, [activeTab]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleBetaSearch = (e) => {
    const q = e.target.value;
    setBetaSearch(q);
    clearTimeout(betaSearchTimer.current);
    betaSearchTimer.current = setTimeout(() => fetchBeta(q, betaStatus), 350);
  };

  const handleBetaStatus = (s) => {
    setBetaStatus(s);
    fetchBeta(betaSearch, s);
  };

  // ── Debounced search ──────────────────────────────────────────────────────
  const handleSearchChange = (e) => {
    const q = e.target.value;
    setUserSearch(q);
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => fetchUsers(1, q, planFilter), 350);
  };

  const handlePlanFilter = (plan) => {
    setPlanFilter(plan);
    fetchUsers(1, userSearch, plan);
  };

  const toggleSort = (field) => {
    if (sortField === field) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortField(field); setSortDir('asc'); }
  };

  // ── Plan update ───────────────────────────────────────────────────────────
  const handlePlanConfirm = async (newPlan) => {
    if (!planDialog) return;
    setPlanSaving(true);
    try {
      const resp = await adminFetch(`/api/admin/users/${planDialog.id}/plan`, {
        method: 'PATCH',
        body: JSON.stringify({ plan: newPlan }),
      });
      if (!resp.ok) {
        const b = await resp.json().catch(() => ({}));
        toast({ title: 'Error', description: b.error || 'No se pudo actualizar el plan', variant: 'destructive' });
        return;
      }
      setUsers(prev => prev.map(u => u.id === planDialog.id ? { ...u, plan: newPlan } : u));
      toast({ title: t('admin.plan_updated'), description: `${planDialog.email} → ${newPlan}` });
      setPlanDialog(null);
    } catch (err) {
      console.error('[AdminDashboard] plan update error:', err);
      toast({ title: 'Error', description: 'Error de red', variant: 'destructive' });
    } finally { setPlanSaving(false); }
  };

  // ── CSV export ────────────────────────────────────────────────────────────
  const exportCSV = () => {
    if (!users.length) return;
    const header = ['Email', 'Plan', 'Registrado', 'Último acceso', 'Llamadas IA'];
    const rows   = users.map(u => [
      u.email || u.id,
      u.plan,
      u.createdAt  ? new Date(u.createdAt).toISOString().split('T')[0]  : '',
      u.lastSignIn ? new Date(u.lastSignIn).toISOString().split('T')[0] : '',
      u.totalCalls || 0,
    ]);
    const csv  = [header, ...rows].map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href = url;
    a.download = `trazza-users-${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast({ title: t('admin.export_csv'), description: `${users.length} usuarios exportados` });
  };

  // ── Copy to clipboard ─────────────────────────────────────────────────────
  const copyEmail = async (email) => {
    try {
      await navigator.clipboard.writeText(email);
      toast({ title: t('admin.copy_success'), description: email });
    } catch (e) {
      // Portapapeles bloqueado (permisos, contexto no seguro): el botón no puede
      // quedarse mudo, o parece que copió.
      toast({ variant: 'destructive', title: t('admin.copy_error'), description: e?.message });
    }
  };

  // ── Loading / error states ────────────────────────────────────────────────
  // ADMIN-USERS-TIMEOUT: el render ya no espera a /api/admin/stats. La cabecera,
  // las pestañas y cada panel se pintan solos; stats pinta skeletons mientras
  // carga y su propio error con «Reintentar» cuando falla.
  if (planLoading) {
    return (
      <div className="flex items-center justify-center h-64 gap-3">
        <Loader2 className="w-5 h-5 text-violet-500 animate-spin" />
        <span className="text-sm text-slate-400">{t('admin.loading')}</span>
      </div>
    );
  }

  // ── Destructure stats ─────────────────────────────────────────────────────
  const { callsToday = {}, callsMonth = {}, callsTotal = {}, plans = {}, adoption = {} } = stats || {};
  const totalCallsToday = Object.values(callsToday).reduce((a, b) => a + b, 0);
  const totalCallsMonth = Object.values(callsMonth).reduce((a, b) => a + b, 0);
  const features = [
    { key: 'analysis', label: t('admin.feature_analysis') },
    { key: 'chat',     label: t('admin.feature_chat')     },
    { key: 'import',   label: t('admin.feature_import')   },
  ];

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <>
      <Helmet><title>{t('admin.title')} – Trazza</title></Helmet>

      <div className="max-w-5xl mx-auto space-y-5">

        {/* Header */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-rose-100 dark:bg-rose-500/15">
              <ShieldCheck className="w-5 h-5 text-rose-600 dark:text-rose-400" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">{t('admin.title')}</h1>
              {lastRefresh && (
                <p className="text-[11px] text-slate-400">{t('admin.last_refresh')} {lastRefresh.toLocaleTimeString()}</p>
              )}
            </div>
          </div>
          <button
            onClick={() => { fetchStats(); fetchHealth(); }}
            disabled={statsLoad}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold bg-slate-100 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${statsLoad ? 'animate-spin' : ''}`} />
            {t('admin.refresh')}
          </button>
        </div>

        {/* Tab navigation */}
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/60 rounded-2xl w-fit">
          <TabButton active={activeTab === 'overview'} onClick={() => setActiveTab('overview')}
            icon={LayoutDashboard} label={t('admin.tab_overview')} />
          <TabButton active={activeTab === 'users'} onClick={() => setActiveTab('users')}
            icon={UserCog} label={t('admin.tab_users')} count={usersTotal || stats?.totalUsers} />
          <TabButton active={activeTab === 'beta'} onClick={() => setActiveTab('beta')}
            icon={Mail} label={t('admin.tab_beta')} count={pendingCount} />
          <TabButton active={activeTab === 'system'} onClick={() => setActiveTab('system')}
            icon={Server} label={t('admin.tab_system')} />
          <TabButton active={activeTab === 'logs'} onClick={() => setActiveTab('logs')}
            icon={Terminal} label={t('admin.tab_logs')} />
          <TabButton active={activeTab === 'blog'} onClick={() => setActiveTab('blog')}
            icon={Newspaper} label={t('admin.tab_blog')} />
        </div>

        {/* ─────────────── OVERVIEW TAB ─────────────────────────────────── */}
        {activeTab === 'overview' && (
          <>
            {/* Estado propio de stats: skeleton mientras carga, error en línea
                con «Reintentar» (nunca pantalla en blanco ni spinner global). */}
            {!stats && !statsError && statsLoad && (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="h-28 rounded-2xl border border-slate-200/80 dark:border-slate-700/40 bg-white dark:bg-slate-800/80 animate-pulse" />
                ))}
              </div>
            )}
            {statsError && !stats && (() => {
              const denied = statsError === 'access_denied';
              return (
                <div className="flex flex-col items-center justify-center py-12 gap-3 text-rose-500 bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/40 rounded-2xl">
                  <ShieldCheck className="w-5 h-5" />
                  <span className="text-sm font-semibold">{denied ? t('admin.access_denied') : t('admin.loading')}</span>
                  {!denied && <p className="text-[11px] font-mono text-slate-400 max-w-md text-center">{statsError}</p>}
                  {!denied && <button onClick={fetchStats} className="text-xs text-violet-500 underline">{t('admin.refresh')}</button>}
                </div>
              );
            })()}

            {/* Embudo de activación + visitas (server/routes/adminFunnel.js):
                nunca espera a stats; carga y pinta por su cuenta. */}
            <FunnelPanel fetcher={adminFetch} />

            {stats && (
              <>
            {/* Primary stat cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard icon={Users}     accent="violet"
                label={t('admin.total_users')}
                value={fmtNum(stats?.totalUsers)}
                sub={t('admin.active_users_sub', { n: fmtNum(stats?.activeUsers7d) })} />
              <StatCard icon={Zap}       accent="blue"
                label={t('admin.ai_calls_today')}
                value={fmtNum(totalCallsToday)}
                sub={t('admin.ai_calls_month_sub', { n: fmtNum(totalCallsMonth) })} />
              <StatCard icon={Percent}   accent="emerald"
                label={t('admin.conversion_rate')}
                value={fmtPct(derived.conversionRate)}
                sub={t('admin.conversion_sub', { n: fmtNum(plans.premium) })} />
              <StatCard icon={Database}  accent="amber"
                label={t('admin.total_transactions')}
                value={fmtNum(stats?.totalTransactions)}
                sub={t('admin.brokers_sub', { n: fmtNum(stats?.totalBrokers) })} />
            </div>

            {/* Derived insight pills */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <InsightCard color="violet"
                label={t('admin.active_rate')}
                value={fmtPct(derived.activeRate)}
                sub={`${fmtNum(stats?.activeUsers7d)} de ${fmtNum(stats?.totalUsers)} usuarios`} />
              <InsightCard color="blue"
                label={t('admin.avg_ai_calls')}
                value={derived.avgAI != null ? derived.avgAI.toFixed(1) : '—'}
                sub={`${fmtTokens(stats?.estimatedTokens)} tokens estimados`} />
              <InsightCard color="emerald"
                label={t('admin.insights')}
                value={`${fmtNum(plans.free || 0)} / ${fmtNum(plans.premium || 0)} / ${fmtNum(plans.admin || 0)}`}
                sub="Free / Pro / Admin" />
            </div>

            {/* Growth chart */}
            <GrowthChart
              data={stats?.newUsersByDay || []}
              last7d={stats?.newUsersLast7d  || 0}
              last30d={stats?.newUsersLast30d || 0}
            />

            {/* CSV import health — success rate + failing brokers + missing keywords */}
            <ImportHealthPanel health={stats?.importHealth} />

            {/* Plan distribution + AI by feature (2 cols) */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/40 rounded-2xl p-5 shadow-xs">
                <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-4">{t('admin.plan_distribution')}</p>
                <div className="flex gap-3 flex-wrap mb-5">
                  <PlanPill label={t('admin.plan_free')}    count={plans.free    || 0} cls="border-slate-200  dark:border-slate-700    text-slate-600  dark:text-slate-300" />
                  <PlanPill label={t('admin.plan_premium')} count={plans.premium || 0} cls="border-violet-200 dark:border-violet-500/30 text-violet-600 dark:text-violet-400" />
                  <PlanPill label={t('admin.plan_admin')}   count={plans.admin   || 0} cls="border-rose-200   dark:border-rose-500/30   text-rose-600   dark:text-rose-400" />
                </div>
                {stats?.totalUsers > 0 && (
                  <div className="space-y-2.5 pt-4 border-t border-slate-100 dark:border-slate-700/40">
                    {[
                      { label: 'Free',    count: plans.free    || 0, color: 'bg-slate-400' },
                      { label: 'Premium', count: plans.premium || 0, color: 'bg-violet-500' },
                      { label: 'Admin',   count: plans.admin   || 0, color: 'bg-rose-500'   },
                    ].map(({ label, count, color }) => {
                      const pct = Math.round((count / stats.totalUsers) * 100);
                      return (
                        <div key={label} className="space-y-1">
                          <div className="flex justify-between text-[10px]">
                            <span className="font-semibold text-slate-500">{label}</span>
                            <span className="tabular-nums text-slate-400">{pct}%</span>
                          </div>
                          <div className="h-1.5 bg-slate-100 dark:bg-slate-700/50 rounded-full overflow-hidden">
                            <div className={`h-full ${color} rounded-full transition-all duration-700`} style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/40 rounded-2xl p-5 shadow-xs">
                <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-4">{t('admin.ai_by_feature')}</p>
                <div className="flex items-center gap-4 pb-1 border-b border-slate-100 dark:border-slate-700/40">
                  <div className="w-2 h-2 shrink-0" />
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider w-28 shrink-0">{t('admin.col_feature')}</span>
                  <div className="flex-1 grid grid-cols-3 gap-4 text-right">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{t('admin.col_today')}</span>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{t('admin.col_month')}</span>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{t('admin.col_total')}</span>
                  </div>
                </div>
                {features.map(({ key, label }) => (
                  <FeatureRow key={key} label={label} accent={key}
                    today={callsToday[key] || 0}
                    month={callsMonth[key] || 0}
                    total={callsTotal[key] || 0}
                  />
                ))}
              </div>
            </div>

            {/* Top consumers */}
            {stats?.topUsers?.length > 0 && (
              <div className="bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/40 rounded-2xl p-5 shadow-xs">
                <div className="flex items-center gap-2 mb-4">
                  <Award className="w-4 h-4 text-amber-500" />
                  <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">{t('admin.top_users')}</p>
                </div>
                {stats.topUsers.map((u, i) => (
                  <div key={i} className="flex items-center gap-4 py-2.5 border-b border-slate-100 dark:border-slate-700/40 last:border-0">
                    <span className="text-sm font-black text-slate-300 dark:text-slate-600 tabular-nums w-5 shrink-0 text-center">{i + 1}</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs text-slate-700 dark:text-slate-200 truncate font-medium">{u.email || u.userId}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => copyEmail(u.email || u.userId)}
                        className="p-1 rounded-lg text-slate-300 hover:text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700 transition-all"
                        title={t('admin.copy_success')}
                      >
                        <Copy className="w-3 h-3" />
                      </button>
                      <span className="text-sm font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                        {fmtNum(u.calls)} <span className="text-slate-400 font-normal text-xs">{t('admin.calls')}</span>
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
            </>
            )}
          </>
        )}

        {/* ─────────────── USERS TAB ────────────────────────────────────── */}
        {activeTab === 'users' && (
          <div className="bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/40 rounded-2xl shadow-xs overflow-hidden">
            {/* Controls */}
            <div className="p-5 border-b border-slate-100 dark:border-slate-700/40 space-y-3">
              <div className="flex flex-wrap items-center gap-3">
                {/* Search */}
                <div className="relative flex-1 min-w-48">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={handleSearchChange}
                    placeholder={t('admin.user_search_placeholder')}
                    className="w-full pl-8 pr-4 py-2 text-sm bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-xl text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-violet-400/50"
                  />
                </div>

                {/* Plan filter */}
                <div className="flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-700/50 rounded-xl">
                  {[{ v: '', l: t('admin.all_plans') }, { v: 'free', l: 'Free' }, { v: 'premium', l: 'Pro' }, { v: 'admin', l: 'Admin' }].map(({ v, l }) => (
                    <button key={v} onClick={() => handlePlanFilter(v)}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all ${
                        planFilter === v
                          ? 'bg-white dark:bg-slate-600 text-violet-600 dark:text-violet-400 shadow-xs'
                          : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                      }`}>
                      {l}
                    </button>
                  ))}
                </div>

                {/* Export */}
                <button
                  onClick={exportCSV}
                  disabled={!users.length}
                  className="flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-700/50 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  {t('admin.export_csv')}
                </button>
              </div>

              {/* Summary row */}
              <div className="flex items-center gap-4 text-[11px] text-slate-400">
                <span>{fmtNum(usersTotal)} usuarios totales</span>
                {planFilter && <span className="text-violet-500 font-semibold">Filtrando: {planFilter}</span>}
                {usersLoad && <Loader2 className="w-3 h-3 animate-spin text-violet-400" />}
              </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
              {usersLoad && !users.length ? (
                <div className="flex items-center justify-center py-12 gap-3">
                  <Loader2 className="w-4 h-4 text-violet-400 animate-spin" />
                  <span className="text-xs text-slate-400">Cargando usuarios...</span>
                </div>
              ) : !users.length ? (
                <p className="text-sm text-slate-400 py-10 text-center">{t('admin.user_no_results')}</p>
              ) : (
                <table className="w-full">
                  <thead className="bg-slate-50 dark:bg-slate-900/30">
                    <tr className="border-b border-slate-100 dark:border-slate-700/40">
                      <th className="px-5 py-3"><SortTh label="Email"  field="email"     sortField={sortField} sortDir={sortDir} onSort={toggleSort} className="px-0" /></th>
                      <th className="px-3 py-3"><SortTh label="Plan"   field="plan"      sortField={sortField} sortDir={sortDir} onSort={toggleSort} className="px-0" /></th>
                      <th className="px-3 py-3 hidden md:table-cell"><SortTh label={t('admin.col_registered')} field="createdAt" sortField={sortField} sortDir={sortDir} onSort={toggleSort} className="px-0" /></th>
                      <th className="px-3 py-3 hidden lg:table-cell"><SortTh label={t('admin.col_last_login')} field="lastSignIn" sortField={sortField} sortDir={sortDir} onSort={toggleSort} className="px-0" /></th>
                      <th className="px-3 py-3"><SortTh label={t('admin.col_ai_calls')} field="totalCalls" sortField={sortField} sortDir={sortDir} onSort={toggleSort} className="px-0 text-right" /></th>
                      <th className="px-5 py-3" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50 dark:divide-slate-700/30">
                    {sortedUsers.map(u => (
                      <tr key={u.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-700/20 transition-colors group">
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 truncate max-w-[220px]">{u.email || u.id}</p>
                            <button
                              onClick={() => copyEmail(u.email || u.id)}
                              className="opacity-0 group-hover:opacity-100 p-1 rounded text-slate-300 hover:text-slate-500 transition-all"
                              title={t('admin.copy_success')}
                            >
                              <Copy className="w-3 h-3" />
                            </button>
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          <PlanBadge plan={u.plan} onClick={() => setPlanDialog(u)} />
                        </td>
                        <td className="px-3 py-3 hidden md:table-cell">
                          <span className="text-xs text-slate-400">{fmtDate(u.createdAt) || '—'}</span>
                        </td>
                        <td className="px-3 py-3 hidden lg:table-cell">
                          <span className="text-xs text-slate-400">
                            {u.lastSignIn ? fmtDate(u.lastSignIn) : <span className="italic">{t('admin.user_never')}</span>}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-right">
                          <span className="text-sm tabular-nums text-slate-600 dark:text-slate-300 font-medium">{fmtNum(u.totalCalls)}</span>
                        </td>
                        <td className="px-5 py-3" />
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {/* Pagination */}
            {Math.ceil(usersTotal / 20) > 1 && (
              <div className="flex items-center justify-between px-5 py-4 border-t border-slate-100 dark:border-slate-700/40">
                <button onClick={() => fetchUsers(usersPage - 1, userSearch, planFilter)}
                  disabled={usersPage <= 1}
                  className="text-xs font-semibold text-slate-500 dark:text-slate-400 disabled:opacity-30 hover:text-slate-700 dark:hover:text-slate-200 transition-colors">
                  ← {t('admin.user_prev')}
                </button>
                <span className="text-[11px] text-slate-400">{usersPage} / {Math.ceil(usersTotal / 20)}</span>
                <button onClick={() => fetchUsers(usersPage + 1, userSearch, planFilter)}
                  disabled={usersPage >= Math.ceil(usersTotal / 20)}
                  className="text-xs font-semibold text-slate-500 dark:text-slate-400 disabled:opacity-30 hover:text-slate-700 dark:hover:text-slate-200 transition-colors">
                  {t('admin.user_next')} →
                </button>
              </div>
            )}
          </div>
        )}

        {/* ─────────────── BETA TAB ─────────────────────────────────────── */}
        {activeTab === 'beta' && (
          <div className="space-y-5">
            {/* Requests */}
            <div className="bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/40 rounded-2xl shadow-xs overflow-hidden">
              <div className="p-5 border-b border-slate-100 dark:border-slate-700/40 space-y-3">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="relative flex-1 min-w-48">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
                    <input
                      type="text"
                      value={betaSearch}
                      onChange={handleBetaSearch}
                      placeholder={t('admin.beta_search_placeholder')}
                      className="w-full pl-8 pr-4 py-2 text-sm bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-xl text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-violet-400/50"
                    />
                  </div>
                  <div className="flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-700/50 rounded-xl">
                    {[
                      { v: 'pending',  l: t('admin.beta_status_pending')  },
                      { v: 'approved', l: t('admin.beta_status_approved') },
                      { v: 'rejected', l: t('admin.beta_status_rejected') },
                      { v: '',         l: t('admin.beta_status_all')      },
                    ].map(({ v, l }) => (
                      <button key={v || 'all'} onClick={() => handleBetaStatus(v)}
                        className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all ${
                          betaStatus === v
                            ? 'bg-white dark:bg-slate-600 text-violet-600 dark:text-violet-400 shadow-xs'
                            : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                        }`}>
                        {l}
                      </button>
                    ))}
                  </div>
                  <button onClick={() => fetchBeta(betaSearch, betaStatus)} disabled={betaLoad}
                    className="flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-700/50 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 transition-colors">
                    <RefreshCw className={`w-3.5 h-3.5 ${betaLoad ? 'animate-spin' : ''}`} />
                    {t('admin.refresh')}
                  </button>
                </div>
                <div className="flex items-center gap-4 text-[11px] text-slate-400">
                  <span>{t('admin.beta_pending_count', { count: pendingCount })}</span>
                  {betaLoad && <Loader2 className="w-3 h-3 animate-spin text-violet-400" />}
                </div>
              </div>

              <div className="overflow-x-auto">
                {betaLoad && !betaReqs.length ? (
                  <div className="flex items-center justify-center py-12 gap-3">
                    <Loader2 className="w-4 h-4 text-violet-400 animate-spin" />
                    <span className="text-xs text-slate-400">{t('admin.loading')}</span>
                  </div>
                ) : !betaReqs.length ? (
                  <p className="text-sm text-slate-400 py-10 text-center">{t('admin.beta_no_results')}</p>
                ) : (
                  <table className="w-full">
                    <thead className="bg-slate-50 dark:bg-slate-900/30">
                      <tr className="border-b border-slate-100 dark:border-slate-700/40">
                        <th className="px-5 py-3 text-left text-[10px] font-bold text-slate-400 uppercase tracking-wider">Email</th>
                        <th className="px-3 py-3 text-left text-[10px] font-bold text-slate-400 uppercase tracking-wider hidden md:table-cell">{t('admin.beta_col_requested')}</th>
                        <th className="px-3 py-3 text-left text-[10px] font-bold text-slate-400 uppercase tracking-wider">{t('admin.beta_col_status')}</th>
                        <th className="px-5 py-3 text-right text-[10px] font-bold text-slate-400 uppercase tracking-wider">{t('admin.beta_col_actions')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50 dark:divide-slate-700/30">
                      {betaReqs.map(r => (
                        <tr key={r.user_id} className="hover:bg-slate-50/60 dark:hover:bg-slate-700/20 transition-colors">
                          <td className="px-5 py-3">
                            <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 truncate max-w-[260px]">{r.email}</p>
                          </td>
                          <td className="px-3 py-3 hidden md:table-cell">
                            <span className="text-xs text-slate-400">{fmtDate(r.requested_at) || '—'}</span>
                          </td>
                          <td className="px-3 py-3"><BetaStatusChip status={r.status} t={t} /></td>
                          <td className="px-5 py-3">
                            <div className="flex items-center justify-end gap-2">
                              {r.status !== 'approved' && (
                                <button onClick={() => decideBeta(r.user_id, 'approved')} disabled={decidingId === r.user_id}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-emerald-500 text-white hover:bg-emerald-600 disabled:opacity-40 transition-colors">
                                  {decidingId === r.user_id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                                  {t('admin.beta_approve')}
                                </button>
                              )}
                              {r.status !== 'rejected' && (
                                <button onClick={() => setRejectDialog(r)} disabled={decidingId === r.user_id}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-rose-100 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 hover:bg-rose-200 dark:hover:bg-rose-500/25 disabled:opacity-40 transition-colors">
                                  <X className="w-3 h-3" />
                                  {t('admin.beta_reject')}
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>

            {/* Allowlist */}
            <div className="bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/40 rounded-2xl shadow-xs overflow-hidden">
              <div className="p-5 border-b border-slate-100 dark:border-slate-700/40">
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">{t('admin.beta_allow_title')}</h3>
                <p className="text-[11px] text-slate-400 mt-0.5">{t('admin.beta_allow_hint')}</p>
              </div>
              <div className="p-5 space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-700/50 rounded-xl">
                    {[{ v: 'email', l: t('admin.beta_allow_email'), Icon: Mail }, { v: 'domain', l: t('admin.beta_allow_domain'), Icon: AtSign }].map(({ v, l, Icon }) => (
                      <button key={v} onClick={() => setAllowType(v)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all ${
                          allowType === v
                            ? 'bg-white dark:bg-slate-600 text-violet-600 dark:text-violet-400 shadow-xs'
                            : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                        }`}>
                        <Icon className="w-3 h-3" /> {l}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    value={allowValue}
                    onChange={e => setAllowValue(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') addAllowlist(); }}
                    placeholder={allowType === 'email' ? 'nombre@correo.com' : 'miempresa.com'}
                    className="flex-1 min-w-48 px-3 py-2 text-sm bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-xl text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-violet-400/50"
                  />
                  <button onClick={addAllowlist} disabled={allowSaving || !allowValue.trim()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold bg-violet-600 text-white hover:bg-violet-700 disabled:opacity-40 transition-colors">
                    {allowSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                    {t('admin.beta_allow_add')}
                  </button>
                </div>

                {allowlist.length === 0 ? (
                  <p className="text-xs text-slate-400">{t('admin.beta_allow_empty')}</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {allowlist.map(e => (
                      <span key={e.id} className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-full text-xs font-medium bg-slate-100 dark:bg-slate-700/60 text-slate-600 dark:text-slate-300">
                        {e.type === 'domain' ? <AtSign className="w-3 h-3 text-slate-400" /> : <Mail className="w-3 h-3 text-slate-400" />}
                        {e.type === 'domain' ? `@${e.value}` : e.value}
                        <button onClick={() => removeAllowlist(e.id)}
                          className="p-0.5 rounded-full text-slate-400 hover:text-rose-500 hover:bg-rose-100 dark:hover:bg-rose-500/15 transition-colors"
                          title={t('common.delete')}>
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ─────────────── SYSTEM TAB ───────────────────────────────────── */}
        {activeTab === 'system' && (
          <>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <HealthPanel health={health} loading={healthLoad} onRefresh={fetchHealth} />
              <AdoptionPanel
                adoption={{ ...adoption, usersWithPremium: plans.premium || 0 }}
                totalUsers={stats?.totalUsers || 0}
              />
            </div>
            <EnvironmentPanel />

            {/* System health summary */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {[
                { label: 'Tokens estimados', value: fmtTokens(stats?.estimatedTokens), sub: 'acumulado histórico', color: 'violet' },
                { label: 'Brokers importados', value: fmtNum(stats?.totalBrokers), sub: 'total plataforma', color: 'blue' },
                { label: 'Transacciones', value: fmtNum(stats?.totalTransactions), sub: 'total histórico', color: 'emerald' },
                { label: 'APIs activas', value: health ? String((health.providers || []).filter(p => p.status === 'ok').length) : '—', sub: `de ${(health?.providers || []).length} configuradas`, color: 'amber' },
              ].map(({ label, value, sub, color }) => (
                <InsightCard key={label} label={label} value={value} sub={sub} color={color} />
              ))}
            </div>
          </>
        )}

        {/* ─────────────── LOGS TAB ─────────────────────────────────────── */}
        {activeTab === 'blog' && <BlogTab />}

        {activeTab === 'logs' && (
          <LogConsole enabled={activeTab === 'logs'} />
        )}

      </div>

      {/* Plan change dialog */}
      {planDialog && (
        <PlanDialog
          user={planDialog}
          saving={planSaving}
          onConfirm={handlePlanConfirm}
          onCancel={() => setPlanDialog(null)}
        />
      )}

      {/* Reject confirmation */}
      {rejectDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-xs" onClick={() => setRejectDialog(null)} />
          <div className="relative bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 w-full max-w-sm p-6 space-y-5">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-rose-100 dark:bg-rose-500/15 shrink-0">
                <XCircle className="w-5 h-5 text-rose-600 dark:text-rose-400" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white">{t('admin.beta_reject_title')}</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{t('admin.beta_reject_body', { email: rejectDialog.email })}</p>
              </div>
            </div>
            <div className="flex gap-3 pt-1">
              <button onClick={() => setRejectDialog(null)}
                className="flex-1 py-2.5 rounded-xl text-sm font-semibold bg-slate-100 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors">
                {t('admin.plan_dialog_cancel')}
              </button>
              <button onClick={() => decideBeta(rejectDialog.user_id, 'rejected')} disabled={decidingId === rejectDialog.user_id}
                className="flex-1 py-2.5 rounded-xl text-sm font-semibold bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-40 transition-colors flex items-center justify-center gap-2">
                {decidingId === rejectDialog.user_id && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {t('admin.beta_reject')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
