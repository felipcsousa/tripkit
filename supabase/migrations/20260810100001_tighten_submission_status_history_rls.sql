-- ============================================================================
-- Cycle 2 — T14: tighten submission_status_history RLS
-- ----------------------------------------------------------------------------
-- Source spec (locked): docs/superpowers/specs/2026-08-10-payment-plan-create-hardening-design.md
-- Source plan: feature-work/payment-plan-past-paid/plan.md (T14)
--
-- Closes three gaps the audit flagged on the legacy open INSERT policy
-- ("Agency members can insert status history" from migration
-- 20260606020616_add_history_insert_policy_and_rpc_hardening.sql):
--
--   1. The open policy allows ANY agency member — including member-role
--      callers — to forge a history row attributing a status change to
--      another agency. The replacement is owner/admin only.
--   2. The `metadata->>'closed_value_cents'` value is consumed by
--      `create_payment_plan_for_submission` and by the won-history read
--      in the dashboard. A forged value (negative, non-numeric, above
--      the 1e11 monetary cap) lands on the table unchecked today, then
--      the next `::bigint` cast raises a raw 22P02/22003 from
--      Postgres. The CHECK validates the value at insert time so the
--      schema is the only source of truth for the bound.
--   3. The CHECK reads the ROOT key `metadata->>'closed_value_cents'`,
--      NOT the nested `'fixed'->>'closed_value_cents'`. The create-plan
--      RPC and the dashboard read exactly the root key; validating the
--      nested key would let a forged root key slip through and re-open
--      the original 22P02 leak.
--
-- The CHECK is the same "key present AND numeric AND in safe-bigint
-- range AND <= MAX_PAYMENT_CENTS" pattern used by
-- `chk_payment_plans_total_cents_max` at migration
-- 20260810090000_payment_plan_db_invariants.sql.
--
-- Idempotent: drop-then-add constraint; drop-then-replace policy.
-- ============================================================================

-- 1. Tighten the INSERT policy. Owner/admin only (defense-in-depth on
-- top of the `changed_by_user_id = auth.uid()` invariant). Mirrors
-- the payment_plans INSERT policy at migration
-- 20260727120000_security_hardening_critical.sql.
drop policy if exists "Agency members can insert status history"
  on public.submission_status_history;
create policy "Agency owners and admins can insert status history"
  on public.submission_status_history for insert to authenticated
  with check (
    changed_by_user_id = auth.uid()
    and submission_id in (
      select s.id
      from public.trip_submissions s
      join public.trip_groups tg on tg.id = s.trip_group_id
      where tg.agency_id in (
        select agency_id
        from public.get_my_agency_ids()
        where role in ('owner', 'admin')
      )
    )
  );

-- 2. CHECK constraint on metadata->>'closed_value_cents'.
--
-- The CHECK fires ONLY when the key is present (`metadata ?` is true).
-- That keeps the legacy `submit_public_interest` initial 'new' rows
-- (which carry `metadata = '{"fixed": {...}}'` and never set
-- closed_value_cents) working — that flow runs as SECURITY DEFINER and
-- bypasses the new INSERT policy anyway, but the CHECK must not
-- retroactively invalidate historical rows. The constraint applies to
-- every NEW row going forward; the migration does not backfill
-- historical data.
--
-- The constraint is named `chk_submission_status_history_closed_value_cents`
-- so a future error message (e.g. "new row for relation
-- 'submission_status_history' violates check constraint
-- 'chk_submission_status_history_closed_value_cents'") is
-- human-readable and stable.
alter table public.submission_status_history
  drop constraint if exists chk_submission_status_history_closed_value_cents;
alter table public.submission_status_history
  add constraint chk_submission_status_history_closed_value_cents
    check (
      -- The KEY must be present in the metadata; absent keys are
      -- fine and skip the validation (the legacy `submit_public_interest`
      -- initial 'new' rows never set `closed_value_cents`).
      (metadata ? 'closed_value_cents') = false
      or (
        -- T14 patch (corrected): bound the value BEFORE the cast so
        -- a 20+ digit string never reaches Postgres `::bigint`'s raw
        -- `22003` overflow. The monetary cap is `MAX_PAYMENT_CENTS =
        -- 100000000000` (12 digits = `R$ 1.000.000.000,00`). Two
        -- valid-input shapes:
        --   (a) 1..11 digits — strictly less than 1e11, no
        --       comparison needed; the regex is the only gate.
        --   (b) exactly 12 digits — only the lexical minimum
        --       `100000000000` is the cap; any other 12-digit
        --       string is value-overflow.
        -- Anything 13+ digits is rejected unconditionally. The
        -- `::bigint` cast that follows is bounded by these gates
        -- and therefore cannot overflow.
        (
          (
            octet_length(metadata->>'closed_value_cents') between 1 and 11
          )
          or (
            octet_length(metadata->>'closed_value_cents') = 12
            and (metadata->>'closed_value_cents') <= '100000000000'
          )
        )
        and (metadata->>'closed_value_cents') ~ '^[0-9]+$'
        and (metadata->>'closed_value_cents')::bigint >= 1
      )
    );
