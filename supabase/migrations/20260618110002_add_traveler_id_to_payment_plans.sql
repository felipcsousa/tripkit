-- ============================================================================
-- Add traveler_id to payment_plans (denormalized for PostgREST joins).
-- ----------------------------------------------------------------------------
-- Mirrors the trip_group_id denormalization added in 20260618110000. The
-- receivables query joins payment_plans → travelers directly to render the
-- contact name; a multi-hop through trip_submissions was rejected by PostgREST
-- (PGRST200: no relationship between payment_plans and travelers).
-- ============================================================================

do $$ begin
  alter table public.payment_plans
    add column traveler_id uuid references public.travelers(id) on delete restrict;
exception when duplicate_column then null;
end $$;

create index if not exists idx_payment_plans_traveler on public.payment_plans(traveler_id);

-- Backfill from existing plans via submission.
update public.payment_plans pp
set traveler_id = ts.traveler_id
from public.trip_submissions ts
where pp.submission_id = ts.id
  and pp.traveler_id is null;

grant select, insert, update on public.payment_plans to authenticated;
revoke select, insert, update on public.payment_plans from public;

-- Update the RPC to write traveler_id on plan creation.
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
  v_traveler_id    uuid;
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

  v_meta_total := (p_metadata->>'closed_value_cents')::bigint;
  v_plan_total := (p_plan->>'totalCents')::bigint;

  if v_meta_total is distinct from v_plan_total then
    raise exception 'plan total_cents does not match metadata.closed_value_cents'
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
    coalesce(p_plan->>'currency', 'BRL'),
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

  -- Sum-check: installment amounts must equal plan total.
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

revoke execute on function public.transition_to_won_with_payment_plan(
  uuid, jsonb, uuid, jsonb, jsonb
) from public;
grant execute on function public.transition_to_won_with_payment_plan(
  uuid, jsonb, uuid, jsonb, jsonb
) to authenticated;

-- Backfill any remaining nulls in legacy plans with the joined
-- trip_group_id and traveler_id from the original submission. This is
-- idempotent: previous backfills in 20260618110000 and the in-RPC backfill
-- above already covered most rows; this catches stragglers.
update public.payment_plans pp
set
  trip_group_id = ts.trip_group_id,
  traveler_id = ts.traveler_id
from public.trip_submissions ts
where pp.submission_id = ts.id
  and (pp.trip_group_id is null or pp.traveler_id is null);