-- ============================================================================
-- Cycle 2 — T13: `payment_installments` privilege trigger
-- ----------------------------------------------------------------------------
-- Source spec (locked): docs/superpowers/specs/2026-08-10-payment-plan-create-hardening-design.md
-- Source plan: feature-work/payment-plan-past-paid/plan.md (T13)
--
-- Mirrors `trg_enforce_privileged_payment_plan_mutation` (migration
-- 20260727130000_harden_rpc_execution_boundaries.sql) for the
-- `payment_installments` table. Without it, an authenticated member-role
-- caller that has INSERT/UPDATE on installments via the existing
-- agency-scoped policy could mutate installments on a plan belonging to
-- ANOTHER agency by forging `payment_plan_id` — the agency_id filter
-- lives on `payment_plans`, not on `payment_installments`, so the
-- installments RLS check resolves correctly ONLY when the trigger
-- gates the row by the parent plan's agency.
--
-- The trigger is owner/admin only, matching the existing payment_plans
-- gate. It fires on INSERT and UPDATE (cycle 3 adds the `unmark`
-- UPDATE path, which depends on this gate being in place to fail-closed
-- against a non-owner/admin caller).
--
-- Idempotent: drop-if-exists + create-or-replace.
-- ============================================================================

create or replace function public.trg_enforce_privileged_payment_installment_mutation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_agency_id uuid;
begin
  -- The new row references its parent plan via payment_plan_id; that
  -- plan is what carries the agency_id, so the role gate must read
  -- the agency off the parent plan. Mirror the cycle 1
  -- `enforce_privileged_payment_plan_mutation` pattern.
  select agency_id into v_agency_id
  from public.payment_plans
  where id = new.payment_plan_id;

  -- The trigger must not block trusted server-side paths. When
  -- auth.uid() is null (migrations, jobs, service-role callers), the
  -- existing `enforce_privileged_payment_plan_mutation` convention is
  -- to allow the write and rely on the SECURITY DEFINER caller. The
  -- `payInstallment` / `archiveActivePaymentPlanForSubmission` paths
  -- run under the caller's session, so a non-owner/admin member will
  -- still be rejected.
  if auth.uid() is not null and not exists (
    select 1
    from public.agency_members
    where user_id = auth.uid()
      and agency_id = v_agency_id
      and role in ('owner', 'admin')
  ) then
    raise exception 'Not authorized to mutate payment installments' using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_privileged_payment_installment_mutation
  on public.payment_installments;
create trigger trg_enforce_privileged_payment_installment_mutation
  before insert or update on public.payment_installments
  for each row execute function public.trg_enforce_privileged_payment_installment_mutation();

revoke execute on function public.trg_enforce_privileged_payment_installment_mutation() from public;
