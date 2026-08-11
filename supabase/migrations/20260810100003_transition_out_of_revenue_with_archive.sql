-- ============================================================================
-- Cycle 2 — T16: atomic `transition_out_of_revenue_with_archive` RPC
-- ----------------------------------------------------------------------------
-- Source spec (locked): docs/superpowers/specs/2026-08-10-payment-plan-create-hardening-design.md
-- Source plan: feature-work/payment-plan-past-paid/plan.md (T16)
--
-- Note on the closed set: the plan writes the target set as
-- `{lost, new, negotiation}` but the submission_status enum at
-- `src/domains/leads/schemas/submission.ts` is
-- `z.enum(["new", "contacted", "negotiating", "won", "lost"])` —
-- the actual value the leads action sends is `negotiating`. The
-- SQL closed set uses the enum value so the action's toStatus
-- matches the gate one-for-one; the plan's "negotiation" wording
-- refers to the conceptual stage, not the literal enum label.
--
-- New SECURITY DEFINER function that bundles a revenue-exit status
-- transition (won → {lost, new, negotiating}) with the archive of
-- the lead's active payment plan (if any) and the cancel of pending
-- installments, in a single PL/pgSQL transaction. The function is
-- the only path agents can use to leave the revenue status from
-- cycle 2 onward — T17 closes the backdoor on the legacy
-- transition_submission_status path so this function is the sole
-- surface.
--
-- The function is gated by:
--   1. auth.uid() (42501 when null),
--   2. agency_members membership in the submission's agency (42501
--      otherwise; mirrors the cycle 1 archive_active_payment_plan_for_submission
--      pattern at migration 20260702190910),
--   3. p_to_status ∈ {lost, new, negotiating} (P0001 + stable
--      message otherwise — the action layer maps the static error
--      to a localized toast),
--   4. source status = 'won' (P0001 otherwise — only revenue can
--      leave via this RPC),
--   5. metadata->>'archive_intent' = true (P0001 otherwise when an
--      active plan exists; the audit's "explicit archive intent"
--      requirement so an operator cannot leave revenue and orphan
--      a plan by accident).
--
-- On success: locks the trip_submissions + payment_plans rows,
-- updates trip_submissions.status, inserts the history row, sets
-- payment_plans.archived_at, and cancels the plan's pending
-- installments. The function returns the archived plan id (or
-- NULL when no active plan existed, e.g. a won lead that never
-- had a plan).
--
-- Idempotent (create or replace) and re-issues the revoke/grant
-- cycle from 20260617120002 to keep the new function consistent
-- with the rest of the SECURITY DEFINER surface.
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

  -- Closed set: the only revenue-exit targets this RPC accepts.
  -- The reviewer (P1) flagged that `contacted` is offered by the
  -- UI as a leave-won target; the closed set must include it so
  -- the action→RPC path matches the UI. Future statuses would
  -- require expanding the closed set here AND in the TS cast in
  -- `actions.ts`. Any other value is rejected with P0001 + a
  -- stable message the action layer can map to a localized
  -- error.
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

  if not exists (
    select 1 from public.agency_members
    where user_id = v_user_id and agency_id = v_agency_id
  ) then
    raise exception 'Not authorized to transition this submission'
      using errcode = '42501';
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
