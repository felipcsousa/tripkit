-- ============================================================================
-- Atomic archive of the active payment plan for a submission
-- ----------------------------------------------------------------------------
-- Replaces the JS-side 3-step read→update→update flow with one PL/pgSQL
-- transaction so a partial failure cannot leave an archived plan with
-- live pending installments (which the receivables KPIs would still
-- count as outstanding).
--
-- Behavior:
--   1. Authenticate the caller via auth.uid(). Reject (42501) if absent.
--   2. Resolve the submission's agency via trip_submissions + trip_groups,
--      then assert the caller is a member of that agency. Reject (42501)
--      otherwise — this is the missing ownership gate that the embedded
--      (submission_id, agency_id) pair alone cannot enforce once
--      SECURITY DEFINER is used (the migration owner has BYPASSRLS,
--      so RLS does NOT gate the plan/installment UPDATEs).
--   3. Look up the active plan for (submission_id, agency_id); no-op if
--      none.
--   4. UPDATE payment_plans SET archived_at = now() for that plan.
--   5. UPDATE payment_installments SET status = 'canceled' WHERE
--      payment_plan_id = plan.id AND status = 'pending'.
--   6. Return the plan id (uuid or NULL when no active plan existed).
--
-- SECURITY:
--   - SECURITY DEFINER + set search_path = public so the function can
--     UPDATE both payment_plans and payment_installments on behalf of an
--     agency member (the embedded agency_id pair lets it find the rows;
--     RLS would otherwise block writes for a non-owner caller).
--   - Owns its own membership check (agency_members lookup) instead of
--     trusting RLS, so a misconfigured SECURITY DEFINER invocation from a
--     non-member cannot archive another agency's active plan.
-- ============================================================================

create or replace function public.archive_active_payment_plan_for_submission(
  p_submission_id uuid,
  p_agency_id     uuid
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id   uuid := auth.uid();
  v_plan_id   uuid;
  v_resolved_agency_id uuid;
begin
  if v_user_id is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;

  -- Resolve the submission's owning agency and gate the operation.
  -- The caller already passes p_agency_id but reading it back from
  -- trip_submissions + trip_groups lets us confirm the pair actually
  -- points at a real submission, and lets the explicit agency_members
  -- check below verify the caller belongs there.
  select tg.agency_id
    into v_resolved_agency_id
  from public.trip_submissions ts
  join public.trip_groups tg on tg.id = ts.trip_group_id
  where ts.id = p_submission_id;

  if v_resolved_agency_id is null then
    raise exception 'Submission not found' using errcode = 'P0002';
  end if;

  if v_resolved_agency_id is distinct from p_agency_id then
    raise exception 'Submission does not belong to the supplied agency'
      using errcode = 'P0001';
  end if;

  if not exists (
    select 1 from public.agency_members
    where user_id = v_user_id and agency_id = v_resolved_agency_id
  ) then
    raise exception 'Not authorized to archive this plan'
      using errcode = '42501';
  end if;

  select id into v_plan_id
    from public.payment_plans
    where submission_id = p_submission_id
      and agency_id     = p_agency_id
      and archived_at  is null
    for update;

  if v_plan_id is null then
    return null;
  end if;

  update public.payment_plans
    set archived_at = now()
    where id = v_plan_id;

  update public.payment_installments
    set status = 'canceled'
    where payment_plan_id = v_plan_id
      and status = 'pending';

  return v_plan_id;
end;
$$;

revoke execute on function public.archive_active_payment_plan_for_submission(
  uuid, uuid
) from public;
grant execute on function public.archive_active_payment_plan_for_submission(
  uuid, uuid
) to authenticated;
