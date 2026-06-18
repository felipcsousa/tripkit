-- supabase/migrations/20260617130000_fix_transition_submission_status_use_auth_uid.sql
-- Security fix (PR #14 review, ch21): use auth.uid() instead of a
-- caller-supplied p_user_id. Previously any agency member could attribute
-- a status change to another member by passing their user_id directly.
--
-- The action also no longer needs to pass p_user_id; the RPC reads it
-- from auth.uid() (the JWT's sub claim) so the audit trail is always
-- attributed to the actual caller.

-- Drop the insecure overload from migration 20260617120002 (which
-- accepted a caller-supplied p_user_id). create or replace would create
-- a second overload with a different signature, not replace this one.
drop function if exists public.transition_submission_status(uuid, text, jsonb, uuid);

create or replace function public.transition_submission_status(
  p_submission_id uuid,
  p_to_status text,
  p_metadata jsonb
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_current_status text;
  v_agency_id uuid;
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Not authenticated' using errcode = '42501';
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

  -- Ownership check: the caller must be a member of the submission's agency.
  if not exists (
    select 1 from public.agency_members
    where user_id = v_user_id and agency_id = v_agency_id
  ) then
    raise exception 'Not authorized to transition this submission' using errcode = '42501';
  end if;

  -- Atomic update + history insert.
  update public.trip_submissions
    set status = p_to_status, updated_at = now()
    where id = p_submission_id;

  insert into public.submission_status_history (
    submission_id, from_status, to_status, changed_by_user_id, metadata
  ) values (
    p_submission_id, v_current_status, p_to_status, v_user_id, p_metadata
  );
end;
$$;

revoke execute on function public.transition_submission_status from public;
grant execute on function public.transition_submission_status to authenticated;