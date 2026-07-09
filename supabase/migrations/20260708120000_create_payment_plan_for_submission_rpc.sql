-- ============================================================================
-- Create a payment plan for an already-won submission (Slice D, cycle
-- operational-onboarding).
-- ----------------------------------------------------------------------------
-- The legacy path `transition_to_won_with_payment_plan`
-- (supabase/migrations/20260618120000_harden_payment_plan_rpc.sql)
-- unconditionally does two mutations that are wrong when adding a plan
-- to a submission that is ALREADY in `won`:
--
--   1. `update public.trip_submissions set status = 'won'` — a no-op for
--      an already-won lead, but harmless.
--   2. `insert into public.submission_status_history (... from_status,
--      to_status ...) values (..., v_current_status, 'won', ...)` — for
--      an already-won lead, `v_current_status` is `won`, so this writes
--      a SPURIOUS `won -> won` audit row every time an operator creates
--      a plan later. That pollutes the activity timeline with a fake
--      status change and is semantically wrong: creating a plan is not
--      a status transition.
--
-- This migration adds a dedicated RPC that does NOT mutate status and
-- does NOT write a `submission_status_history` row. It only:
--
--   1. Authenticates the caller via auth.uid(). 42501 if absent.
--   2. Resolves the submission's agency via trip_submissions +
--      trip_groups; asserts the caller's `p_agency_id` matches the
--      resolved agency (P0001 if not — mirrors the archive RPC's
--      agency parity check at migration 20260702190910). The agency
--      membership check below runs against the resolved agency, so a
--      mismatch surfaces a clear P0001 instead of a confusing 42501.
--   3. Requires `current_status = 'won'`; P0002 if the submission is
--      not in `won` (the right code because the only safe target is a
--      won lead — anything else is "not a valid create-later plan
--      target").
--   4. Requires NO active plan already exists for the submission
--      (defense-in-depth on top of the partial unique index
--      `uq_payment_plans_one_active_per_submission` from migration
--      20260702160216).
--   5. Validates `p_plan` shape: totalCents > 0, currency ISO-4217,
--      installmentCount >= 1.
--   6. Validates the `p_installments` JSONB array shape:
--        - jsonb_array_length(p_installments) == installmentCount
--        - each element is an object with positive int position,
--          YYYY-MM-DD dueDate, positive bigint amountCents
--        - positions are sequential (1, 2, 3, …).
--      Raises P0001 with a descriptive message identifying the
--      offending index for shape violations.
--   7. Inserts into `payment_plans` and `payment_installments`.
--   8. Asserts the sum of installments equals `total_cents`. If not,
--      raises P0001 (the JS-side `generateInstallments` is already
--      deterministic, so this is a paranoid safety net for any
--      future caller that constructs installments by hand).
--   9. Returns the new plan id.
--
-- BLOCKER 2 — Server-side totalCents derivation:
--   `v_plan_total` is derived from the most recent `to_status = 'won'`
--   row in `submission_status_history.metadata.closed_value_cents`
--   for THIS submission, NOT from the client-supplied
--   `p_plan->>'totalCents'`. The client value is forwarded for the
--   defense-in-depth parity assertion (catches bugs where the
--   drawer/JS wires a stale closed value) but it MUST match the
--   server-derived value; a mismatch raises P0001. Without this,
--   an authenticated caller could forge a different total when
--   creating a plan on an already-won lead.
--
-- SECURITY:
--   - SECURITY DEFINER + set search_path = public so the function can
--     INSERT into both payment_plans and payment_installments on
--     behalf of an agency member (the embedded agency_id pair lets it
--     find the rows; RLS would otherwise block writes for a non-owner
--     caller).
--   - Owns its own membership check (agency_members lookup) instead
--     of trusting RLS, so a misconfigured SECURITY DEFINER invocation
--     from a non-member cannot create a plan on another agency's
--     submission.
--   - Receives `p_agency_id` and asserts it equals the submission's
--     resolved agency. Without this assertion, a caller who somehow
--     passes an agency membership check for agency A could still try
--     to create a plan on a submission belonging to agency B by
--     passing `p_submission_id` for B without an agency_id filter —
--     the agency_members gate is keyed on agency_id, so the check
--     would be skipped silently. The parity check is the missing
--     cross-tenant safety net.
--
-- This migration is NOT executed by this commit. Per AGENTS.md
-- "Database Migrations": every migration must be committed to the
-- repository before being executed against the database. The
-- orchestrator's explicit instruction for this task is to write the
-- migration file without committing it or running `supabase db push`.
-- Apply with `supabase db push` only after this commit lands.
-- ============================================================================

create or replace function public.create_payment_plan_for_submission(
  p_submission_id uuid,
  p_agency_id     uuid,
  p_plan          jsonb,
  p_installments  jsonb
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id        uuid := auth.uid();
  v_current_status text;
  v_agency_id      uuid;
  v_trip_group_id  uuid;
  v_traveler_id    uuid;
  v_plan_id        uuid;
  v_plan_total     bigint;
  v_plan_currency  text;
  v_installment_count int;
  v_installments_sum  bigint;
  -- BLOCKER 3 — installments loop scratch vars.
  v_elem          jsonb;
  v_position_text text;
  v_due_date_text text;
  v_amount_text   text;
begin
  if v_user_id is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;

  select ts.status, tg.agency_id, ts.trip_group_id, ts.traveler_id
    into v_current_status, v_agency_id, v_trip_group_id, v_traveler_id
  from public.trip_submissions ts
  join public.trip_groups tg on tg.id = ts.trip_group_id
  where ts.id = p_submission_id
  for update;

  if not found then
    raise exception 'Submission not found' using errcode = 'P0002';
  end if;

  -- Agency parity: the caller already passes p_agency_id; assert it
  -- matches the submission's resolved agency. Without this check, a
  -- caller who passes another agency's submission_id could slip past
  -- the membership check below (the check is keyed on agency_id, so
  -- a wrong agency_id would either false-pass against a different
  -- membership row or false-fail with a confusing 42501). Mirrors
  -- the archive RPC's parity gate at
  -- migration 20260702190910 lines 66-69.
  if v_agency_id is distinct from p_agency_id then
    raise exception 'Submission does not belong to the supplied agency'
      using errcode = 'P0001';
  end if;

  -- Slice D target: an already-won lead. Any other status means the
  -- caller should be using `transition_to_won_with_payment_plan`
  -- instead, which is the only path that mutates `status`.
  if v_current_status is distinct from 'won' then
    raise exception 'Submission must be in ''won'' status (current: %)',
      v_current_status
      using errcode = 'P0002';
  end if;

  if not exists (
    select 1 from public.agency_members
    where user_id = v_user_id and agency_id = v_agency_id
  ) then
    raise exception 'Not authorized to create a plan for this submission'
      using errcode = '42501';
  end if;

  -- Defense-in-depth: even with the partial unique index
  -- `uq_payment_plans_one_active_per_submission`, surface a clear
  -- error if a caller races a stale bundle view (e.g. an operator
  -- who sees "won without plan" but the bundle just got a plan
  -- between page load and submit). The index protects correctness;
  -- this NOT EXISTS check protects the UX (clear localized message
  -- instead of a raw Postgres "duplicate key value violates unique
  -- constraint" error).
  if exists (
    select 1 from public.payment_plans
    where submission_id = p_submission_id
      and archived_at is null
  ) then
    raise exception 'An active payment plan already exists for this submission'
      using errcode = 'P0001';
  end if;

  -- BLOCKER 2 — Server-side totalCents derivation.
  -- The authoritative closed value for an already-won submission
  -- lives on the most recent `to_status = 'won'` row in
  -- `submission_status_history.metadata.closed_value_cents`. We MUST
  -- NOT trust `p_plan->>'totalCents'` for the actual write because a
  -- forged total would let an authenticated caller create a plan
  -- with the wrong monetary value on someone else's won lead. The
  -- client value is still parsed and asserted against the derived
  -- value (defense in depth) so any future drift between the JS
  -- wiring (findClosedValueFromHistory) and the server-side source
  -- is caught at the boundary with a clear P0001.
  select (h.metadata->>'closed_value_cents')::bigint
    into v_plan_total
  from public.submission_status_history h
  where h.submission_id = p_submission_id
    and h.to_status = 'won'
  order by h.changed_at desc
  limit 1;

  if v_plan_total is null or v_plan_total <= 0 then
    raise exception 'closed_value_cents not found in submission_status_history for the most recent ''won'' transition'
      using errcode = 'P0001';
  end if;

  -- Validate p_plan.totalCents shape and assert it matches the
  -- server-derived value (defense-in-depth parity check; the actual
  -- write uses v_plan_total, not p_plan.totalCents).
  if not (p_plan ? 'totalCents')
      or (p_plan->>'totalCents') is null
      or (p_plan->>'totalCents') !~ '^-?[0-9]+$' then
    raise exception 'plan.totalCents must be a numeric string'
      using errcode = 'P0001';
  end if;
  if (p_plan->>'totalCents')::bigint is distinct from v_plan_total then
    raise exception 'plan total_cents does not match metadata.closed_value_cents'
      using errcode = 'P0001';
  end if;

  v_plan_currency := coalesce(p_plan->>'currency', 'BRL');
  if v_plan_currency !~ '^[A-Z]{3}$' then
    raise exception 'plan.currency must be an ISO 4217 code (3 uppercase letters)'
      using errcode = 'P0001';
  end if;

  if not (p_plan ? 'installmentCount')
      or (p_plan->>'installmentCount') is null
      or (p_plan->>'installmentCount') !~ '^[0-9]+$' then
    raise exception 'plan.installmentCount must be a positive integer'
      using errcode = 'P0001';
  end if;
  v_installment_count := (p_plan->>'installmentCount')::int;
  if v_installment_count < 1 then
    raise exception 'plan.installmentCount must be >= 1'
      using errcode = 'P0001';
  end if;

  -- BLOCKER 3 — p_installments shape validation.
  -- Without these checks, an authenticated caller could submit
  -- arbitrary JSONB and the INSERT would either silently coerce
  -- (Postgres ::int casts null to 0 → unique-constraint violation
  -- or a 0-position row) or surface a confusing raw type error.
  -- The JS-side generateInstallments is already deterministic, so
  -- these guards are defense-in-depth + future-proofing for any
  -- non-JS caller.
  if jsonb_typeof(p_installments) <> 'array' then
    raise exception 'installments must be a jsonb array'
      using errcode = 'P0001';
  end if;

  -- Length must match installmentCount.
  if jsonb_array_length(p_installments) <> v_installment_count then
    raise exception 'installments length (%) does not match installmentCount (%)',
      jsonb_array_length(p_installments), v_installment_count
      using errcode = 'P0001';
  end if;

  -- Per-element shape: position (positive int), dueDate (YYYY-MM-DD),
  -- amountCents (positive bigint). Run in a single PL/pgSQL loop so
  -- a single error message identifies the offending position.
  for i in 0 .. jsonb_array_length(p_installments) - 1 loop
    v_elem := p_installments -> i;

    if jsonb_typeof(v_elem) <> 'object' then
      raise exception 'installments[%] must be a jsonb object', i
        using errcode = 'P0001';
    end if;

    v_position_text := v_elem->>'position';
    v_due_date_text := v_elem->>'dueDate';
    v_amount_text   := v_elem->>'amountCents';

    if v_position_text is null or v_position_text !~ '^[0-9]+$' then
      raise exception 'installments[%].position must be a positive integer', i
        using errcode = 'P0001';
    end if;
    if v_position_text::int <= 0 then
      raise exception 'installments[%].position must be > 0', i
        using errcode = 'P0001';
    end if;

    if v_due_date_text is null or v_due_date_text !~ '^\d{4}-\d{2}-\d{2}$' then
      raise exception 'installments[%].dueDate must match YYYY-MM-DD', i
        using errcode = 'P0001';
    end if;

    if v_amount_text is null or v_amount_text !~ '^[0-9]+$' then
      raise exception 'installments[%].amountCents must be a positive integer', i
        using errcode = 'P0001';
    end if;
    if v_amount_text::bigint <= 0 then
      raise exception 'installments[%].amountCents must be > 0', i
        using errcode = 'P0001';
    end if;
  end loop;

  -- Positions must be sequential (1, 2, 3, …, v_installment_count).
  -- Single-pass check: collect the per-index expected position and
  -- raise if any mismatch. Using WITH ORDINALITY lets us avoid a
  -- separate jsonb_array_elements + window-function CTE.
  if exists (
    select 1
    from jsonb_array_elements(p_installments) with ordinality as x(elem, ord)
    where (x.elem->>'position')::int <> x.ord
  ) then
    raise exception 'installments positions must be sequential (1, 2, 3, …) and start at 1'
      using errcode = 'P0001';
  end if;

  insert into public.payment_plans (
    submission_id, agency_id, trip_group_id, traveler_id,
    total_cents, currency, deposit_cents, installment_count,
    first_due_date, payment_method, notes, created_by
  ) values (
    p_submission_id, v_agency_id, v_trip_group_id, v_traveler_id,
    v_plan_total,
    v_plan_currency,
    (p_plan->>'depositCents')::bigint,
    (p_plan->>'installmentCount')::int,
    (p_plan->>'firstDueDate')::date,
    (p_plan->>'paymentMethod')::public.payment_method,
    p_plan->>'notes',
    v_user_id
  )
  returning id into v_plan_id;

  insert into public.payment_installments (
    payment_plan_id, position, due_date, amount_cents
  )
  select
    v_plan_id,
    (x->>'position')::int,
    (x->>'dueDate')::date,
    (x->>'amountCents')::bigint
  from jsonb_array_elements(p_installments) as x;

  -- Sum-check: Σ amount_cents must equal plan total.
  select count(*), coalesce(sum(amount_cents), 0)
    into v_installment_count, v_installments_sum
  from public.payment_installments
  where payment_plan_id = v_plan_id;

  if v_installments_sum <> v_plan_total then
    raise exception 'installment amounts (%) do not sum to plan total_cents (%)',
      v_installments_sum, v_plan_total
      using errcode = 'P0001';
  end if;

  return v_plan_id;
end;
$$;

revoke execute on function public.create_payment_plan_for_submission(
  uuid, uuid, jsonb, jsonb
) from public;
grant execute on function public.create_payment_plan_for_submission(
  uuid, uuid, jsonb, jsonb
) to authenticated;