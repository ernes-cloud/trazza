-- Sprint 24h 2026-12-01 — Punto 1 y 2 del informe de Trazza Database (08:10 Madrid).
-- Punto 1: reescribir `auth.uid()` como `(select auth.uid())` en las 16 políticas RLS
--          que lo evaluaban por fila; envuelto en un subselect, Postgres lo calcula
--          una vez y lo planifica como initplan (un solo CALL en su lugar) en vez de
--          hacerlo en cada fila de cada consulta/permiso de la tabla.
-- Punto 2: fusionar las dos políticas SELECT duplicadas de public.ai_usage
--          («users read own ai_usage» y «users read own usage», con USING idéntico);
--          se conserva la primera y se elimina la segunda.
--
-- Solo toca políticas; no cambia datos ni funciones ni permisos.
-- Semántica de acceso idéntica: mismas cmd, same roles y mismas condiciones excepto
-- el envoltorio `(select auth.uid())`.

-- ------------------------------------------------------------------
-- Punto 1: initplan de auth.uid()
-- ------------------------------------------------------------------

-- public.ai_usage (se fusiona con el punto 2: la otra copia se elimina)
ALTER POLICY "users read own ai_usage" ON public.ai_usage
  USING ((select auth.uid()) = user_id);

-- public.beta_access
ALTER POLICY "users read own beta_access" ON public.beta_access
  USING ((select auth.uid()) = user_id);

-- public.brokers (ALL: USING y WITH CHECK)
ALTER POLICY "brokers_own_user" ON public.brokers
  USING (user_id = (select auth.uid()))
  WITH CHECK (user_id = (select auth.uid()));

-- public.imported_data (ALL)
ALTER POLICY "imported_data_own_user" ON public.imported_data
  USING (user_id = (select auth.uid()))
  WITH CHECK (user_id = (select auth.uid()));

-- public.notifications (ALL)
ALTER POLICY "notifications_own_user" ON public.notifications
  USING (user_id = (select auth.uid()))
  WITH CHECK (user_id = (select auth.uid()));

-- public.portfolio_alerts (ALL)
ALTER POLICY "users manage own portfolio_alerts" ON public.portfolio_alerts
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

-- public.portfolio_metrics_cache (ALL)
ALTER POLICY "pmc_own_user" ON public.portfolio_metrics_cache
  USING (user_id = (select auth.uid()))
  WITH CHECK (user_id = (select auth.uid()));

-- public.portfolio_shares (ALL)
ALTER POLICY "share_owner_all" ON public.portfolio_shares
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

-- public.portfolio_snapshots (SELECT)
ALTER POLICY "psnap_own_user_select" ON public.portfolio_snapshots
  USING (user_id = (select auth.uid()));

-- public.portfolios (ALL)
ALTER POLICY "portfolios_own_user" ON public.portfolios
  USING (user_id = (select auth.uid()))
  WITH CHECK (user_id = (select auth.uid()));

-- public.users (SELECT y UPDATE)
ALTER POLICY "Users can view own data" ON public.users
  USING ((select auth.uid()) = id);
ALTER POLICY "Users can update own data" ON public.users
  USING ((select auth.uid()) = id);

-- public.watchlist_alerts (uso del initplan dentro del EXISTS sobre watchlist_items/watchlists)
ALTER POLICY "Users can manage own alerts" ON public.watchlist_alerts
  USING (
    EXISTS (
      SELECT 1
        FROM public.watchlist_items wi
        JOIN public.watchlists w ON w.id = wi.watchlist_id
       WHERE wi.id = watchlist_alerts.watchlist_item_id
         AND w.user_id = (select auth.uid())
    )
  );

-- public.watchlist_items (ALL, EXISTS sobre watchlists)
ALTER POLICY "watchlist_items_own_user" ON public.watchlist_items
  USING (
    EXISTS (
      SELECT 1
        FROM public.watchlists w
       WHERE w.id = watchlist_items.watchlist_id
         AND w.user_id = (select auth.uid())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
        FROM public.watchlists w
       WHERE w.id = watchlist_items.watchlist_id
         AND w.user_id = (select auth.uid())
    )
  );

-- public.watchlists (ALL)
ALTER POLICY "watchlists_own_user" ON public.watchlists
  USING (user_id = (select auth.uid()))
  WITH CHECK (user_id = (select auth.uid()));

-- ------------------------------------------------------------------
-- Punto 2: fusionar políticas SELECT duplicadas de public.ai_usage
-- ------------------------------------------------------------------

-- Cópia idéntica de «users read own ai_usage» (mismo USING). Se elimina y
-- queda una única política SELECT por usuario en la tabla.
DROP POLICY IF EXISTS "users read own usage" ON public.ai_usage;
