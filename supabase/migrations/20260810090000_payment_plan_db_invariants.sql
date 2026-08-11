-- ============================================================================
-- Cycle 1 — DB invariants for payment_plans + payment_installments + view TZ
-- ----------------------------------------------------------------------------
-- Source spec (locked): docs/superpowers/specs/2026-08-10-payment-plan-create-hardening-design.md
-- Source plan: feature-work/payment-plan-past-paid/plan.md (T1)
--
-- Hardens the database against bad client writes by layering CHECKs on top of
-- the application-side Zod schemas. The application layer is the first line of
-- defense (defense-in-depth from the user-facing surface), but CHECKs catch any
-- non-JS caller (psql, future RPC, data import script) and prevent a future
-- schema relaxation from accidentally shipping a wider surface.
--
-- All constraints are idempotent (drop constraint if exists then add).
-- The view is `create or replace` so the migration can be re-run.
--
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. payment_plans CHECKs
-- ----------------------------------------------------------------------------

-- Total cannot exceed the application-side MAX_PAYMENT_CENTS cap (R$ 1B = 1e11
-- cents). The application layer already rejects this via Zod's `.max(...)`,
-- but a future RPC or psql caller must not be able to insert a wider total.
alter table public.payment_plans
  drop constraint if exists chk_payment_plans_total_cents_max,
  add constraint chk_payment_plans_total_cents_max
    check (total_cents <= 100000000000);

-- Deposit cannot exceed total (the "Entrada não pode exceder o valor total."
-- rule from `applyPaymentPlanCrossFieldRules`). The existing table CHECK
-- (`installment_count = 1 or deposit_cents < total_cents`) covers this for
-- the multi-installment case but does not block `deposit_cents = total_cents`
-- with `installment_count = 1` from being inserted via a non-JS path that
-- bypasses the cross-field rule. This CHECK closes that gap.
alter table public.payment_plans
  drop constraint if exists chk_payment_plans_deposit_le_total,
  add constraint chk_payment_plans_deposit_le_total
    check (deposit_cents <= total_cents);

-- Installment count must be in [1, 360]. The application layer rejects this
-- range, but the DB schema only had `installment_count >= 1`. Capping the
-- upper bound at 360 mirrors the Zod `.max(360)` rule and keeps the index on
-- `position` (unique per plan) bounded so a future 10_000-installment bug
-- cannot blow up the index.
alter table public.payment_plans
  drop constraint if exists chk_payment_plans_installment_count_range,
  add constraint chk_payment_plans_installment_count_range
    check (installment_count between 1 and 360);

-- Notes length cap (2000 chars). The Zod schema enforces this on the form
-- payload; the DB needs the same ceiling so a bulk-imported 1MB note cannot
-- land on the table.
alter table public.payment_plans
  drop constraint if exists chk_payment_plans_notes_max_len,
  add constraint chk_payment_plans_notes_max_len
    check (notes is null or char_length(notes) <= 2000);

-- ----------------------------------------------------------------------------
-- 2. payment_installments CHECKs
-- ----------------------------------------------------------------------------
-- A `paid` installment MUST carry the FULL payment metadata atomically:
--   paid_at, paid_method, paid_amount_cents = amount_cents. The original
--   draft only required `paid_amount_cents > 0`, which let a R$0,01
--   payment mark a R$10.000 installment paid — the exact gap the audit
--   flagged (audit's "1.8" issue). The app model is binary (full payment
--   only, see `payment-plans.ts:56-63`: "MVP: paid amount == installment
--   amount"), so the CHECK must enforce equality.
--
-- Symmetric guard: a non-paid row (pending or canceled) MUST NOT carry
-- payment metadata. This is the precondition cycle 3 needs for the
-- `paid → pending` reversal: the cancellation writes only `status='canceled'`
-- and the existing payment metadata is fully nulled, so an audit SELECT
-- can distinguish "never paid" from "paid then canceled" without ambiguity.
--
-- The current `payInstallment` and `archive_active_payment_plan_for_submission`
-- paths already satisfy the constraint; the CHECK is defense-in-depth
-- against direct writes / future bugs.
alter table public.payment_installments
  drop constraint if exists chk_paid_installment_complete,
  add constraint chk_paid_installment_complete
    check (
      (
        status = 'paid'
        and paid_at is not null
        and paid_method is not null
        and paid_amount_cents is not null
        and paid_amount_cents > 0
        and paid_amount_cents = amount_cents
      )
      or (
        status in ('pending', 'canceled')
        and paid_at is null
        and paid_method is null
        and paid_amount_cents is null
        and receipt_url is null
      )
    );

-- ----------------------------------------------------------------------------
-- 3. payment_installments_with_status view — overdue uses APP_TIME_ZONE
-- ----------------------------------------------------------------------------
-- The original view used `current_date` (server's session timezone) which
-- means a Postgres session in UTC can roll an installment dated 2026-08-10
-- to "overdue" at 21:00 São Paulo time even though the user still has the
-- calendar day to pay. Pin the overdue boundary to America/Sao_Paulo so the
-- UI's "overdue" matches the operator's wall clock.
--
-- Security: keeps `security_invoker = on` so RLS still applies to the view
-- (no separate policies needed) — operators only see their agency's rows.
create or replace view public.payment_installments_with_status
  with (security_invoker = on) as
select
  i.*,
  case
    when i.status = 'pending'
         and i.due_date < (now() at time zone 'America/Sao_Paulo')::date
      then 'overdue'::text
    else i.status::text
  end as effective_status
from public.payment_installments i;

-- View grants unchanged from migration 20260618100000 (revoke from public,
-- grant to authenticated). Re-issued here so the migration is self-contained.
revoke select on public.payment_installments_with_status from public;
grant select on public.payment_installments_with_status to authenticated;

-- ============================================================================
-- Verification note (per AGENTS.md and the cycle 1 plan):
--   - This migration is committed only; the agent does NOT run
--     `supabase db push`.
--   - The CHECKs above are the single source of truth for these invariants
--     in the database layer. The JS-side Zod schemas mirror them, so an
--     INSERT that violates a CHECK should never reach the table from the
--     application surface.
-- ============================================================================
