-- P1-1b — reglas de categoría por comercio (usuario). Solo local hasta aplicar en prod.
-- El patrón se normaliza en cliente; aquí se valida longitud y unicidad por usuario.

CREATE TABLE IF NOT EXISTS public.merchant_rules (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  entry_type  text NOT NULL,
  match_type  text NOT NULL DEFAULT 'contains',
  pattern     text NOT NULL,
  category    text NOT NULL,
  active      boolean NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT merchant_rules_entry_type_check
    CHECK (entry_type IN ('expense', 'income')),
  CONSTRAINT merchant_rules_match_type_check
    CHECK (match_type IN ('contains', 'exact')),
  CONSTRAINT merchant_rules_pattern_len_check
    CHECK (char_length(pattern) >= 2 AND char_length(pattern) <= 80),
  CONSTRAINT merchant_rules_category_len_check
    CHECK (char_length(category) >= 1 AND char_length(category) <= 60)
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
    WHERE n.nspname = 'public'
      AND t.relname = 'merchant_rules'
      AND c.contype = 'u'
      AND c.conname = 'merchant_rules_user_entry_match_pattern_key'
  ) THEN
    ALTER TABLE public.merchant_rules
      ADD CONSTRAINT merchant_rules_user_entry_match_pattern_key
      UNIQUE (user_id, entry_type, match_type, pattern);
  END IF;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS idx_merchant_rules_user_active
  ON public.merchant_rules (user_id, active);

ALTER TABLE public.merchant_rules ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'merchant_rules'
      AND policyname = 'merchant_rules_select_own'
  ) THEN
    CREATE POLICY merchant_rules_select_own
      ON public.merchant_rules FOR SELECT TO authenticated
      USING ((select auth.uid()) = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'merchant_rules'
      AND policyname = 'merchant_rules_insert_own'
  ) THEN
    CREATE POLICY merchant_rules_insert_own
      ON public.merchant_rules FOR INSERT TO authenticated
      WITH CHECK ((select auth.uid()) = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'merchant_rules'
      AND policyname = 'merchant_rules_update_own'
  ) THEN
    CREATE POLICY merchant_rules_update_own
      ON public.merchant_rules FOR UPDATE TO authenticated
      USING ((select auth.uid()) = user_id)
      WITH CHECK ((select auth.uid()) = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'merchant_rules'
      AND policyname = 'merchant_rules_delete_own'
  ) THEN
    CREATE POLICY merchant_rules_delete_own
      ON public.merchant_rules FOR DELETE TO authenticated
      USING ((select auth.uid()) = user_id);
  END IF;
END $$;

REVOKE ALL ON public.merchant_rules FROM PUBLIC;
REVOKE ALL ON public.merchant_rules FROM anon;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.merchant_rules TO authenticated;

CREATE OR REPLACE FUNCTION public.set_merchant_rules_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := pg_catalog.clock_timestamp();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS set_merchant_rules_updated_at ON public.merchant_rules;
CREATE TRIGGER set_merchant_rules_updated_at
  BEFORE UPDATE ON public.merchant_rules
  FOR EACH ROW
  EXECUTE FUNCTION public.set_merchant_rules_updated_at();
