-- Canonical RLS for the CORE user tables.
--
-- Until now these policies only existed in the Supabase dashboard (the base
-- schema predates the versioned migrations folder), so they were neither
-- auditable nor reproducible from the repo. Several client queries rely 100%
-- on them (e.g. CarteraPage.handleInlineUpdate updates positions filtering
-- only by asset_id — assets are SHARED across users, so without a correct
-- positions UPDATE policy that would be a cross-user write).
--
-- This migration is idempotent and AUTHORITATIVE: it drops every existing
-- policy on these tables and recreates the canonical set. The service role
-- (server/) bypasses RLS and is unaffected.
--
-- Ownership model (must match adjust_position_quantity in
-- 20260610_atomic_rpcs_assets_rls.sql):
--   brokers / portfolios / user_preferences / notifications / imported_data /
--   daily_snapshots / cash_flows  → direct user_id column
--   positions                     → via owning broker OR owning portfolio
--   transactions                  → via their position

-- ── 0. Drop every existing policy on the affected tables ────────────────────
DO $$
DECLARE pol RECORD;
BEGIN
  FOR pol IN
    SELECT policyname, tablename FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN (
        'brokers', 'portfolios', 'positions', 'transactions',
        'user_preferences', 'notifications', 'imported_data',
        'daily_snapshots', 'cash_flows'
      )
  LOOP
    EXECUTE format('DROP POLICY %I ON public.%I', pol.policyname, pol.tablename);
  END LOOP;
END $$;

-- ── 1. Tables with a direct user_id column ───────────────────────────────────
-- Applied dynamically: some documented tables (daily_snapshots, cash_flows) may
-- not exist in a given environment — they are skipped with a NOTICE instead of
-- aborting the whole migration (42P01).
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'brokers', 'portfolios', 'user_preferences', 'notifications',
    'imported_data', 'daily_snapshots', 'cash_flows'
  ]
  LOOP
    IF to_regclass('public.' || tbl) IS NULL THEN
      RAISE NOTICE 'Table public.% does not exist — skipped', tbl;
      CONTINUE;
    END IF;
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR ALL TO authenticated
         USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid())',
      tbl || '_own_user', tbl
    );
  END LOOP;
END $$;

-- ── 2. positions — owned via broker OR portfolio ─────────────────────────────
ALTER TABLE public.positions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "positions_own_user"
  ON public.positions FOR ALL TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.brokers b
            WHERE b.id = positions.broker_id AND b.user_id = auth.uid())
    OR EXISTS (SELECT 1 FROM public.portfolios pf
               WHERE pf.id = positions.portfolio_id AND pf.user_id = auth.uid())
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.brokers b
            WHERE b.id = positions.broker_id AND b.user_id = auth.uid())
    OR EXISTS (SELECT 1 FROM public.portfolios pf
               WHERE pf.id = positions.portfolio_id AND pf.user_id = auth.uid())
  );

-- ── 3. transactions — owned via their position ───────────────────────────────
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "transactions_own_user"
  ON public.transactions FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.positions p
      WHERE p.id = transactions.position_id
        AND (
          EXISTS (SELECT 1 FROM public.brokers b
                  WHERE b.id = p.broker_id AND b.user_id = auth.uid())
          OR EXISTS (SELECT 1 FROM public.portfolios pf
                     WHERE pf.id = p.portfolio_id AND pf.user_id = auth.uid())
        )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.positions p
      WHERE p.id = transactions.position_id
        AND (
          EXISTS (SELECT 1 FROM public.brokers b
                  WHERE b.id = p.broker_id AND b.user_id = auth.uid())
          OR EXISTS (SELECT 1 FROM public.portfolios pf
                     WHERE pf.id = p.portfolio_id AND pf.user_id = auth.uid())
        )
    )
  );
