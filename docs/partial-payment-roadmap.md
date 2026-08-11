# Partial payments — roadmap (deferred)

**Status:** locked for cycle 3, deferred to a future cycle.
**Owner:** payments domain.
**Source spec:** [`docs/superpowers/specs/2026-08-10-payment-plan-create-hardening-design.md`](./superpowers/specs/2026-08-10-payment-plan-create-hardening-design.md)

## Decision

Cycle 3 locks the **binary-paid** invariant on `payment_installments`:

- A row is either `pending` (or `overdue`, `canceled`) **or** `paid`.
- `paid_at` carries the full value of the underlying installment
  (`amount_cents`); the `paid_amount_cents` column mirrors it
  one-for-one.
- The reversibility flow (`unmarkInstallmentAsPaid` / T25) toggles
  a paid row back to `pending` in a single transaction — there is no
  "partial-unmark" path.

Partial payments (a paid row whose `paid_amount_cents < amount_cents`)
are **explicitly out of scope** for cycle 3. The product surface accepts
a full payment only; the UI contract confirms this:

> "Nesta versão o registro é valor integral, data de hoje e o método do
> plano. Pagamentos parciais, outros métodos e data retroativa chegam
> em uma próxima versão."
> (text in `RegisterInstallmentPayment` confirm body)

## Why deferred

1. **Auditability.** The reversal flow threads the `[revertido ...]`
   audit row through `notes` with a single motive payload. A partial
   refund / partial payment would need a different audit envelope
   (carry the partial amount, the residual delta, the second
   operator's id, etc.) — design work that is not on the cycle 3
   ledger.
2. **Reversibility surface.** Cycle 3 ships a binary rollback. A
   partial-payment model would require either:
   - a third status (`partially_paid`) with bespoke transitions, or
   - a separate `payment_installment_payments` ledger table that
     sums to the installment's `amount_cents`.
   Both are non-trivial; both need their own design spec.
3. **Lock contract.** The locked spec for cycle 3 (sections 4.x of
   the hardening design) commits to the binary-paid invariant. Any
   future cycle that lifts the invariant will need its own design
   spec and a separate locking pass.

## What ships in cycle 3

- `markInstallmentPaidSchema` / `payInstallment` action — full
  payment only.
- `unmarkInstallmentPaidSchema` / `unmarkInstallmentAsPaidAction`
  (T25) — single-operator reversal with mandatory reason.
- The UI "Estornar pagamento" button in the schedule row (T27),
  rendered only for `status === 'paid'`.
- The created_by column (T26) is the audit ledger for future writes
  that explicitly self-attribute the operator.

## What does NOT ship in cycle 3

- Partial payments (split a paid row into two).
- Prepayments (apply a row toward a future installment).
- Retroactive date handling (the `paid_at` is locked to today's
  civil date in the UI).
- Variable `paid_method` per row (the row inherits the parent
  plan's `payment_method`).

## When this gets revisited

Revisit when any of the following becomes true:

- A merchant explicitly asks for partial-deposit handling.
- The product team decides to support pix-split (e.g. customer
  pays 70% upfront, 30% on delivery).
- The audit asks for a per-row cash-flow ledger distinct from
  the `paid_at` timestamp.

When that happens, open a new design spec under
`docs/superpowers/specs/` (the cycle 3 spot goes into the archive
once shipped) and re-derive the `payment_installments` invariant
list. The cycles 1–3 work lives in
`feature-work/payment-plan-past-paid/` (currently cycle 3 land).

## Cross-references

- `src/components/payments/register-installment-payment.tsx` — the
  confirm body's copy (`binário` / "integral" wording).
- `src/domains/payments/schemas/installment.ts` — the
  `markInstallmentPaidSchema` rejects a partial `paidAmountCents`
  via the `amount_cents` (`paidAmountCents` is not exposed in the
  schema for the operator surface).
- `src/domains/payments/repositories/payment-installments.ts` —
  `unmarkInstallmentAsPaid` flips a paid row back to pending in
  one transaction, the symmetric arm of the binary invariant.
- `supabase/migrations/20260810090000_payment_plan_db_invariants.sql`
  — `chk_paid_installment_complete` enforces the symmetric invariant
  (pending with all paid_* NULL OR paid with all paid_* NOT NULL).
- `supabase/migrations/20260810100009_unmark_installment_as_paid_rpc.sql`
  — the reversal RPC.
