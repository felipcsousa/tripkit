-- supabase/migrations/20260625120000_add_bulk_transition_submission_status_rpc.sql
-- Atomic bulk status transition: updates N trip_submissions.status rows
-- AND inserts N submission_status_history rows in a single transaction.
-- Verifies the caller belongs to every submission's agency BEFORE writing
-- (security definer bypasses RLS, so the ownership check is explicit and
-- batched).
--
-- Mirrors the transition_submission_status pattern (security definer +
-- search_path + revoke-from-public). The action layer is responsible for
-- paging the UI selection through calls of <= 200 ids (Zod cap); this
-- function accepts up to 1000 ids as a defense-in-depth bound so a
-- malicious caller cannot saturate a single RPC.
--
-- Why an RPC instead of an N-step loop in the action:
-- - The previous loop updated each row's status THEN inserted its history
--   row in two separate calls. If the second call failed midway (network
--   blip, RLS added later, etc.), submissions ended up with the new status
--   but NO audit row, leaving the timeline broken.
-- - This function wraps the whole batch in an implicit PL/pgSQL
--   transaction; either every (update + history) pair commits or none.
--
-- RLS dependency: the RLS policies on trip_submissions and
-- submission_status_history still gate per-row writes for the AUTHENTICATED
-- role (the action runs as the caller's session, not service role). The
-- function performs ownership checks at the function boundary so we never
-- rely solely on RLS for security — defense-in-depth.

create or replace function public.bulk_transition_submission_status(
  p_submission_ids uuid[],
  p_to_status text,
  p_metadata jsonb,
  p_user_id uuid
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_agency_id uuid;
  v_mismatched_agencies int;
  v_updated int;
begin
  -- Defensive upper bound. The action's Zod cap is 200; we accept up to
  -- 1000 here so an internal caller (e.g. a background reconciliation
  -- job, when added later) can batch larger windows without bypassing
  -- the safety net entirely.
  if array_length(p_submission_ids, 1) is null or array_length(p_submission_ids, 1) = 0 then
    raise exception 'No submission ids supplied' using errcode = 'P0002';
  end if;
  if array_length(p_submission_ids, 1) > 1000 then
    raise exception 'Too many submission ids (max 1000)' using errcode = 'P0001';
  end if;

  -- Resolve the agency from the FIRST row (every row is expected to
  -- share the same agency because the UI filters by trip). Detect mixed-
  -- agency selections as an explicit error rather than silently
  -- processing only one tenant.
  select tg.agency_id into v_agency_id
    from public.trip_submissions ts
    join public.trip_groups tg on tg.id = ts.trip_group_id
    where ts.id = p_submission_ids[1];

  if v_agency_id is null then
    raise exception 'Submission not found' using errcode = 'P0002';
  end if;

  -- Ownership check: the caller must be a member of the agency.
  if not exists (
    select 1 from public.agency_members
    where user_id = p_user_id and agency_id = v_agency_id
  ) then
    raise exception 'Not authorized to transition these submissions' using errcode = '42501';
  end if;

  -- Reject mixed-agency selections: every submitted id must belong to
  -- the same agency the caller is authorized for. We compute the count
  -- of ids whose trip_group agency differs and abort if non-zero.
  select count(*) into v_mismatched_agencies
    from public.trip_submissions ts
    join public.trip_groups tg on tg.id = ts.trip_group_id
    where ts.id = any(p_submission_ids)
      and (tg.agency_id is distinct from v_agency_id);

  if v_mismatched_agencies > 0 then
    raise exception 'Submissions span multiple agencies' using errcode = '42501';
  end if;

  -- Atomic update: every (update + history) pair below commits together
  -- or rolls back together because PL/pgSQL runs inside an implicit
  -- transaction. Any RAISE EXCEPTION aborts the batch.
  --
  -- Capture each target's prev_status BEFORE the UPDATE. PostgreSQL CTE
  -- writes are visible to later statements in the same command, so
  -- joining trip_submissions AFTER the update would read the NEW status
  -- and every history row would record from_status = to_status. The
  -- `targets` CTE snapshots the prior status up front — this mirrors the
  -- single-row transition_submission_status function, which reads
  -- v_current_status before issuing the update.
  with targets as (
    select ts.id, ts.status as prev_status
    from public.trip_submissions ts
    where ts.id = any(p_submission_ids)
      and ts.status is distinct from p_to_status
  ),
  updated as (
    update public.trip_submissions ts
      set status = p_to_status, updated_at = now()
      from targets t
      where ts.id = t.id
      returning ts.id
  )
  insert into public.submission_status_history (
    submission_id, from_status, to_status, changed_by_user_id, metadata
  )
  select
    u.id, t.prev_status, p_to_status, p_user_id, p_metadata
  from updated u
  join targets t on t.id = u.id;

  get diagnostics v_updated = row_count;
  -- No-op (every row already had the target status) is not an error;
  -- the action just won't write history for those.
end;
$$;

revoke execute on function public.bulk_transition_submission_status from public;
grant execute on function public.bulk_transition_submission_status to authenticated;