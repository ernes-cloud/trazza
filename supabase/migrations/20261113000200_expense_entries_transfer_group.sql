-- P1-1c — nullable transfer_group_id on expense_entries (local-only until owner deploys).
-- No FK: pairs are matched in the client; legs are unlinked via undo (SET NULL).

ALTER TABLE public.expense_entries
  ADD COLUMN IF NOT EXISTS transfer_group_id uuid;

CREATE INDEX IF NOT EXISTS expense_entries_user_transfer_group_idx
  ON public.expense_entries (user_id, transfer_group_id)
  WHERE transfer_group_id IS NOT NULL;
