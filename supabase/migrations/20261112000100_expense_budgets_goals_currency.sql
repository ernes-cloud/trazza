-- P1-4: moneda en presupuestos (user_preferences) y metas (savings_goals).
-- Idempotente. No declara políticas, privilegios ni disparadores.

ALTER TABLE public.savings_goals
  ADD COLUMN IF NOT EXISTS currency text;

UPDATE public.savings_goals g
   SET currency = COALESCE(
     (SELECT upper(p.preferred_currency)
        FROM public.user_preferences p
       WHERE p.user_id = g.user_id
         AND upper(p.preferred_currency) ~ '^[A-Z]{3}$'),
     'EUR'
   )
 WHERE g.currency IS NULL;

ALTER TABLE public.savings_goals
  ALTER COLUMN currency SET DEFAULT 'EUR';

ALTER TABLE public.savings_goals
  ALTER COLUMN currency SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.savings_goals'::regclass
      AND conname = 'savings_goals_currency_iso'
  ) THEN
    ALTER TABLE public.savings_goals
      ADD CONSTRAINT savings_goals_currency_iso
      CHECK (currency ~ '^[A-Z]{3}$');
  END IF;
END $$;

ALTER TABLE public.user_preferences
  ADD COLUMN IF NOT EXISTS expense_budgets_currency text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.user_preferences'::regclass
      AND conname = 'user_preferences_expense_budgets_currency_iso'
  ) THEN
    ALTER TABLE public.user_preferences
      ADD CONSTRAINT user_preferences_expense_budgets_currency_iso
      CHECK (expense_budgets_currency IS NULL OR expense_budgets_currency ~ '^[A-Z]{3}$');
  END IF;
END $$;

UPDATE public.user_preferences up
   SET expense_budgets_currency = COALESCE(
     CASE WHEN upper(up.preferred_currency) ~ '^[A-Z]{3}$'
       THEN upper(up.preferred_currency) END,
     'EUR'
   )
 WHERE up.expense_budgets_currency IS NULL
   AND up.expense_budgets IS NOT NULL
   AND up.expense_budgets <> '{}'::jsonb;
