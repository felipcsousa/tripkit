-- ============================================================================
-- Cycle 2 — T19: transition_to_won_with_payment_plan rejects already-won
-- ----------------------------------------------------------------------------
-- Closes the `won → won` audit loophole the 2026-08-10 audit flagged.
--
-- The migration is `create or replace` of the function body that
-- `20260618120000_harden_payment_plan_rpc.sql` produced (the latest
-- hardened version). The new migration:
--
--   1. Re-states the entire function body — auth check, agency
--      membership, closed_value_cents validation, totalCents/numeric
--      chain, currency regex, installmentCount numeric, installments
--      jsonb-array type check, the write path, and the sum-check.
--   2. Inserts the unconditional already-won rejection **before** the
--      closed_value_cents validation so a forged closed value cannot
--      bypass the gate.
--
-- The body is intentionally identical to the hardened version in
-- `20260618120000_harden_payment_plan_rpc.sql`. Any future hardening
-- (e.g. per-element installment validation, strict-calendar
-- round-trip) MUST be applied here too — see `L-HARDEN-PARITY` in
-- the work journal.
--
-- Migration is idempotent (`create or replace`).
-- ============================================================================

create or replace function public.transition_to_won_with_payment_plan(
  p_submission_id uuid,
  p_metadata      jsonb,
  p_user_id       uuid,
  p_plan          jsonb,
  p_installments  jsonb
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_current_status text;
  v_agency_id      uuid;
  v_user_id        uuid := auth.uid();
  v_plan_id        uuid;
  v_meta_total     bigint;
  v_plan_total     bigint;
  v_plan_currency  text;
  v_trip_group_id  uuid;
  v_traveler_id    uuid;
  v_installment_count int;
  v_installments_sum  bigint;
begin
  if v_user_id is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;
  if p_user_id is distinct from v_user_id then
    raise exception 'p_user_id does not match authenticated user'
      using errcode = '42501';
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

  if not exists (
    select 1 from public.agency_members
    where user_id = v_user_id and agency_id = v_agency_id
  ) then
    raise exception 'Not authorized to transition this submission'
      using errcode = '42501';
  end if;

  -- Cycle 2 — T19: reject already-won unconditionally. The legacy
  -- function was responsible for the initial `won` transition only;
  -- once a submission is `won`, the only path to acquire a plan is
  -- `create_payment_plan_for_submission`. This closes the
  -- `won → won` audit loophole discovered by the 2026-08-10
  -- audit. The check runs BEFORE the closed_value_cents validation
  -- so a forged closed value cannot bypass the guard.
  if v_current_status = 'won' then
    raise exception 'submission is already won; use create_payment_plan_for_submission'
      using errcode = 'P0001';
  end if;

  -- Required keys: closed_value_cents and totalCents must be present and numeric.
  if not (p_metadata ? 'closed_value_cents')
      or (p_metadata->>'closed_value_cents') is null
      or (p_metadata->>'closed_value_cents') !~ '^-?[0-9]+$' then
    raise exception 'metadata.closed_value_cents must be a numeric string'
      using errcode = 'P0001';
  end if;
  v_meta_total := (p_metadata->>'closed_value_cents')::bigint;
  if v_meta_total <= 0 then
    raise exception 'metadata.closed_value_cents must be > 0'
      using errcode = 'P0001';
  end if;

  if not (p_plan ? 'totalCents')
      or (p_plan->>'totalCents') is null
      or (p_plan->>'totalCents') !~ '^-?[0-9]+$' then
    raise exception 'plan.totalCents must be a numeric string'
      using errcode = 'P0001';
  end if;
  v_plan_total := (p_plan->>'totalCents')::bigint;

  if v_meta_total is distinct from v_plan_total then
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

  if jsonb_typeof(p_installments) <> 'array' then
    raise exception 'installments must be a jsonb array'
      using errcode = 'P0001';
  end if;

  update public.trip_submissions
    set status = 'won', updated_at = now()
    where id = p_submission_id;

  insert into public.submission_status_history (
    submission_id, from_status, to_status, changed_by_user_id, metadata
  ) values (
    p_submission_id, v_current_status, 'won', v_user_id, p_metadata
  );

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

revoke execute on function public.transition_to_won_with_payment_plan(
  uuid, jsonb, uuid, jsonb, jsonb
) from public;
grant execute on function public.transition_to_won_with_payment_plan(
  uuid, jsonb, uuid, jsonb, jsonb
) to authenticated;
