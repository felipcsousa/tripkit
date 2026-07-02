-- ============================================================================
-- Scrub `booking_confirmed` from `submission_status_history.metadata`
-- ----------------------------------------------------------------------------
-- Historical rows where the lead was marked as "won" carry
-- `booking_confirmed: true|false` in `status_metadata`. The schema on
-- the won metadata is now `.strict()`, which rejects that key on any
-- re-validation/read path. This migration strips the legacy key from
-- every historical row so the schema tightening is non-breaking for
-- in-flight reads, while leaving the audit value's closed_value_cents
-- untouched.
--
-- Requires manual review before applying because:
--   - product copy already says "Reserva confirmada" was removed;
--     rows that explicitly recorded `booking_confirmed: false` look
--     identical to rows that never set it after this scrub.
--   - the rows survive in archived form (status_history is the audit
--     trail and should be append-only where possible).
--
-- Idempotent: a row already without `booking_confirmed` is a no-op.
-- `metadata - 'booking_confirmed'` removes only that key and leaves the
-- rest of the JSONB object intact.
-- ============================================================================

update public.submission_status_history
  set metadata = metadata - 'booking_confirmed'
  where to_status = 'won'
    and metadata ? 'booking_confirmed';
