-- supabase/migrations/20260617120000_add_status_transition_metadata.sql
-- Adds per-transition context to the lead pipeline audit log.
--
-- Why jsonb: the metadata shape varies per status (Fechado has
-- closed_value_cents + booking_confirmed; Perdido has loss_reason;
-- etc). Validated per status in the application layer via Zod.
-- Pre-existing rows get metadata = null; the history renderer and
-- metric services handle that gracefully.

alter table public.submission_status_history
  add column if not exists metadata jsonb;
