-- ============================================================================
-- Cycle 2 — T16 patch: gate transition_out_of_revenue_with_archive on
-- owner/admin role, not just agency membership.
-- ----------------------------------------------------------------------------
-- The financial-mutation rule (cycle 1 audit 1.2) requires owner/admin
-- for any write that mutates payment_plans or payment_installments.
-- The T16 initial implementation only checked agency_members
-- membership, which would have allowed any `member` role to invoke
-- the RPC and trigger the privilege trigger (T13) on
-- payment_installments with a poor / unstable error. Gate the RPC on
-- the same privileged-role helper the Server Actions and other
-- SECURITY DEFINER RPCs use, BEFORE any write or lock, so a denied
-- `member` gets a clean `42501` with a stable message.
--
-- Migration is idempotent (`create or replace`).
-- ============================================================================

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
begin
  if v_user_id is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;

  -- Defense-in-depth: keep the p_user_id vs v_user_id check the
  -- cycle 1 hardening introduced. A caller passing a different
  -- p_user_id than auth.uid() is rejected so a stolen session
  -- cannot attribute the revenue exit to another user.
  if p_user_id is distinct from v_user_id then
    raise exception 'p_user_id does not match authenticated user'
      using errcode = '42501';
  end if;

  -- T16 patch: owner/admin gate. The financial-mutation rule
  -- requires owner/admin for any write that mutates payment_plans
  -- or payment_installments; a `member` role would otherwise fail
  -- the privilege trigger (T13) on payment_installments with an
  -- unstable error. Read the role up-front and reject with 42501
  -- BEFORE any write or FOR UPDATE lock so the failure is fast and
  -- the message is stable.
  select role
    into v_user_role
  from public.agency_members
  where user_id = v_user_id
    and agency_id = p_agency_id;

  if v_user_role is null then
    raise exception 'Not authorized to transition this submission'
      using errcode = '42501';
  end if;
  if v_user_role not in ('owner', 'admin') then
    raise exception 'owner or admin role required for revenue exit'
      using errcode = '42501';
  end if;

  -- Closed set: the only revenue-exit targets this RPC accepts.
  -- Any other value (e.g. 'won' or a forged status) is rejected with
  -- P0001 + a stable message the action layer can map to a localized
  -- error. The set is closed at the database level so a future schema
  -- relaxation in the JS layer cannot silently widen the surface.
  -- `contacted` is included because the UI offers it as a leave-won target.
  if p_to_status not in ('lost', 'new', 'negotiating', 'contacted') then
    raise exception 'target_status must be one of lost|new|negotiating|contacted'
      using errcode = 'P0001';
  end if;

  -- Lock the submission row and read its current state + agency.
  select ts.status, tg.agency_id
    into v_current_status, v_agency_id
  from public.trip_submissions ts
  join public.trip_groups tg on tg.id = ts.trip_group_id
  where ts.id = p_submission_id
  for update;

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

  -- Lock the active plan (if any) for the archive + cancel. The
  -- FOR UPDATE on the plan row prevents a concurrent transaction
  -- from interleaving its own archive with ours. SELECTing
  -- archived_at is null scopes the lock to the active plan only.
  select id into v_plan_id
    from public.payment_plans
    where submission_id = p_submission_id
      and agency_id     = p_agency_id
      and archived_at  is null
    for update;

  -- Audit gate: when an active plan exists, the caller must have
  -- explicitly opted into the archive by setting
  -- metadata.archive_intent = true. This stops a won-with-plan lead
  -- from being accidentally moved to lost/negotiating without the
  -- operator knowing the plan will be archived. The metadata is
  -- jsonb, so the comparison is `= true` (jsonb's native boolean).
  if v_plan_id is not null
     and (p_metadata ->> 'archive_intent')::boolean is distinct from true then
    raise exception 'archive_intent must be true when an active plan exists for this submission'
      using errcode = 'P0001';
  end if;

  -- Atomic update + history insert. The metadata is forwarded
  -- as-is; the cycle 2 T14 CHECK on submission_status_history
  -- validates the closed_value_cents key (when present) and the
  -- INSERT policy at migration 20260810100001 is owner/admin only.
  update public.trip_submissions
    set status = p_to_status, updated_at = now()
    where id = p_submission_id;

  insert into public.submission_status_history (
    submission_id, from_status, to_status, changed_by_user_id, metadata
  ) values (
    p_submission_id, v_current_status, p_to_status, v_user_id, p_metadata
  );

  -- Archive the active plan + cancel pending installments. The
  -- no-op when v_plan_id is null handles a won lead that never
  -- had a plan (returns NULL to the caller).
  if v_plan_id is not null then
    update public.payment_plans
      set archived_at = now()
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
