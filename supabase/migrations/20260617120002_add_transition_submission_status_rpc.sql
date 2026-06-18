-- supabase/migrations/20260617120002_add_transition_submission_status_rpc.sql
-- Atomic status transition: updates trip_submissions.status AND inserts
-- the audit row (with metadata) in a single transaction. Verifies the
-- caller owns the submission's agency BEFORE writing (security definer
-- bypasses RLS, so the ownership check is explicit).
--
-- Mirrors the submit_public_interest pattern already in the codebase.

create or replace function public.transition_submission_status(
  p_submission_id uuid,
  p_to_status text,
  p_metadata jsonb,
  p_user_id uuid
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_current_status text;
  v_agency_id uuid;
begin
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
    where user_id = p_user_id and agency_id = v_agency_id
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
    p_submission_id, v_current_status, p_to_status, p_user_id, p_metadata
  );
end;
$$;

revoke execute on function public.transition_submission_status from public;
grant execute on function public.transition_submission_status to authenticated;
