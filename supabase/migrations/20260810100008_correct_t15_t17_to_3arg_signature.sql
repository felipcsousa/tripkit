-- ============================================================================
-- Cycle 2 — T15/T17 patch: drop the 4-arg overload and replace the live
-- 3-arg transition_submission_status with the agency + revenue-exit guards.
-- ----------------------------------------------------------------------------
-- The T15 migration (20260810100002) and the T17 migration
-- (20260810100004) created `create or replace function
-- public.transition_submission_status(uuid, text, jsonb, uuid)` — a
-- 4-arg overload. The live function (from migration
-- 20260617130000) is the 3-arg form `(uuid, text, jsonb) returns void`,
-- which is what the app types and the `from p_postgrest` call path
-- expect. Adding the 4-arg overload left the 3-arg function UNPATCHED,
-- so T15's agency check and T17's revenue-exit reject never attached
-- to the production call path. Direct callers could still go
-- `won → lost / new / negotiating / contacted` without going through
-- the atomic archive RPC.
--
-- This migration:
--   1. Drops the 4-arg overload introduced by T15/T17.
--   2. `create or replace` the 3-arg function with T17's revenue-exit
--      reject (P0001 + stable message) ENFORCED. The reject set
--      includes `contacted` to match the atomic RPC's closed set so
--      direct callers cannot bypass the archive path through a
--      `won → contacted` shortcut.
--   3. T15's agency check is already present in the 3-arg body.
--
-- Migration is idempotent (`create or replace`) and safe to re-run.
-- ============================================================================

-- Drop the 4-arg overload introduced by T15 and T17.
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

  -- Cycle 2 — T17: reject revenue exits. Any
  -- `won → {lost, new, negotiating, contacted}` must go through
  -- `transition_out_of_revenue_with_archive` (the atomic exit
  -- that archives the active plan). The atomic RPC's closed set
  -- includes `contacted` (the UI offers it as a leave-won target);
  -- the 3-arg legacy RPC must reject the same set so direct
  -- callers cannot bypass the archive path.
  if v_current_status = 'won' and p_to_status in ('lost', 'new', 'negotiating', 'contacted') then
    raise exception 'use transition_out_of_revenue_with_archive for revenue exits'
      using errcode = 'P0001';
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

revoke execute on function public.transition_submission_status(uuid, text, jsonb) from public;
grant execute on function public.transition_submission_status(uuid, text, jsonb) to authenticated;
