-- ============================================================================
-- Cycle 2 — T15: `transition_submission_status` agency-parity check
-- ----------------------------------------------------------------------------
-- Source spec (locked): docs/superpowers/specs/2026-08-10-payment-plan-create-hardening-design.md
-- Source plan: feature-work/payment-plan-past-paid/plan.md (T15)
--
-- The legacy `transition_submission_status` RPC (migration
-- 20260617120002_add_transition_submission_status_rpc.sql, hardened at
-- 20260617130000_fix_transition_submission_status_use_auth_uid.sql) verifies
-- that `p_user_id` is a non-null UUID and updates
-- `trip_submissions.status` + inserts the `submission_status_history`
-- row in a single transaction. It does NOT verify the caller's
-- `agency_members` row covers the submission's `trip_groups.agency_id`
-- for the direct PostgREST path.
--
-- Today, cross-tenant transitions are blocked at the table-RLS layer
-- (the existing `Agency members can view status history` SELECT policy
-- and the cycle 2 INSERT policy at migration 20260810100001), so the
-- RPC is a defense-in-depth surface, not the front line. The audit
-- still asks for the explicit agency-parity gate here so a future
-- RLS loosening cannot turn the RPC into a cross-tenant write path.
--
-- The function uses `auth.uid()` (not `p_user_id`) as the canonical
-- caller, per the 20260617130000 hardening. The new gate uses
-- `auth.uid()` to look up `agency_members` membership against the
-- submission's resolved agency.
--
-- The migration is `create or replace` (idempotent) and re-issues
-- the revoke/grant cycle from 20260617120002.
-- ============================================================================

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
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;

  -- Defense-in-depth: keep the existing p_user_id impurity check
  -- (cycle 1 review). A caller passing a different p_user_id than
  -- auth.uid() is rejected so a stolen session cannot attribute a
  -- transition to another user.
  if p_user_id is distinct from v_user_id then
    raise exception 'p_user_id does not match authenticated user'
      using errcode = '42501';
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

  -- Cycle 2 — T15: agency-parity check. The legacy function trusted
  -- table-RLS to keep cross-tenant writes out; this gate is the
  -- defense-in-depth backstop the audit asks for. RLS still gates
  -- per-row writes for the AUTHENTICATED role, but the function's
  -- own check is the front line.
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

revoke execute on function public.transition_submission_status(
  uuid, text, jsonb, uuid
) from public;
grant execute on function public.transition_submission_status(
  uuid, text, jsonb, uuid
) to authenticated;
