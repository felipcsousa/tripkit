-- ============================================================================
-- CR follow-up (PR #142): forward-only fixes for already-applied cycle
-- migrations. Do NOT edit 090000 / 100003 / 100006 / 100000 / 100010 in
-- place — those versions are live on prod.
-- ----------------------------------------------------------------------------
-- 1. Restore multi-installment deposit rule while keeping single single-installment
--    full-deposit path (deposit = total with installment_count = 1):
--      deposit_cents <= total_cents
--      AND (installment_count = 1 OR deposit_cents < total_cents)
-- 2. Narrow FOR UPDATE on revenue-exit RPC to trip_submissions only
--    (`for update of ts`) so sibling submissions under the same trip_group
--    are not locked via trip_groups.
-- 3. payment_installments.created_by: pin ON DELETE SET NULL (profiles may
--    soft-delete; hard-delete must not block).
-- 4. Privilege trigger: also fire BEFORE DELETE (owner/admin), matching
--    INSERT/UPDATE — no product DELETE path today, but ungated DELETE was a
--    CR gap.
-- ============================================================================

-- 1. Deposit CHECK -----------------------------------------------------------
alter table public.payment_plans
  drop constraint if exists chk_payment_plans_deposit_le_total;

alter table public.payment_plans
  add constraint chk_payment_plans_deposit_le_total
  check (
    deposit_cents <= total_cents
    and (installment_count = 1 or deposit_cents < total_cents)
  );

-- 2. Revenue-exit RPC: FOR UPDATE OF ts --------------------------------------
-- Body matches 100006 (owner/admin gate + contacted closed set) with the
-- single lock-scope fix on the submission join.
create or replace function public.transition_out_of_revenue_with_archive(
  p_submission_id uuid,
  p_agency_id     uuid,
  p_user_id       uuid,
  p_to_status     text,
  p_metadata      jsonb
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id        uuid := auth.uid();
  v_current_status text;
  v_agency_id      uuid;
  v_plan_id        uuid;
  v_user_role      text;
  v_now            timestamptz := now();
begin
  if v_user_id is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;

  if p_user_id is distinct from v_user_id then
    raise exception 'p_user_id does not match authenticated user'
      using errcode = '42501';
  end if;

  select role
    into v_user_role
  from public.agency_members
  where user_id = v_user_id
    and agency_id = p_agency_id
  limit 1;

  if v_user_role is null then
    raise exception 'Not authorized to transition this submission'
      using errcode = '42501';
  end if;
  if v_user_role not in ('owner', 'admin') then
    raise exception 'owner or admin role required for revenue exit'
      using errcode = '42501';
  end if;

  if p_to_status not in ('lost', 'new', 'negotiating', 'contacted') then
    raise exception 'target_status must be one of lost|new|negotiating|contacted'
      using errcode = 'P0001';
  end if;

  select ts.status, tg.agency_id
    into v_current_status, v_agency_id
  from public.trip_submissions ts
  join public.trip_groups tg on tg.id = ts.trip_group_id
  where ts.id = p_submission_id
  for update of ts;

  if not found then
    raise exception 'Submission not found' using errcode = 'P0002';
  end if;

  if v_agency_id is distinct from p_agency_id then
    raise exception 'Submission does not belong to the supplied agency'
      using errcode = 'P0001';
  end if;

  if v_current_status is distinct from 'won' then
    raise exception 'submission must be in revenue status (current: %)',
      v_current_status
      using errcode = 'P0001';
  end if;

  select id into v_plan_id
    from public.payment_plans
    where submission_id = p_submission_id
      and agency_id     = p_agency_id
      and archived_at  is null
    for update;

  if v_plan_id is not null
     and (p_metadata ->> 'archive_intent')::boolean is distinct from true then
    raise exception 'archive_intent must be true when an active plan exists for this submission'
      using errcode = 'P0001';
  end if;

  update public.trip_submissions
    set status = p_to_status, updated_at = v_now
    where id = p_submission_id;

  insert into public.submission_status_history (
    submission_id, from_status, to_status, changed_by_user_id, metadata
  ) values (
    p_submission_id, v_current_status, p_to_status, v_user_id, p_metadata
  );

  if v_plan_id is not null then
    update public.payment_plans
      set archived_at = v_now
      where id = v_plan_id;

    update public.payment_installments
      set status = 'canceled'
      where payment_plan_id = v_plan_id
        and status = 'pending';
  end if;

  return v_plan_id;
end;
$$;

revoke execute on function public.transition_out_of_revenue_with_archive(
  uuid, uuid, uuid, text, jsonb
) from public;
grant execute on function public.transition_out_of_revenue_with_archive(
  uuid, uuid, uuid, text, jsonb
) to authenticated;

-- 3. created_by ON DELETE SET NULL -------------------------------------------
-- Drop the default NO ACTION FK and re-add with SET NULL so profile
-- hard-delete cannot brick installment rows.
do $$
declare
  v_conname text;
begin
  select c.conname into v_conname
  from pg_constraint c
  join pg_class rel on rel.oid = c.conrelid
  join pg_namespace n on n.oid = rel.relnamespace
  where n.nspname = 'public'
    and rel.relname = 'payment_installments'
    and c.contype = 'f'
    and pg_get_constraintdef(c.oid) ilike '%created_by%profiles%';

  if v_conname is not null then
    execute format(
      'alter table public.payment_installments drop constraint %I',
      v_conname
    );
  end if;
end
$$;

alter table public.payment_installments
  add constraint payment_installments_created_by_fkey
  foreign key (created_by)
  references public.profiles(id)
  on delete set null;

-- 4. Privilege trigger: cover DELETE -----------------------------------------
create or replace function public.enforce_privileged_payment_installment_mutation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_role text;
  v_agency_id uuid;
begin
  -- Service-role / fixture paths (no JWT) bypass; RLS still applies on
  -- direct table access. SECURITY DEFINER RPCs set auth.uid().
  if v_uid is null then
    return coalesce(new, old);
  end if;

  select pp.agency_id into v_agency_id
  from public.payment_plans pp
  where pp.id = coalesce(new.payment_plan_id, old.payment_plan_id);

  if v_agency_id is null then
    raise exception 'Not authorized to mutate payment installments'
      using errcode = '42501';
  end if;

  select am.role into v_role
  from public.agency_members am
  where am.user_id = v_uid
    and am.agency_id = v_agency_id
  limit 1;

  if v_role is null or v_role not in ('owner', 'admin') then
    raise exception 'Not authorized to mutate payment installments'
      using errcode = '42501';
  end if;

  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_enforce_privileged_payment_installment_mutation
  on public.payment_installments;

create trigger trg_enforce_privileged_payment_installment_mutation
  before insert or update or delete on public.payment_installments
  for each row
  execute function public.enforce_privileged_payment_installment_mutation();
