-- supabase/migrations/20260708120000_fix_bulk_transition_submission_status_use_auth_uid.sql
-- Security fix (thermonuclear review): mirror the single-row fix from
-- 20260617130000_fix_transition_submission_status_use_auth_uid.sql onto
-- the bulk variant.
--
-- Previously bulk_transition_submission_status accepted a caller-supplied
-- p_user_id. Any agency member could attribute a batch of status changes
-- (and the submission_status_history audit rows) to ANOTHER member simply
-- by passing that member's user_id in the RPC payload. The action layer
-- passed the "current" user, but the RPC is SECURITY DEFINER and trusted
-- its parameter — the contract was spoofable by any direct RPC caller.
--
-- This migration drops the insecure overload and recreates the function
-- without p_user_id: identity is read from auth.uid() (the JWT's sub
-- claim) so the audit trail is always attributed to the actual caller.
-- The action no longer passes p_user_id; see
-- src/domains/leads/actions.ts (bulkUpdateSubmissionStatusAction).
--
-- All existing bulk semantics are preserved:
--   - 1..1000 submission ids per call (action Zod caps at 200).
--   - Agency resolved from the first row; mixed-agency selection aborts.
--   - Ownership check against agency_members (defense-in-depth on top of
--     RLS; SECURITY DEFINER bypasses RLS so this check is the front line).
--   - Atomic CTE: every (status update + history insert) pair commits or
--     rolls back together.
--   - get diagnostics row_count is preserved (no caller reads it today,
--     but dropping it would be a gratuitous contract change).

-- Drop the insecure overload from migration 20260625120000 (which accepted
-- a caller-supplied p_user_id). create or replace would create a second
-- overload with a different signature, not replace this one.
drop function if exists public.bulk_transition_submission_status(uuid[], text, jsonb, uuid);

create or replace function public.bulk_transition_submission_status(
  p_submission_ids uuid[],
  p_to_status text,
  p_metadata jsonb
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_agency_id uuid;
  v_mismatched_agencies int;
  v_updated int;
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;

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

  -- Ownership check: the caller must be a member of the agency. Identity
  -- comes from auth.uid(), NOT a caller-supplied parameter, so the
  -- audit trail cannot be spoofed.
  if not exists (
    select 1 from public.agency_members
    where user_id = v_user_id and agency_id = v_agency_id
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
    u.id, t.prev_status, p_to_status, v_user_id, p_metadata
  from updated u
  join targets t on t.id = u.id;

  get diagnostics v_updated = row_count;
  -- No-op (every row already had the target status) is not an error;
  -- the action just won't write history for those.
end;
$$;

revoke execute on function public.bulk_transition_submission_status from public;
grant execute on function public.bulk_transition_submission_status to authenticated;
