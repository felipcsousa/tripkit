-- ============================================================================
-- Cycle 3 — T26: `payment_installments.created_by` attribution column
-- ----------------------------------------------------------------------------
-- Source spec (locked): docs/superpowers/specs/2026-08-10-payment-plan-create-hardening-design.md
-- Source plan: feature-work/payment-plan-past-paid/plan.md (T26)
--
-- Adds a nullable `created_by uuid` FK to `public.profiles(id)` on the
-- `payment_installments` table. The column is the canonical attribution
-- surface for who created the installment row (the audit-trail complement
-- to the cycle 1 RPC-level writes and the cycle 3 reversal `[revertido ...]`
-- notes row).
--
-- Backfill is intentionally NOT performed: the audit can't retroactively
-- attribute historical rows to a user (the architecture predates this
-- column). Legacy rows stay NULL; the cycle 3 design accepts that gap
-- and treats the `notes` audit row as the source of truth for
-- reversals.
--
-- The writers (`create_payment_plan_for_submission`, `unmark_installment_as_paid`,
-- `payInstallment`) keep their existing semantics — the column is empty
-- for those paths because the schema-level audit / notes row already
-- carries the attribution. The `created_by` column is the new ledger
-- for any future writes that explicitly populate it.
--
-- Idempotent: add column if not exists.
-- ============================================================================

alter table public.payment_installments
  add column if not exists created_by uuid references public.profiles(id);

-- Column is nullable by design: legacy rows stay NULL and the
-- audit-row path (notes) remains the source of truth for reversals.
-- No NOT NULL constraint is added in this migration.

-- Document the intent in the column comment so downstream consumers
-- know the attribution rules.
comment on column public.payment_installments.created_by is
  'User who created the installment row. Nullable for legacy rows; the audit notes row remains the source of truth for reversals.';

-- ============================================================================
-- Migration is committed only — `supabase db push` is NOT run by the agent.
-- L-PG (live-Postgres verification queue): assert that
--   1. The column exists on payment_installments.
--   2. It is nullable.
--   3. It references public.profiles(id) (the FK target is enforced
--      by the REFERENCES clause above).
-- ============================================================================
