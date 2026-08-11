-- ============================================================================
-- Cycle 2 — T17: revoke legacy `transition_submission_status` for revenue exits
-- ----------------------------------------------------------------------------
-- Source spec (locked): docs/superpowers/specs/2026-08-10-payment-plan-create-hardening-design.md
-- Source plan: feature-work/payment-plan-past-paid/plan.md (T17)
--
-- Closes the legacy backdoor: today, the `transition_submission_status`
-- RPC (migration 20260617120002, hardened at 20260617130000 and at
-- 20260810100002) lets an operator move a `won` lead to `lost`,
-- `new`, or `negotiating` without going through the atomic
-- revenue-exit path defined in T16. The new RPC bundles the status
-- update + plan archive + installment cancel in a single transaction;
-- the legacy function writes only the status change, leaving the
-- plan orphaned until a separate `archiveAfterRevenueExit` call.
--
-- Note on the closed set: the plan writes the target set as
-- `{lost, new, negotiation}` but the submission_status enum at
-- `src/domains/leads/schemas/submission.ts` is
-- `z.enum(["new", "contacted", "negotiating", "won", "lost"])` —
-- the actual value the leads action sends is `negotiating`. The
-- SQL closed set uses the enum value so the action's toStatus
-- matches the gate one-for-one.
--
-- T17 adds a hard-block at the top of the legacy function. The check
-- is intentionally the positive form `(source = 'won' AND target in
-- closed_set)`:
--   - Non-`won` source statuses are unaffected (operators can still
--     move `new` → `contacted`, `negotiating` → `contacted`, etc.).
--   - Returning to `negotiating` from a non-`won` source still works
--     (the standard bulk path).
--   - Entry to `won` still works (the `commitWonWithPlan` path is
--     the front line, but the legacy function is kept callable for
--     the no-plan case).
--   - The `won → won` re-attempt loophole is closed by T19 separately
--     (T17 covers `won → {lost, new, negotiating}` only).
--
-- The error message is stable across re-deploys so the action layer's
-- `toActionError` mapping in src/domains/leads/actions.ts can keep
-- surfacing a localized toast.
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

  -- Cycle 2 — T17: revenue-exit backdoor. The legacy function used
  -- to allow won → {lost, new, negotiating} without an explicit
  -- archive step. That leaves the plan orphaned until a separate
  -- archive call, which the audit flagged as a reliability gap. The
  -- T16 RPC is the only path forward; this function rejects the
  -- closed set with a stable message the action layer maps to a
  -- localized toast.
  if v_current_status = 'won'
     and p_to_status in ('lost', 'new', 'negotiating') then
    raise exception 'use transition_out_of_revenue_with_archive for revenue exits'
      using errcode = 'P0001';
  end if;

  -- T15 agency-parity check (defense-in-depth on top of table-RLS).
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
