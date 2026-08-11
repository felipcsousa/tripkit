# Plan — Payment Plan Create Hardening (3 cycles)

Three cycles of the [locked design spec](../../../docs/superpowers/specs/2026-08-10-payment-plan-create-hardening-design.md). Cycle 1 (past-paid deposit + DB invariants + UI guards) is shipped; cycles 2 and 3 follow in the same feature-work directory because AGENTS.md says a single active cycle stays put until archived.

## Boundaries

- Working tree: `/Users/felipesousa/orca/workspaces/tripkit/fix-create-payment-plan` (branch `felipcsousa/fix-create-payment-plan`).
- No worktree for these cycles. Cycles run sequentially, one `task` agent per cycle, with verification per task.
- Each task ends with `npm run check` (lint, typecheck, tests) green and a single conventional-prefix commit series.
- `set -o pipefail` is **mandatory** before any `npm run check` / `vitest run` invocation. Bash otherwise returns `tail`'s zero status and reports a false pass when TypeScript fails.

## Status

- **Cycle 1** (T1–T12) — **shipped**. `npm run check` green: 307 files, 2791 tests, 0 failed, 0 skipped. Migrations committed only; no `supabase db push`.
- **Cycle 2** (T13–T24) — ownership, atomic revenue exit, history RLS — **starts now**.
- **Cycle 3** (T25–T36) — reversibility + model work — **starts after cycle 2 lands**.

## Cycle 1 — Past-paid deposit + DB invariants + UI guards (shipped)

The cycle-1 task list (T1–T12) and verification outcomes are preserved in `git log` (commit `1fa1ff4`, `8bfcede`, `cb59c12`, `bf412a2`, plus inter-task commits). The committed migrations are:

- `supabase/migrations/20260810090000_payment_plan_db_invariants.sql` — CHECKs on `payment_plans` + symmetric `chk_paid_installment_complete` + view overdue via SP TZ.
- `supabase/migrations/20260810090001_create_payment_plan_for_submission_v2.sql` — `create or replace` of the legacy RPC with strict calendar guards + SP civil-date comparisons.

The cycle-1 work journal lives in `git log` (with the dead-ends and refinements captured in commit messages). The remaining sections of this file are the upcoming cycle 2 and cycle 3 task groups.

## Task ordering — Cycle 2 (ownership + atomic revenue exit)

TDD red → green → refactor. Each task ends with the next test red.

### T13 — `payment_installments` privilege trigger

**Red:** textual contract test asserts the new trigger SQL exists, mirrors `trg_enforce_privileged_payment_plan_mutation`, and the function wiring raises `42501` for non-owner/admin callers.

**Green:** migration `20260810XXXX_priv_trigger_payment_installments.sql` adds:

- `create or replace function public.trg_enforce_privileged_payment_installment_mutation()` mirrors the payments trigger (owner/admin gate via `auth.uid()` role lookup).
- `create trigger trg_enforce_privileged_payment_installment_mutation before insert or update on public.payment_installments for each row execute function public.trg_enforce_privileged_payment_installment_mutation()`.
- Idempotent: drop-if-exists.

**Refactor:** reuse the existing `get_my_role()` / `get_my_agency_ids()` helpers; do not duplicate the role-check SQL.

**Verification:** textual contract test (`payment-plan-rls-triggers-sql.test.ts`) for the new trigger; migration committed only.

### T14 — `submission_status_history` RLS tightening

**Red:** textual contract test asserts (a) the `INSERT` policy requires role ∈ {owner, admin}, (b) the `metadata.closed_value_cents` payload must be a numeric string when the row's `to_status = 'won'` (the same key the `create_payment_plan_for_submission` RPC reads), (c) the `from_status` / `to_status` pair must be a valid pipeline transition (or null → new for the very first seed), (d) the `closed_value_cents` value must be ≤ `MAX_PAYMENT_CENTS` (the same `1e11` cap the schema enforces on `payment_plans.total_cents`).

**Green:** migration `20260810XXXX_tighten_submission_status_history_rls.sql`:

- Drops the open `Agency members can insert status history` policy.
- Replaces with a policy that is gated by an `is_privileged_submission_status_history_writer()` SECURITY DEFINER helper that the existing RPCs use anyway.
- Adds a CHECK constraint on `metadata->>'closed_value_cents'` (the **root** key, not `'fixed'->>'closed_value_cents'` — the create-plan RPC reads exactly that path; validating a different key leaves the forged plan-total source unchanged). The CHECK rejects rows where the key is present but:
  - not a numeric string (`!~ '^[0-9]+$'`), or
  - out of safe-bigint range (`> 9223372036854775807`), or
  - above the monetary cap (`> 100000000000`).
  The `(metadata->>'closed_value_cents')::bigint` cast in `create_payment_plan_for_submission` then sees a value the schema already vetted, removing the "raw Postgres `22P02`/`22003`" gap the audit flagged.
- Idempotent.

**Refactor:** keep the existing `to_status='new'` seed from `submit_public_interest` working — it bypasses the new policy via SECURITY DEFINER, so the anon flow stays intact. The `submit_public_interest` RPC writes `metadata = '{"fixed": {…}}'`, never `closed_value_cents`, so the new CHECK fires only on `won` rows.

**Verification:** textual contract test asserts the migration reads `metadata->>'closed_value_cents'` (root key, NOT `'fixed'->>'closed_value_cents'`); migration committed only.

### T15 — `transition_submission_status` rejects cross-tenant

**Red:** textual contract test asserts the existing `transition_submission_status` raises `42501` when the caller's agency membership does not include the submission's agency. The current function does not gate by agency at all (only by `auth.uid()`).

**Green:** migration `20260810XXXX_gate_transition_submission_status_by_agency.sql`:

- Adds an inner `if not exists (select 1 from public.agency_members where user_id = v_user_id and agency_id = v_agency_id)` check that raises `42501` for any caller outside the submission's agency.
- Idempotent (`create or replace function`).

**Refactor:** ensure the existing `p_user_id` impurity check stays untouched.

**Verification:** textual contract test; do not break the existing `actions-bulk.test.ts` cases.
### T16 — Atomic RPC `transition_out_of_revenue_with_archive`

**Red:** schema test for the new RPC `transition_out_of_revenue_with_submission_plan_archive(p_submission_id uuid, p_agency_id uuid, p_user_id uuid, p_to_status text, p_metadata jsonb)` returning a UUID plan id (or NULL if no active plan existed). The test asserts:

- Rejects `42501` for callers outside the agency.
- Rejects `P0001` for non-`won` source status (the only revenue status).
- Rejects `P0001` when `p_to_status` is not in the **allowed revenue-exit target set**:
  - `'lost'` (lead lost before contract finalised),
  - `'new'` (full reset, requires `p_metadata.reset_reason: text`,
    `p_metadata.acknowledged_by: uuid` and `p_metadata.acknowledged_at: timestamptz`).
  - `'negotiation'` (rollback to negotiation — the planned reason for
    this RPC).
  - Anything else is rejected with `P0001` and an explicit error
    message `target_status must be one of lost|new|negotiation`.
- Rejects when an active plan exists and `p_metadata.archive_intent: true` is missing.
- On success: locks `trip_submissions` AND `payment_plans` for the active plan, mutates `status` to `p_to_status`, writes the history row, archives the plan, and cancels the plan's `pending` installments.

**Green:** migration `20260810XXXX_transition_out_of_revenue_with_archive.sql` creates the new SECURITY DEFINER function. The allowed targets are **closed** by the function — there is no `p_to_status: text` SQL injection vector because the function rejects everything outside `{lost, new, negotiation}` with `P0001` before the write.

**Refactor:** reuse `agency_members` membership check; reuse `selectSubmissionContext` pattern; the `p_metadata`'s `closed_value_cents` (when `p_to_status='won'` re-transition — actually not allowed here, see T19) is validated by the cycle-1 CHECK on `submission_status_history`.

**Verification:** textual contract test asserts the migration reads `p_to_status` and rejects anything outside the closed set; the live-Postgres assertion is tracked in `L-PG`.

### T17 — Revoke the legacy `transition_submission_status` for revenue exits

**Red:** migration-driven textual contract asserting a new validation in `transition_submission_status` raises `P0001` when the source status is `won` AND the target status is in `{lost, new, negotiation}` (the revenue-exit targets). The function must NOT proceed, regardless of whether an active plan exists. The only path forward is `transition_out_of_revenue_with_archive` (T16).

**Green:** migration `20260810XXXX_revoke_revenue_exits_in_legacy_rpc.sql`:

- Adds a check at the top of `transition_submission_status` that runs when the source status is `won` AND the target status is in `{lost, new, negotiation}`. Raises `P0001` with a stable error message `'use transition_out_of_revenue_with_archive for revenue exits'`.
- The legacy function remains callable for non-revenue exits (entering `won`, returning to `negotiation`, etc.) — the audit blast radius is the revenue-exit path only.
- Non-`won` source statuses are unaffected.
- Idempotent.

**Refactor:** none.

**Verification:** textual contract test; the legacy path's repository tests still pass for non-revenue transitions; the legacy `won → won` loophole is closed by T19 separately.

### T18 — Lead repository action calls the new RPC, no legacy fallback

**Red:** add a test in `src/domains/leads/__tests__/actions-bulk.test.ts` (or `actions.test.ts`) asserting that `updateSubmissionStatusAction` calls the new `transition_out_of_revenue_with_archive` when the source is `won` and the target is in `{lost, new, negotiation}`. Add a sister test asserting the legacy `transition_submission_status` is **never** called for these targets (the T17 migration would reject the call anyway, but the JS-side path must not even attempt it).

**Green:** add `transitionOutOfRevenueWithArchive` to `src/domains/payments/server.ts` (re-export) and wire it into `leads/actions.ts`. The `prepareRevenueExit` returns an `archiveAfter: { callAtomicRevenueExit: true }` token when a plan exists; the action calls the new RPC and treats the response as final. The `archiveAfterRevenueExit` path is **removed** from the code path (not deprecated) for revenue exits — there is no fallback by design (T17 makes the legacy path impossible).

**Refactor:** preserve `archiveAfterRevenueExit` only for the non-revenue case (e.g. an admin manually archiving a plan after a revenue exit that happened via the legacy RPC before T17 was applied). The non-revenue case is rare and the operator can still hit `/receivables` to archive.

**Verification:** `npm run test src/domains/leads`.

### T19 — `transition_to_won_with_payment_plan` rejects already-won unconditionally

**Red:** two migration-driven textual contract tests:

- When `current_status = 'won'` and `p_metadata->>'closed_value_cents'` is **present** (e.g. `{"closed_value_cents": 500000}`), the RPC raises `P0001` with the message `submission is already won; use create_payment_plan_for_submission`.
- When `current_status = 'won'` and `p_metadata` is missing `closed_value_cents` (or is null), the RPC raises `P0001` with the same message.

Both inputs reach the same `already won` outcome. The legitimate path for an already-won lead to acquire a plan is `create_payment_plan_for_submission` (T16 cycle 1 + v2 migration), which already validates through a different route. The legacy `transition_to_won_with_payment_plan` RPC must not write a `won → won` history row under any input.

**Green:** migration `20260810XXXX_reject_already_won_in_transition_rpc.sql`:

- Replaces the existing `if v_current_status is distinct from 'won'` check with `if v_current_status = 'won'` → `raise exception 'submission is already won; use create_payment_plan_for_submission' using errcode = 'P0001'`.
- The `create_payment_plan_for_submission` RPC remains the only path for an already-won lead to acquire a plan; the create-later path stays untouched.
- Idempotent.

**Refactor:** keep the error message stable across re-deploys so the action's `toActionError` mapping stays correct.

**Verification:** textual contract test asserts the migration raises `P0001` for `current_status = 'won'` **regardless** of `p_metadata` content; ensure the existing `transition-to-won.test.ts` cases (which submit `won` from a non-`won` source) keep passing.

### T19a — Port v2 hardening to `transition_to_won_with_payment_plan`

**Red:** textual contract test asserts the per-element guards from `create_payment_plan_for_submission` v2 (migration `20260810090001_*`) are present in the legacy `transition_to_won_with_payment_plan` body:

1. Cardinality: `jsonb_array_length(p_installments) = v_installment_count` (P0001 if mismatch).
2. Per-element shape: `jsonb_typeof(elem) = 'object'`, `position` is a positive integer, `dueDate` matches `^\d{4}-\d{2}-\d{2}$` AND a real calendar date (round-trip via `to_char(to_date(...))`), `amountCents` is a positive integer.
3. Per-element `paidAt` guards (the migration may or may not accept `paidAt` here — both should be rejected or sanitized; the contract is "no unvalidated installment lands on the table").
4. Sequence: `position` is sequential (1, 2, 3, …, `v_installment_count`).

**Green:** migration `20260810100007_port_v2_hardening_to_transition_to_won_rpc.sql`:

- `create or replace function public.transition_to_won_with_payment_plan(...)` copies the hardened body from T19 (which already includes T19's already-won gate) **and** adds the per-element validation loop adapted from `create_payment_plan_for_submission` v2 (`20260810090001_*` lines 245-307).
- The contract is the v2 contract: cardinality, sequence, element shape, strict calendar, safe numeric. The T19's already-won gate stays.
- The INSERT loop is updated to use the per-element validation (e.g. element-shape casts inside the loop instead of the bare `::int`/`::date`/`::bigint` casts that pass invalid values).
- Idempotent.

The standalone migration is necessary because T19 already merged the hardened body; porting in-place would require rewriting T19's body. T19a is the parity-preneur for the audit's RPC-asymmetry finding (audit 1.5).

**Refactor:** extract the per-element loop into a stable SQL helper `public.validate_payment_installments_for_takeover(p_installments jsonb, v_installment_count int)` so the v2 RPC and this legacy RPC share the same validation surface. The helper is `create or replace function` and idempotent.

**Verification:** textual contract test asserts the migration contains the four guards above; the existing `transition-to-won.test.ts` cases (which already submit valid installments) keep passing.

### T20 — Plan-form cache invalidation parity

**Green:** append a `## Cycle 2` section to `work.md` listing the new migrations and their apply order.

**Refactor:** keep the cycle-1 section untouched.

**Verification:** `work.md` is committed (no automation).

### T22 — Cycle 2 verification pass

`npm run check` (lint + typecheck + tests). All green with `set -o pipefail`.

### T23 — Cycle 2 review (quality + spec conformance)

A reviewer agent examines the cycle 2 diff:

- **Quality**: lint, typecheck, test coverage gaps, missing edge cases, error message parity, error sanitization in `toActionError`.
- **Spec conformance**: every item in the [locked spec cycle-2 section](../../../docs/superpowers/specs/2026-08-10-payment-plan-create-hardening-design.md) is implemented; the cross-tenant attack surface (AT1–AT9 in the audit) is closed; `chk_paid_installment_complete` symmetric invariant is preserved.

Returns a markdown report. The orchestrator applies the Critical/High findings before moving to cycle 3.

### T24 — Cycle 2 archive preview

The orchestrator runs `git log` and confirms the cycle-2 commit series is PR-able. Archives happen on the outer merge.

## Task ordering — Cycle 3 (reversibility + model work)

### T25 — `unmarkInstallmentAsPaid` Server Action + RPC

**Red:** add a schema test for `unmarkInstallmentPaidInputSchema` (installmentId, reason?). Add a server-action test for `unmarkInstallmentAsPaidAction` returning `{ installmentId }`. The action must require owner/admin (consistent with `payInstallment`).

**Green:**

- `src/domains/payments/schemas/installment.ts` adds `unmarkInstallmentPaidSchema` with `installmentId` (uuid), `reason` (string, max 2000).
- `src/domains/payments/repositories/payment-installments.ts` adds `unmarkInstallmentAsPaid({ installmentId, agencyId, reason })` that:
  - Reads the installment + parent plan with agency + active gate (mirror of `updateInstallmentAsPaid`).
  - Updates `status='pending'`, **nulls** `paid_at`, `paid_method`, `paid_amount_cents`, `receipt_url`, and prepends the reason to `notes` (format: `[revertido YYYY-MM-DD por user X — motivo: REASON]`).
  - The DB CHECK `chk_paid_installment_complete` accepts the new row because the symmetric arm covers `pending` with all metadata null.
- Adds a new RPC `unmark_installment_as_paid(p_installment_id uuid, p_agency_id uuid, p_reason text)` for SECURITY DEFINER atomicity.
- `src/domains/payments/actions.ts` adds `unmarkInstallmentAsPaidAction`.

**Refactor:** reuse the existing `agencyId` + `archived_at` filter.

**Verification:** `npm run test src/domains/payments`.

### T26 — `payment_installments.created_by` column

**Red:** migration-driven textual contract asserting the new nullable column `created_by uuid references public.profiles(id)` exists on `payment_installments`, and the existing `payInstallment` + `unmarkInstallmentAsPaid` + `create_payment_plan_for_submission` paths populate it.

**Green:** migration `20260810XXXX_payment_installments_created_by.sql`:

- `alter table public.payment_installments add column if not exists created_by uuid references public.profiles(id)`.
- Backfill is **not** safe — the audit can't retroactively attribute historical rows. Leave NULL for legacy rows.
- The new `create_payment_plan_for_submission` v3 RPC writes `created_by = auth.uid()` per row.
- `unmark_installment_as_paid` and `payInstallment` keep the existing column null (audit row in `notes` is the attribution).

**Refactor:** add a trigger or `before insert` hook so the column is always populated on new writes.

**Verification:** textual contract test; the live-Postgres assertion is tracked in `L-PG`.

### T27 — UI "Estornar pagamento" button

**Red:** `register-installment-payment.test.tsx` test asserts the reversal button is present on the `paid` row only, and the confirmation dialog carries the motivation copy.

**Green:** `src/components/payments/register-installment-payment.tsx` adds an "Estornar" button that opens a `ResponsiveConfirm` with the reason textarea. The submit handler calls `unmarkInstallmentAsPaidAction`.

**Refactor:** preserve the existing `Marcar` flow unchanged.

**Verification:** `npm run test src/components/payments`.

### T28 — Reversible audit log

**Red:** `payment_installments.notes` schema test asserts the format `[revertido DATE por user X — motivo: REASON]` is prepended on reversal.

**Green:** the repository helper in T25 already writes the audit row.

**Refactor:** use a stable format that other pieces of the system can parse (kept as a human-readable prefix for now; JSON envelope deferred).

**Verification:** `npm run test src/domains/payments`.

### T29 — Documentation: `payment_installments` lifetime

**Red:** docs section under `docs/` documenting the partial-payment and reversal decision. The audit flagged L4 as a roadmap decision. The spec locks the binary-paid invariant for cycle 3; the section must document the deferred roadmap.

**Green:** add `docs/adr/` (or `docs/research/`) entry explaining the choice. Cite the design spec.

**Refactor:** commit to the locked spec; do not allow partial payments in cycle 3.

**Verification:** the docs file is committed.

### T30 — `unmarkInstallmentAsPaid` privilege trigger

**Red:** textual contract test asserting the trigger covers `payment_installments` UPDATE.

**Green:** migration `20260810XXXX_priv_trigger_payment_installments_unmark.sql`:

- Ensure the existing `trg_enforce_privileged_payment_installment_mutation` from T13 also covers `UPDATE` (already does, but the contract test confirms it).
- Document the gate in the migration comments.

**Refactor:** none.

**Verification:** textual contract test.

### T31 — `work.md` cycle-3 entry

**Red:** `work.md` updated with cycle-3 decisions and migrations.

**Green:** append `## Cycle 3` section.

**Refactor:** keep prior cycles untouched.

**Verification:** `work.md` is committed.

### T32 — Cycle 3 verification pass

`npm run check` (lint + typecheck + tests). All green with `set -o pipefail`.

### T33 — Cycle 3 review (quality + spec conformance)

Same dual-reviewer pattern as cycle 2. The reviewers inspect:

- **Quality**: lint, typecheck, missing edge cases (installment already canceled, plan archived, reason with whitespace at boundary).
- **Spec conformance**: every item in the [locked spec cycle-3 section](../../../docs/superpowers/specs/2026-08-10-payment-plan-create-hardening-design.md) is implemented; the `created_by` backfill gap is documented; the partial-payment roadmap is recorded.

### T34 — Cycles 2 + 3 cross-review

A reviewer agent reads the **full** diff (cycles 1–3) and reports:

- Cross-cycle drift (e.g. the `chk_paid_installment_complete` symmetric invariant still holds through the cycle 3 changes).
- Migration order dependencies (any cycle 3 migration that depends on a cycle 2 trigger).
- New audit findings to surface as TODO entries.

### T35 — Final archive

The orchestrator runs `git log` across cycles 1–3, confirms the commit series is PR-able, and writes a final summary into `work.md` that the team can paste into the PR body.

### T36 — Handoff

The orchestrator hands back to the user with:

- Total commit count and a one-line commit summary.
- The full final `npm run check` output (with `set -o pipefail`).
- The cycle 2 + cycle 3 reviewer reports.
- The list of remaining TODO entries (`L-PG`, `L-AGENCY-PARITY-TEST`, `L-SCHEMA-CHANGE`, etc.).

## Definition of Done (across all cycles)

- All 36 tasks green.
- Three `npm run check` slices (one per cycle) — each green with `set -o pipefail`.
- Three conventional-prefix commit series (one per cycle).
- Work journal `work.md` includes non-obvious decisions and dead-ends for each cycle.
- No `supabase db push` invocation. Migrations committed only.
- No new commit modifies `docs/superpowers/specs/2026-08-10-payment-plan-create-hardening-design.md` or `CURRENT.md` from a subagent.
