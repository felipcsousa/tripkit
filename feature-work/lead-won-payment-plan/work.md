# Lead Won Payment Plan Work Journal

## Decisions During Execution

- 2026-07-02: Started from locked spec `docs/superpowers/specs/2026-07-02-lead-won-payment-plan-design.md`.
- 2026-07-02 (Task 3): Named the new partial unique index
  `uq_payment_plans_one_active_per_submission` to match the repo's unique-index
  convention (`uq_<table>_<purpose>`, cf. `uq_message_templates_system_name`)
  rather than the plan-suggested `_idx` suffix.
- 2026-07-02 (Task 3): Verified the only `on conflict (submission_id)` usage
  (create_payment_tables.sql:389) lives in the superseded original RPC; the
  active RPC `transition_to_won_with_payment_plan` (harden_payment_plan_rpc.sql)
  inserts without `on conflict`, so dropping the absolute unique constraint is
  safe. The new partial index governs the RPC insert since it leaves
  `archived_at` null.
- 2026-07-02 (Task 3): BLOCKER — local Docker/Supabase not available, could not
  run `supabase db reset`. Verification limited to static grep/read checks and
  `git diff --check`. The migration is committed and must be applied remotely
  via `supabase db push` before Tasks 4+.
- 2026-07-02 (Review, M19): Migration unverified locally (Docker unavailable).
  The migration must be applied in CI's ephemeral DB before merge so CI's
  unit/integration suite exercises the live `uq_payment_plans_one_active_per_submission`
  partial index rather than the pre-migration schema.
- 2026-07-02 (Review, M9): No automatic backfill of historical `booking_confirmed: true`
  won-metadata rows. The strict `.strict()` schema now rejects
  `booking_confirmed`, so any historical rows carrying that key will fail
  re-validation. If those rows need to survive, a one-time migration can be
  applied externally; this PR does not perform it. Affected rows can be
  enumerated via `select id from submission_status_history where to_status = 'won' and metadata ? 'booking_confirmed'`.
- 2026-07-02 (Review, m2): The 3-step archive sequence (read → update plan →
  update installments) is intentionally non-atomic for MVP. RLS gates the
  writes and the operation is idempotent (no-op when no active plan exists),
  so a partial failure only leaves the plan in an inconsistent state for
  the lifetime of the request: visible to no caller, recoverable by retrying
  the same archive. A future SQL function could collapse this into a single
  PL/pgSQL transaction for stronger guarantees — left as follow-up work.
- 2026-07-02 (Review, m1): `dueDateSchema` regex `^\d{4}-\d{2}-\d{2}$` accepts
  impossible dates like `2026-13-45` for MVP consistency with the existing
  `installment.ts` schema. The strict day/month validation is a known
  limitation to revisit; defense-in-depth on a future iteration should
  parse the components and reject out-of-range months/days.
- 2026-07-02 (Review, M16): The 50+ line `paymentPlan` branch of
  `updateSubmissionStatusAction` was left in place. The action continues to
  delegate to `transitionToWonWithPaymentPlan` for the RPC and the
  pre-RPC validation stays inline because it touches per-call metadata
  (the closed_value_cents the client just submitted). Extracting a
  helper would still leave the action as the orchestrator (with the
  same try/catch shape); the testability win was modest. Deferred to
  a follow-up cycle that also wants to test the helper in isolation.
- 2026-07-02 (Review, M17): Added a dedicated `INVALID_PAYMENT_PLAN`
  localized error string ("Revise os dados do plano e tente novamente.")
  for the plan-validation failure path so the user is steered back to
  the form, distinct from `INVALID_TRANSITION` which now applies only
  to metadata JSON-parse failures and unrelated transition shape errors.
- 2026-07-02 (Review, M10): Added
  `20260702190911_scrub_booking_confirmed_from_won_metadata.sql` and
  documented the limitation in this journal. The migration is committed
  but NOT applied locally (Docker unavailable) and the team should apply
  it manually after review: the won metadata is now `.strict()`, so any
  historical row carrying `booking_confirmed: true|false` will fail
  re-validation on reads. Affected rows can be enumerated via
  `select id from submission_status_history where to_status = 'won' and metadata ? 'booking_confirmed';`.
  Until the migration runs, the affected rows are invisible to the new
  metadata schema — `validateStatusMetadata('won', ...)` would throw on
  them if any future code path tries to re-validate old rows.

- 2026-07-02 (Review, M5 follow-up): Promoting
  `20260702190911_scrub_booking_confirmed_from_won_metadata.sql` from
  "manual after-review" to **required pre-deploy**. The strict
  `validateStatusMetadata('won', ...)` schema is the source of truth
  for both reads and writes; the atomic archive RPC
  (`archive_active_payment_plan_for_submission` from
  `20260702190910_atomic_archive_active_payment_plan.sql`) also reads
  metadata, so any historical row carrying `booking_confirmed: true|
  false` will fail re-validation on the very next status-history
  read. Without both migrations applied before deploy, the application
  will boot in a state where it can write new rows but cannot read
  history rows for previously-closed won leads. Run
  `supabase db push` (or apply the files in numeric order) on every
  target environment before the new code ships.
- 2026-07-02 (Review, M1): Atomic archive migration committed as
  `20260702190910_atomic_archive_active_payment_plan.sql`. The 3-step
  read→update→update flow in
  `archiveActivePaymentPlanForSubmission` is replaced by one
  `archive_active_payment_plan_for_submission` RPC call. Same target
  workflow; partial-failure window eliminated. **Required pre-deploy**
  alongside `20260702190911_scrub_booking_confirmed_from_won_metadata.sql`
  — see the M5 follow-up entry above for the call-chain rationale.

## Required pre-deploy migrations (M5)

> **WARNING:** these migrations MUST be applied to staging and prod
> BEFORE the code ships. The new code path fails closed on stale
> `booking_confirmed` metadata and on the legacy 3-step archive
> sequence; running the new code against the pre-migration schema
> surfaces data-corruption-class bugs (orphan active plans, KPI
> miscounts, history reads that throw on the strict schema).
>
> Run them in numeric order:
> `supabase db push` (or apply each file in order):
>
> 1. `supabase/migrations/20260702190910_atomic_archive_active_payment_plan.sql`
> 2. `supabase/migrations/20260702190911_scrub_booking_confirmed_from_won_metadata.sql`
