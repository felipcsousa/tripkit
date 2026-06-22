-- ============================================================================
-- Update transition_to_won_with_payment_plan to populate trip_group_id
-- (denormalized from trip_submissions) and fix the multi-hop join that
-- caused PGRST200 in the receivables query.
-- ----------------------------------------------------------------------------
-- Also updates the backfill plan section to write trip_group_id (forward
-- compatible with plans already created before this migration).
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
  v_trip_group_id  uuid;
begin
  -- 1. Caller must be authenticated.
  if v_user_id is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;

  -- 2. Caller-supplied p_user_id must match auth.uid (anti-impersonation).
  if p_user_id is distinct from v_user_id then
    raise exception 'p_user_id does not match authenticated user'
      using errcode = '42501';
  end if;

  -- 3. Lock submission row + read agency + current status + trip_group.
  select ts.status, tg.agency_id, ts.trip_group_id
    into v_current_status, v_agency_id, v_trip_group_id
  from public.trip_submissions ts
  join public.trip_groups tg on tg.id = ts.trip_group_id
  where ts.id = p_submission_id
  for update;

  if not found then
    raise exception 'Submission not found' using errcode = 'P0002';
  end if;

  -- 4. Ownership: caller must be a member of the submission's agency.
  if not exists (
    select 1 from public.agency_members
    where user_id = v_user_id and agency_id = v_agency_id
  ) then
    raise exception 'Not authorized to transition this submission'
      using errcode = '42501';
  end if;

  -- 5. Validate p_plan.total_cents matches metadata.closed_value_cents.
  v_meta_total := (p_metadata->>'closed_value_cents')::bigint;
  v_plan_total := (p_plan->>'totalCents')::bigint;

  if v_meta_total is distinct from v_plan_total then
    raise exception 'plan total_cents does not match metadata.closed_value_cents'
      using errcode = 'P0001';
  end if;

  -- 6. Update submission status.
  update public.trip_submissions
    set status = 'won', updated_at = now()
    where id = p_submission_id;

  -- 7. Audit row.
  insert into public.submission_status_history (
    submission_id, from_status, to_status, changed_by_user_id, metadata
  ) values (
    p_submission_id, v_current_status, 'won', v_user_id, p_metadata
  );

  -- 8. Insert payment_plan (trip_group_id denormalized for PostgREST joins).
  insert into public.payment_plans (
    submission_id, agency_id, trip_group_id, total_cents, currency,
    deposit_cents, installment_count, first_due_date,
    payment_method, notes, created_by
  ) values (
    p_submission_id,
    v_agency_id,
    v_trip_group_id,
    v_plan_total,
    coalesce(p_plan->>'currency', 'BRL'),
    (p_plan->>'depositCents')::bigint,
    (p_plan->>'installmentCount')::int,
    (p_plan->>'firstDueDate')::date,
    (p_plan->>'paymentMethod')::public.payment_method,
    p_plan->>'notes',
    v_user_id
  )
  returning id into v_plan_id;

  -- 9. Batch insert installments from jsonb array.
  insert into public.payment_installments (
    payment_plan_id, position, due_date, amount_cents
  )
  select
    v_plan_id,
    (x->>'position')::int,
    (x->>'dueDate')::date,
    (x->>'amountCents')::bigint
  from jsonb_array_elements(p_installments) as x;

  -- 10. Sum-check: installment amounts must equal plan total.
  if (
    select coalesce(sum(amount_cents), 0)
    from public.payment_installments
    where payment_plan_id = v_plan_id
  ) <> v_plan_total then
    raise exception 'installment amounts do not sum to plan total_cents'
      using errcode = 'P0001';
  end if;

  return v_plan_id;
end;
$$;

-- Backfill trip_group_id for plans created before this column existed.
update public.payment_plans pp
set trip_group_id = ts.trip_group_id
from public.trip_submissions ts
where pp.submission_id = ts.id
  and pp.trip_group_id is null;

-- The FK remains nullable for historical plans pre-dating the column; we
-- do not backfill by deleting those plans. Operators can regenerate from
-- the legacy-no-plan empty state in /receivables. New rows from the RPC
-- always write trip_group_id.

revoke execute on function public.transition_to_won_with_payment_plan(
  uuid, jsonb, uuid, jsonb, jsonb
) from public;
grant execute on function public.transition_to_won_with_payment_plan(
  uuid, jsonb, uuid, jsonb, jsonb
) to authenticated;