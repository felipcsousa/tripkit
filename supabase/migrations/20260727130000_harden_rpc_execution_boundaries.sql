-- ============================================================================
-- Security hardening follow-up: enforce privileged RPC boundaries at Postgres.
--
-- Server-action checks are UX only. These guards also apply when an attacker
-- calls PostgREST RPC endpoints directly with a browser session.
-- ============================================================================

-- Public interest is entered only through the server action, which validates
-- the payload and rate-limits it before invoking this service-role-only RPC.
revoke execute on function public.submit_public_interest(text, text, jsonb)
  from anon, authenticated;
grant execute on function public.submit_public_interest(text, text, jsonb)
  to service_role;

-- Direct payment-plan writes must be owner/admin-only, matching the action
-- contract. `USING` and `WITH CHECK` must both restrict role.
drop policy if exists "Agency members can insert payment plans" on public.payment_plans;
create policy "Agency members can insert payment plans"
  on public.payment_plans for insert to authenticated
  with check (
    agency_id in (
      select agency_id
      from public.get_my_agency_ids()
      where role in ('owner', 'admin')
    )
    and submission_id in (
      select s.id
      from public.trip_submissions s
      join public.trip_groups tg on tg.id = s.trip_group_id
      where tg.agency_id = payment_plans.agency_id
        and tg.agency_id in (
          select agency_id
          from public.get_my_agency_ids()
          where role in ('owner', 'admin')
        )
    )
  );

drop policy if exists "Agency members can update payment plans" on public.payment_plans;
create policy "Agency members can update payment plans"
  on public.payment_plans for update to authenticated
  using (
    agency_id in (
      select agency_id
      from public.get_my_agency_ids()
      where role in ('owner', 'admin')
    )
  )
  with check (
    agency_id in (
      select agency_id
      from public.get_my_agency_ids()
      where role in ('owner', 'admin')
    )
    and submission_id in (
      select s.id
      from public.trip_submissions s
      join public.trip_groups tg on tg.id = s.trip_group_id
      where tg.agency_id = payment_plans.agency_id
        and tg.agency_id in (
          select agency_id
          from public.get_my_agency_ids()
          where role in ('owner', 'admin')
        )
    )
  );

-- SECURITY DEFINER RPCs bypass table RLS. These triggers restore the product's
-- owner/admin authorization invariant for any status or payment-plan mutation.
-- auth.uid() is intentionally null for migrations/jobs using the database role;
-- those trusted server-side paths remain available.
create or replace function public.enforce_privileged_submission_status_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_agency_id uuid;
begin
  if auth.uid() is null or new.status is not distinct from old.status then
    return new;
  end if;

  select agency_id into v_agency_id
  from public.trip_groups
  where id = new.trip_group_id;

  if not exists (
    select 1
    from public.agency_members
    where user_id = auth.uid()
      and agency_id = v_agency_id
      and role in ('owner', 'admin')
  ) then
    raise exception 'Not authorized to change submission status' using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_privileged_submission_status_change
  on public.trip_submissions;
create trigger trg_enforce_privileged_submission_status_change
  before update of status on public.trip_submissions
  for each row execute function public.enforce_privileged_submission_status_change();

create or replace function public.enforce_privileged_payment_plan_mutation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_agency_id uuid;
begin
  if TG_OP = 'DELETE' then
    v_agency_id := old.agency_id;
  else
    v_agency_id := new.agency_id;
  end if;

  if auth.uid() is not null and not exists (
    select 1
    from public.agency_members
    where user_id = auth.uid()
      and agency_id = v_agency_id
      and role in ('owner', 'admin')
  ) then
    raise exception 'Not authorized to mutate payment plans' using errcode = '42501';
  end if;

  if TG_OP = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_enforce_privileged_payment_plan_mutation
  on public.payment_plans;
create trigger trg_enforce_privileged_payment_plan_mutation
  before insert or update or delete on public.payment_plans
  for each row execute function public.enforce_privileged_payment_plan_mutation();

revoke execute on function public.enforce_privileged_submission_status_change() from public;
revoke execute on function public.enforce_privileged_payment_plan_mutation() from public;
