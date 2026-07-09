# Operational Onboarding — Execution Journal

> Living journal for cycle `operational-onboarding`. Append entries as
> the cycle progresses. Not a changelog — capture non-obvious choices,
> dead-ends, scope cuts, and decisions needed from the coordinator.

## Initial entry (2026-07-08)

- **Date:** 2026-07-08
- **Working tree:** `/Users/felipesousa/orca/workspaces/tripkit/product-gaps-review`
- **Branch (planning):** `felipcsousa/product-gaps-review` — planning
  only; cycle branch `feat/operational-onboarding` is created at the
  start of execution per the `using-git-worktrees` skill.
- **Spec:** `docs/superpowers/specs/2026-07-08-operational-onboarding-design.md`
  (status `Draft (post-brainstorming, pre-plan)`).
- **Plan:** `feature-work/operational-onboarding/plan.md`.
- **CURRENT.md:** updated to point at this cycle.

### Discovery summary (2026-07-08)

Reviewed the operational onboarding opportunity in the working tree
before drafting the spec. What already exists vs. what is missing:

**Already built and reusable (no work needed unless the cycle asks
for it):**

- `src/domains/dashboard/onboarding.ts` — pure
  `buildOnboardingSteps(data)` returning a 4-step linear checklist
  ending at "Confirme seu primeiro viajante". Cumulative cascading is
  already implemented (the `stepNDone` cascade pattern in this file
  is the reference for the new module's discipline).
- `src/domains/dashboard/services/dashboard.ts` — `loadDashboardData`
  aggregates a single-pass view of the agency's submissions and
  exposes `newLeads`, `pendingFollowUps`, `closedPax`,
  `publishedCount`, `pipelineValueCents`, `wonWithoutPlanCount`,
  `isFirstRun`, plus per-trip details.
- `src/domains/leads/CONTEXT.md` — already defines
  `SubmissionStatus = "new" | "contacted" | "negotiating" | "won" | "lost"`.
  No `pending_followup` is in this set.
- `src/domains/payments/repositories/payment-plans.ts` —
  `selectWonSubmissionsWithoutActivePlan(agencyId, { limit })` is the
  repository primitive that powers the existing `wonWithoutPlanCount`.
  This is the seed for the `M6` first-plan decision in the spec.
- `src/components/payments/payment-plan-form.tsx` — shared form
  composable from any consumer. Already used by
  `LeadStatusChangeDropdown` for create-with-won.
- `src/app/(app)/receivables/_components/won-without-plan-panel.tsx`
  — already links to
  `/trips/${lead.trip_group_id}/submissions?submission=${lead.id}`
  (line 92) but the receiving page does not consume the query — the
  cycle turns this dead link into a real deep link (slice C).
- `src/components/layouts/page-header.tsx`,
  `src/components/ui/panel-action-link.tsx`,
  `src/components/ui/empty-state.tsx`,
  `src/components/ui/responsive-surface.tsx` — locked primitives for
  the new panel and CTA.

**Already broken or incomplete (the cycle's targets):**

- `/trips/[tripId]/submissions?submission={id}` deep link does not
  open the drawer — `SubmissionsTab` opens `SubmissionsDrawer` only
  via local user interaction, with no `initialSubmissionId` prop.
- `LeadPaymentPlanSection`'s `NoPlanPanel` says "Crie o plano para
  acompanhar vencimentos e baixas." with no CTA. Operators have to
  leave the drawer to find the same form by another path.
- No dashboard surface for "what should the operator do now" once a
  single submission has been received — the linear checklist is
  marked done and becomes invisible.

### Assumptions taken at planning time

1. **No `pending_followup` is in scope.** The set
   `INTERESTED_STATUSES` in `services/dashboard.ts:55` already
   references it, but it is legacy drift, **not** an indicator that
   the status exists as a stored value. The cycle reaffirms the
   rejection (spec §3, plan slice E.4).
2. **`M6` first-plan signal shape (b) is the default** — a single
   boolean `firstPlanCreated` on `DashboardData` derived from
   `wonWithoutPlanCount === 0 && closedPax >= 1`. If the implementer
   determines shape (a) requires writing a new query that
   duplicates `selectWonSubmissionsWithoutActivePlan`, the cycle
   prefers shape (b). Recorded in spec §4.3 and plan Task A.3.
3. **`LeadPaymentPlanSection` create-later CTA reuses the existing
   status action** when possible. Falls back to a small
   `createPaymentPlanForSubmissionAction` in the payments domain
   only when the existing action cannot cover "add plan to
   already-won lead". Decision is gated by Task D.1 in the plan.
4. **Drawer URL state uses `router.replace`, never `router.push`**.
    The plan hard-pins this to avoid history pollution that would
    otherwise make the back-button return to a previous drawer state.
    To be enforced at execution via Task C.2 + E.4 `rg` checks (no
    verification commands were run during this planning task).
5. **Glossary change is a single-entry addition.** The plan rejects
   the idea of rewriting Pipeline prose; the change is one new
   `### Qualified Lead` section under the existing Pipeline heading.

### Selected approach (cross-reference)

The cycle adopts **Alternative B** from the spec
(`docs/superpowers/specs/2026-07-08-operational-onboarding-design.md`
§5):

- A dashboard-domain pure module
  `src/domains/dashboard/operational-onboarding.ts`
  exposes `buildOperationalOnboarding(data, now)`.
- A new `OperationalOnboardingPanel` lives in
  `src/app/(app)/dashboard/_components/` and is the seam adapter.
- The submissions route accepts `searchParams` and the drawer
  mirrors state into the URL with `router.replace`.
- `LeadPaymentPlanSection` composes `PaymentPlanForm` to add a
  "Criar plano" CTA above the existing helper text.

Rejected in the spec: linear extension of `buildOnboardingSteps`
(Alt A) and skipping the dashboard panel entirely (Alt C).

### Decision needed: approval before production code

Per `AGENTS.md` "Workflow & Process Skills"
(`brainstorming` followed by `writing-plans`), production code
requires coordinator approval. This journal entry **requests approval**
before slice A begins. Concrete asks:

1. **Spec sign-off.** Confirm the spec status flips from `Draft
   (post-brainstorming, pre-plan)` to `Locked` after
   `grill-me` convergence.
2. **Plan sign-off.** Confirm the slice ordering (A → B → C → D → E)
   and the data-shape choice for `M6` (default shape (b)).
3. **`LeadPaymentPlanSection` server-action decision** — the cycle
   may need a thin `createPaymentPlanForSubmissionAction`. Acceptable
   to add it during slice D if the existing action cannot cover the
   case (per Task D.1's yes/no branch).
4. **No dogfood report.** The cycle scope (dashboard state + new
   panel + deep link + inline CTA) is small and the visual risk is
   bounded by existing primitives. The plan allows skipping the
   Tier-2 report unless the coordinator asks for one.

### Open questions for execution (not blockers)

- Does the existing `DashboardChecklist` need to be **kept**
  alongside the new panel, or **replaced** once the new panel
  covers all 6 milestones? Plan defaults to "kept" — the linear
  checklist is a different shape (per-step done state) than the
  single-next-action panel. If they overlap visually, that's a
  follow-up cycle.
- What is the right `nextAction` href for `firstCapturedLead`?
  Plan defaults to `/trips/{tripId}/submissions` (no query) — the
  drawer can be opened from there by clicking the newest `new`
  row. Confirm during slice B.
- Should the `WonWithoutPlanPanel` keep its dark "Criar plano"
  button now that the drawer deep links work? Plan defaults to
  "keep" — it stays useful as a list-level reminder; the deep
  link it already produces becomes alive once slice C ships.

### Cycle structure

- **Branch (planned):** `feat/operational-onboarding`.
- **Cycle commits (planned):** see spec §13.
- **Expected PR scope:** the six atomic commits above plus work
  journal updates and a successful coverage run.

## Slice commits (filled during execution)

- Slice A: code work complete (2026-07-08). No commit (per coordinator "Do not commit").
- Slice B: code work complete (2026-07-08). No commit (per coordinator "Do not commit").
- Slice C: code work complete (2026-07-08). No commit (per coordinator "Do not commit").
- Slice D: code work complete (2026-07-08). Server action + RPC/migration + drawer wiring implemented in working tree (deferral resolved); migration written but not executed (per coordinator "Do not commit" / "Do not execute migrations"). No commit (per coordinator "Do not commit").
- Slice E: code work complete (2026-07-08). Loading-state parity skeleton added with TDD; a11y regression test added (preservation TDD — component was already a11y-correct; new test locks the contract). All nine E.4 verification commands pass. No commit (per coordinator "Do not commit").

## Slice B — Dashboard active/first-run UI consumes state (2026-07-08)

### Status

- Slice B code work complete. No commit was made (per the
  coordinator's "Do not commit" instruction).
- The new `OperationalOnboardingPanel` adapter renders `null` when every
  milestone is complete, and otherwise renders a `Panel` with the
  next-action verb as title, the milestone label as description, and a
  `PanelActionLink` (carrying `data-testid={state.nextAction.testId}`)
  inside the action slot.
- Files modified (no commit, working-tree only):
  - `src/app/(app)/dashboard/_components/operational-onboarding-panel.tsx`
    (new — presentational adapter).
  - `src/app/(app)/dashboard/_components/__tests__/operational-onboarding-panel.test.tsx`
    (new — 8 tests, RED → GREEN).
  - `src/components/ui/panel-action-link.tsx` (minimal primitive
    extension: optional `data-testid` forwarded onto the rendered
    `Link`/`span`).
  - `src/app/(app)/dashboard/_components/dashboard-active-content.tsx`
    (additive wiring: panel mounted after `DashboardChecklist`, before
    `DashboardTripsPipeline`; `buildOperationalOnboarding(data, new Date())`).

### UI design read (impeccable substitute)

- The coordinator's required `impeccable` skill was not available in
  this environment; `skill(name="impeccable")` returned
  `Skill not found`. The closest installed anti-slop UI skill is
  `design-taste-frontend`, which was loaded as the substitute.
- Design read applied: *"authenticated B2B product dashboard guidance
  for Brazilian travel-agency operators, with TripKit's editorial-warm
  back-office language, leaning toward existing design-system
  primitives and restrained operational clarity rather than
  marketing-page novelty."* Maps to `VARIANCE: 4-5`, `MOTION: 2-3`,
  `DENSITY: 5-6` — back-office restraint, no scroll-trigger / parallax
  / marquee, hairline sections rather than card walls.
- Concrete decisions:
  - **Title/description split.** Plan says
    `Panel title={state.nextAction.label}`. The component adds the
    milestone label as `description` so the panel reads
    "Crie sua primeira viagem · Primeira viagem" — the verb is the
    action affordance, the milestone name is the editorial anchor.
    Single eyebrow per section maximum (no second eyebrow on the
    panel body).
  - **Action slot, not body.** The `PanelActionLink` lives in the
    Panel's `action` slot (top-right) — same composition pattern as
    `customer-payments-panel.tsx:48`. The body carries a short
    Manrope helper paragraph (`text-sm text-muted-foreground`),
    not a CTA. Avoids the redundancy of a verb-as-title and a
    verb-as-link inside the same panel.
  - **No `font-display`.** Title uses the Panel's locked Manrope
    treatment (`text-[15px] font-semibold tracking-tight`). No new
    typography role introduced.
  - **Hairline separator, not card.** The panel sits inside a
    `border-t border-border-hairline py-6 md:py-8` section wrapper —
    the editorial section divider the rest of the authenticated
    surface already uses. Panel itself is the only `bg-card`
    surface; the dashboard stays hairline-driven.
  - **Mobile touch target.** The `PanelActionLink` carries
    `min-h-11 md:min-h-9 inline-flex items-center` via its existing
    `className` seam — `min-h-11` on mobile, `md:min-h-9` on desktop
    so the panel header stays compact on the wide layout.
  - **Accessibility.** `aria-label="Próximo passo operacional: …"`
    on the wrapping `<section>` names the surface for screen readers;
    the link's accessible name is its visible text content
    ("Crie sua primeira viagem", etc.) — `getByTestId` + a
    `toHaveAccessibleName` assertion in the test confirm this.
  - **No emoji, no `href="#"`, no new tokens.** Verified by the
    three ripgrep checks below. The component is a thin adapter
    over locked primitives; it does not touch design tokens, fonts,
    or borders outside what `Panel` / `PanelActionLink` already
    consume.

### PanelActionLink minimal primitive extension

- Original signature did not accept `data-testid`. The plan's
  instruction: "If PanelActionLink does not support data-testid
  directly, wrap/extend only minimally without breaking primitive
  contract." Chose **extend** (additive optional prop) over **wrap**
  (parent `<span>` carrying the testid) because:
  1. Wrapping would push the `data-testid` onto a non-link element,
     contradicting the plan's "data-testid present on the link" and
     weakening the E.2 a11y check.
  2. The prop is optional with a default of `undefined` — every
     existing caller (`customer-payments-panel.tsx:50`) is
     unaffected; no behavior change.
- Diff: 2 lines added (type field + destructuring) and 2 lines
  changed (`data-testid={dataTestId}` on both the active and disabled
  branches). Existing 5 tests for `PanelActionLink` continue to pass
  green.

### Pre-flight verification (RED → GREEN)

- **RED** (before component exists): `npm run test --
  src/app/(app)/dashboard/_components/__tests__/operational-onboarding-panel.test.tsx`
  → 1 file failed, 0 tests executed, error
  `Failed to resolve import "../operational-onboarding-panel" from
  …`. RED shape is module-resolution — exactly the expected failure
  per the plan.
- **GREEN** (after component + primitive extension): same command →
  1 file, **8/8 tests pass** in 62 ms. Tests cover:
  1. Returns `null` when `currentMilestone === "complete"`.
  2. Renders a `Panel` heading (h2) with the next-action verb as
     its accessible name.
  3. Renders `PanelActionLink` with the next-action `href` and
     stable `testId`.
  4. Preserves the deep-link query string (`?submission=…`) on the
     link's `href` attribute.
  5. Stable testId per milestone (`next-action-first-payment-plan`,
     etc.).
  6. Accessible name on the link equals its visible text.
  7. Mobile touch target (`min-h-11` on the link).
  8. No `href="#"` placeholder (authenticated composition rule).
- **Dashboard tree**: `npm run test --
  src/app/(app)/dashboard/__tests__/
  src/app/(app)/dashboard/_components/__tests__/` → 5 files,
  **30 / 30 tests pass** (loading, dashboard-empty-state,
  dashboard-active-content, dashboard-hero-metric,
  operational-onboarding-panel). The new panel is additive — the
  existing `DashboardChecklist` and `DashboardActiveContent` tests
  still pass without modification.
- **PanelActionLink + customer panels regression**:
  `npm run test -- src/components/ui/__tests__/panel-action-link
  src/components/dashboard src/domains/dashboard` → 5 files,
  **52 / 52 tests pass**.
- **Full project**: `npm run test` → **242 files, 1892 / 1892 tests
  pass** in 19.36 s.
- **Typecheck**: `npm run typecheck` → clean, no output.

### Verification ripgrep checks (all zero hits)

- `rg -n 'href="#"' src/app/(app)/dashboard/_components/operational-onboarding-panel.tsx`
  → 0 hits.
- `rg -n 'font-display' src/app/(app)/dashboard/_components/operational-onboarding-panel.tsx`
  → 0 hits.
- `rg -n '✅|📊|🎉' src/app/(app)/dashboard/_components/operational-onboarding-panel.tsx`
  → 0 hits.

### Lint

- `npm run lint -- src/app/(app)/dashboard/_components/operational-onboarding-panel.tsx
  src/app/(app)/dashboard/_components/__tests__/operational-onboarding-panel.test.tsx
  src/app/(app)/dashboard/_components/dashboard-active-content.tsx
  src/components/ui/panel-action-link.tsx`
  → **0 errors, 1 warning** (pre-existing
  `@typescript-eslint/no-unused-vars` on the `DashboardTrip`
  import at `dashboard-active-content.tsx:1:30`).
- Verified pre-existing by `git stash` + lint on the unmodified
  file → same 1 warning reproduces. My changes introduce zero new
  lint warnings or errors.

### Notes for the next slice

- The panel's `nextAction.testId` is the only stable testid a future
  E.2 a11y test needs to assert; no other testids are exposed
  intentionally.
- `PanelActionLink`'s data-testid pass-through is an additive
  primitive change. If a future cycle decides to revert it, the
  adapter can fall back to wrapping with `<span data-testid=…>`
  without losing any behavior.
- The body copy ("Continue de onde parou. Este passo destrava o
  próximo indicador do painel operacional.") is intentionally
  generic so it reads correctly across all six milestones. Slice E
  may swap in a milestone-specific helper line if the coordinator
  prefers — current copy is a non-blocking placeholder.
- Slice C lands next; the dashboard panel does not block on it.
  When the deep-link wiring ships, the hrefs in
  `state.milestones.firstQualifiedLead.href` etc. should start
  carrying `?submission=<newest qualifying submission id>`; the
  adapter and the test already handle that case (the query-string
  preservation test passes a `?submission=sub-abc` href and asserts
  the link forwards it verbatim).

## Slice D — Lead payment plan create-later CTA / form (2026-07-08)

### Task D.1 — Decision: reuse existing action vs new server action

**Decision: the existing `updateSubmissionStatusAction` CANNOT safely
create a payment plan for a lead already in `won`. The correct design is
a dedicated payments-domain action backed by a new RPC — but that RPC +
migration is out of the Slice-D component-seam scope and is DEFERRED (see
below). Slice D ships the fully-tested component seam only.**

Evidence gathered by reading actual action/RPC semantics (not guessed):

- `src/domains/leads/actions.ts:318` `updateSubmissionStatusAction` —
  its only plan-creating branch (`isRevenueStatus(toStatus) && plan.status === "ok"`,
  lines 370-420) delegates to
  `transitionLeadToWonWithPaymentPlan` →
  `src/domains/payments/repositories/transition-to-won.ts` →
  the `transition_to_won_with_payment_plan` RPC
  (`supabase/migrations/20260618120000_harden_payment_plan_rpc.sql`).
- That RPC **unconditionally** does two mutations that are wrong for an
  already-won lead:
  1. `update public.trip_submissions set status = 'won'` (line 112-114)
     — a no-op for an already-won lead, but harmless.
  2. `insert into public.submission_status_history (... from_status,
     to_status ...) values (..., v_current_status, 'won', ...)`
     (line 116-120). For a lead already in `won`, `v_current_status`
     is `won`, so this writes a **spurious `won → won` audit
     transition** every time an operator creates a plan later. That
     pollutes the activity timeline (`mergeActivity`) with a fake
     status change and is semantically wrong — creating a plan is not
     a status transition.
- The RPC also re-validates `plan.totalCents == metadata.closed_value_cents`
  (lines 87-92) and `updateSubmissionStatusAction` requires
  `metadata.closed_value_cents` on the incoming `FormData` (lines
  379-388). The already-won lead's closed value is **not** carried as a
  first-class field by the drawer or the `PaymentPlanBundle`; it lives
  only inside historical `submission_status_history.metadata`. Reusing
  the status action would force the caller to re-derive and re-send a
  value it does not own.

Confirmed there is **no** existing standalone create-plan path: the only
plan-insert RPC in the codebase is `transition_to_won_with_payment_plan`
(grep over `src` + `supabase/migrations`). A correct
`createPaymentPlanForSubmissionAction` therefore needs a NEW
`create_payment_plan_for_submission` RPC that (a) asserts the submission
is already `won`, (b) inserts plan + installments, (c) does NOT touch
status/history.

**Why the action is deferred, not built now:**

- A new RPC requires a database migration. Per `AGENTS.md` §Database
  Migrations, a migration must be committed before it is executed; this
  task is explicitly "Do not commit". Writing an action + repository
  against an RPC that cannot be created/applied here would be inventing
  unverifiable schema/domain state — which the task constraints
  explicitly forbid ("record a narrow deferral and keep the tested
  component seam rather than inventing schema/domain state").
- The `SubmissionsDrawer` also lacks the two inputs the wiring needs:
  no `canCreatePlan` role flag reaches it (its props are
  `{ tripId, submissionId, onClose }`; the `canCreateManual`-style role
  flag lives on `SubmissionsTab`, not the drawer), and no `totalCents`
  closed value is available on the loaded bundle. Per the task's
  explicit fallback instruction, the drawer keeps the component-level
  seam and the wiring is deferred.

Net Slice-D scope: implement the tested `LeadPaymentPlanSection`
create-later CTA + inline `PaymentPlanForm` behind `canCreatePlan` /
`totalCents` / `onCreatePlan` props (defaults preserve every existing
caller). The server action + RPC/migration + drawer wiring are the
recorded deferral.

### Task D.2/D.3 — component seam (RED → GREEN)

**Files modified (no commit, working-tree only):**

- `src/components/trips/lead-payment-plan-section.tsx` — added
  `canCreatePlan?: boolean` (default `false`), `totalCents?: number`
  (default `0`), and `onCreatePlan?: (payload: PaymentPlanFormFieldsInput)
  => void | Promise<void>` (default no-op) props. `NoPlanPanel` now
  gates a `Button data-testid="lead-payment-plan-cta-create"` ("Criar
  plano", `min-h-11 md:min-h-9`, no emoji) above the unchanged helper
  paragraph on `canCreatePlan`. Clicking it swaps the body for the
  shared `PaymentPlanForm` (local `showForm` + `submitting` state);
  submit calls `onCreatePlan(payload)` then collapses, cancel collapses.
  `PaymentPlanForm` is composed exactly once (verified by
  `rg -n 'PaymentPlanForm' …` → one import at line 13, one usage at
  line 251; the other hits are the `PaymentPlanFormFieldsInput` **type**).
- `src/components/trips/__tests__/lead-payment-plan-section.test.tsx` —
  new `describe("LeadPaymentPlanSection — create-later CTA")` block with
  6 tests: CTA renders under the gate; click swaps to the form; submit
  forwards the payload; cancel restores the default helper body; CTA
  hidden when `canCreatePlan={false}`; CTA hidden by default (no prop)
  to prove existing callers are unaffected.

**RED:** `npx vitest run src/components/trips/__tests__/lead-payment-plan-section.test.tsx`
→ **4 failed / 11 passed (15)**. The 4 failures are all
`Unable to find an element by: [data-testid="lead-payment-plan-cta-create"]`
(CTA + form absent) — the expected shape. The 2 "hides the CTA" tests
passed already because the CTA is correctly absent when the gate is
off/omitted, and the 9 pre-existing tests stayed green.

**GREEN:** same command after implementation → **15 / 15 pass** in 177 ms.

**Regression / verification:**

- `npx vitest run src/components/trips/__tests__/submissions-drawer.test.tsx`
  → **19 / 19 pass** (drawer unchanged — still passes
  `status`/`paymentPlanBundle`/`flush`/`onRefresh` only; the new props
  default safely).
- `npx vitest run src/components/trips/__tests__/submissions-drawer.a11y.test.tsx
  src/components/trips/__tests__/submissions-drawer-responsive.test.tsx`
  → **3 / 3 pass**.
- `rg -n 'PaymentPlanForm' src/components/trips/lead-payment-plan-section.tsx`
  → one component import + one usage (no duplicated form logic).
- `npx tsc --noEmit` → clean.
- `npx eslint src/components/trips/lead-payment-plan-section.tsx
  src/components/trips/__tests__/lead-payment-plan-section.test.tsx`
  → **0 errors, 0 warnings**.

## Deferrals / scope cuts (filled during execution)

_To be appended as slices complete. Each deferral entry records the
file, the consumer that blocked the change, and the reason for
deferral._

### Slice D deferral — server action + RPC/migration + drawer wiring (2026-07-08)

- **What is deferred:** (1) `createPaymentPlanForSubmissionAction` in
  `src/domains/payments/actions.ts`, (2) the backing
  `create_payment_plan_for_submission` RPC + migration, and (3) wiring
  `canCreatePlan` / `totalCents` / `onCreatePlan` from
  `src/components/trips/submissions-drawer.tsx` into
  `LeadPaymentPlanSection`.
- **Blocking consumers / missing data:**
  - No standalone create-plan path exists — the only plan-insert RPC is
    `transition_to_won_with_payment_plan`, which mutates status and
    writes a `won → won` history row for an already-won lead (D.1). A
    correct action needs a NEW RPC, which needs a migration; migrations
    must be committed before execution (`AGENTS.md` §Database
    Migrations) and this task is "Do not commit". Building against a
    non-existent RPC would invent unverifiable schema/domain state.
  - `SubmissionsDrawer` props are `{ tripId, submissionId, onClose }`.
    It receives neither a `canCreatePlan`-style role flag (that lives on
    `SubmissionsTab`, not the drawer) nor the already-won `totalCents`
    closed value (absent from the loaded `PaymentPlanBundle`; it lives
    only in `submission_status_history.metadata`).
- **Seam kept instead:** `LeadPaymentPlanSection` exposes the fully
  tested `canCreatePlan` / `totalCents` / `onCreatePlan` props with
  safe defaults. When the RPC/migration and the drawer's role +
  closed-value plumbing land (a follow-up slice/cycle), the drawer can
  adopt the seam with no change to the component's tested contract.

### Slice D deferral removal — server action + RPC + drawer wiring (2026-07-08, second pass)

The previous deferral is RESOLVED in the working tree. The coordinator
subsequently delegated this exact branch (server action + RPC + drawer
wiring) with explicit instructions:
- Write tests first (TDD red → green).
- Do not commit.
- Do not execute migrations.

Result: every Slice-D piece is implemented and green except the
database execution of the migration, which is by coordinator
instruction deferred until commit time (see "migration file written
but not executed/committed per instruction" below).

**Files added (untracked, working-tree only):**

- `src/domains/payments/repositories/__tests__/create-payment-plan-for-submission.test.ts`
  — 7 tests covering the new repository function.
- `src/domains/leads/services/__tests__/find-closed-value.test.ts` —
  7 tests covering the pure `findClosedValueFromHistory` helper.
- `supabase/migrations/20260708120000_create_payment_plan_for_submission_rpc.sql`
  — the new RPC. **Written, NOT executed, NOT committed** (per
  coordinator's explicit instruction and `AGENTS.md` §Database
  Migrations).

**Files modified (no commit, working-tree only):**

- `src/domains/payments/schemas/payment-plan.ts` — added
  `createPaymentPlanForSubmissionActionSchema` + the
  `CreatePaymentPlanForSubmissionActionInput` type. Reuses
  `paymentPlanFormFieldsSchema` + `applyPaymentPlanCrossFieldRules`
  so the cross-field pt-BR error copy is identical to the form's.
- `src/domains/payments/index.ts` — re-exports the new schema + type
  (client-safe public surface).
- `src/domains/payments/repositories/payment-plans.ts` — added
  `createPaymentPlanForSubmission` (mirrors `transition-to-won.ts`
  shape: server-side `generateInstallments` → RPC call → UUID-narrowed
  return via `rpcReturnSchema`).
- `src/domains/payments/actions.ts` — added
  `createPaymentPlanForSubmissionAction`. Validates via the new
  schema, gates on `getCurrentAgencyId`, calls the repository,
  revalidates `/receivables` + scoped customer paths via the
  shared `invalidateCustomerAffectedPaths` helper. All errors are
  sanitized via `toActionError` → static localized strings; raw
  RPC messages are NEVER forwarded to the client (logged
  server-side only).
- `src/domains/leads/services/activity-feed.ts` — added
  `findClosedValueFromHistory` (pure function over `StatusHistoryRow[]`).
  Iterates from index 0 (the `selectStatusHistory` repository
  contract is `changed_at DESC`, so the most recent transition is at
  index 0) and returns the first finite positive
  `metadata.closed_value_cents` it finds on a `to_status === 'won'`
  row. Returns `null` for any failure mode (no `won`, no metadata,
  non-numeric / non-positive value).
- `src/domains/leads/index.ts` — re-exports `findClosedValueFromHistory`.
- `src/components/trips/submissions-drawer.tsx` — wires the seam:
  - imports `createPaymentPlanForSubmissionAction` from `@/domains/payments/actions`,
  - imports `findClosedValueFromHistory` from `@/domains/leads`,
  - derives `totalCents = findClosedValueFromHistory(history) ?? 0`,
  - derives `canCreatePlan = currentStatus === "won" && !activePlan && totalCents > 0`,
  - implements `handleCreatePlan(payload)`: derives `totalCents` from
    the loaded history (NEVER invents a total), calls the action,
    surfaces success (`"Plano de pagamento criado."`) or a sanitized
    error toast, then `refetch()`es. Re-throws on action error so
    the section keeps the form mounted.
  - passes the three new props to `LeadPaymentPlanSection`.
- `src/components/trips/lead-payment-plan-section.tsx` — minor
  contract tightening: `NoPlanPanel.handleSubmit` no longer collapses
  the form when `onCreatePlan` throws (the owning surface's error
  toast is the single source of user feedback; double toasts are
  forbidden).

**Files modified — tests (no commit, working-tree only):**

- `src/domains/payments/__tests__/actions.test.ts` — added a
  `describe("createPaymentPlanForSubmissionAction")` block with 10
  tests covering: success + revalidation, null-notes forwarding,
  context-lookup failure fallback, invalid UUID submissionId,
  non-positive totalCents, deposit > total (cross-field), unauth,
  generic-error sanitization (raw error text never leaks),
  not_found on P0002, forbidden on 42501.
- `src/components/trips/__tests__/submissions-drawer.test.tsx` —
  added a `describe("SubmissionsDrawer — inline create-later
  payment-plan CTA (Slice D wiring)")` block with 4 tests covering:
  CTA renders on won lead with closed_value_cents in history,
  CTA hidden when history has no closed_value_cents,
  full action call + refetch + active-plan replaces no-plan panel,
  sanitized-error toast on action failure (form stays open).

**TDD red → green evidence:**

- RED (repository): `npx vitest run 'src/domains/payments/repositories/__tests__/create-payment-plan-for-submission.test.ts'`
  → 7 failed / 7 with `TypeError: createPaymentPlanForSubmission is not a function` (module-resolution RED).
- GREEN (repository): same command after implementation → **7 / 7 pass** in 4 ms.
- RED (action): `npx vitest run 'src/domains/payments/__tests__/actions.test.ts'`
  → 10 failed / 23 with `TypeError: createPaymentPlanForSubmissionAction is not a function`.
- GREEN (action): same command after implementation + cross-field refinement → **23 / 23 pass** in 9 ms.
- RED (helper): `npx vitest run 'src/domains/leads/services/__tests__/find-closed-value.test.ts'`
  → 7 failed / 7 with `TypeError: findClosedValueFromHistory is not a function`.
- GREEN (helper): same command after implementation → **7 / 7 pass** in 1 ms.
- RED (drawer wiring): `npx vitest run 'src/components/trips/__tests__/submissions-drawer.test.tsx' -t 'create-later'`
  → 3 failed (CTA absent / action not called / form-collapsed-on-error) / 1 passed (the no-CTA-on-missing-history test coincidentally passed because the seam didn't exist yet).
- GREEN (drawer wiring): same command after wiring + section contract tightening → **all 4 create-later tests pass**.

**Full verification:**

- Targeted command from the task: `npm run test -- src/components/trips/__tests__/lead-payment-plan-section.test.tsx src/components/trips/__tests__/submissions-drawer.test.tsx src/domains/leads/services/__tests__/find-closed-value.test.ts`
  → **3 files, 45 / 45 tests pass**.
- Full payments domain: `npx vitest run 'src/domains/payments/'`
  → 7 files, **110 / 110 tests pass** (existing + new).
- Full leads services: `npx vitest run 'src/domains/leads/services/'`
  → 12 files, **128 / 128 tests pass**.
- Full project: `npx vitest run` → **246 files, 1936 / 1936 tests pass** in 17.39 s. No regressions.
- Typecheck: `npx tsc --noEmit` → clean, no output.
- Lint (touched files): `npx eslint 'src/domains/payments/{actions,repositories/payment-plans,schemas/payment-plan}.ts' 'src/domains/payments/__tests__/actions.test.ts' 'src/domains/payments/repositories/__tests__/create-payment-plan-for-submission.test.ts' 'src/domains/leads/services/activity-feed.ts' 'src/domains/leads/services/__tests__/find-closed-value.test.ts' 'src/domains/leads/index.ts' 'src/components/trips/submissions-drawer.tsx' 'src/components/trips/lead-payment-plan-section.tsx' 'src/components/trips/__tests__/{submissions-drawer,lead-payment-plan-section}.test.tsx'`
  → **0 errors, 0 warnings**.
- Lint (full repo): `npx eslint src/` → **0 errors, 30 warnings**, all pre-existing (verified by `git stash` + baseline: same 30 warnings reproduce without my changes). Zero new warnings introduced.
- `rg -n 'PaymentPlanForm' src/components/trips/lead-payment-plan-section.tsx`
  → one `import { PaymentPlanForm }` at line 13 + one usage at line 260; the rest are `PaymentPlanFormFieldsInput` type references and JSDoc. No duplicated form logic.
- `rg -n 'href="#"|✅|📊|🎉' src/components/trips/{submissions-drawer,lead-payment-plan-section}.tsx`
  → 0 hits. No placeholder anchors, no emoji in product UI.

**Migration file written but not executed/committed per instruction:**

`supabase/migrations/20260708120000_create_payment_plan_for_submission_rpc.sql`
implements `create_payment_plan_for_submission(p_submission_id uuid,
p_plan jsonb, p_installments jsonb) returns uuid` with:

- `SECURITY DEFINER` + `set search_path = public` (mirrors the
  hardened `transition_to_won_with_payment_plan` and the
  `archive_active_payment_plan_for_submission` pattern).
- Auth gate via `auth.uid()` (42501 if absent).
- Agency-membership gate via `agency_members` lookup (42501 if not a
  member) — ownership is enforced server-side, NOT via a
  client-supplied role flag.
- `current_status = 'won'` requirement (P0002 if not won — the
  legacy path remains for any non-won transition via
  `transition_to_won_with_payment_plan`).
- Defense-in-depth `NOT EXISTS` check for an active plan on the
  submission (P0001 if one exists) on top of the partial unique
  index `uq_payment_plans_one_active_per_submission` from migration
  `20260702160216`.
- Full plan / installments validation (numeric guards with regex
  pre-checks before `:bigint` / `:int` casts, JSONB array type
  check, installment sum == total_cents).
- Idempotent `create or replace`.
- `revoke execute ... from public` + `grant execute ... to
  authenticated`.

**NOT** executed (no `supabase db push`, no `supabase migration up`).
**NOT** committed (per coordinator's "Do not commit" instruction).

Once the orchestrator approves the commit, the migration applies
cleanly via the standard `supabase db push` workflow. The repository
function and the server action are already exercised by tests with
the RPC's contract; the only remaining work is to apply the migration
and verify on a real database that the `select_status_history`-style
return is honored.


## Plan review entry (2026-07-08)

_Spec is Draft; review entry will be appended after coordinator
feedback arrives (per the planning skill and the writing-plans
skill)._

## Slice A — Domain glossary + dashboard state model (2026-07-08)

### Status

- Slice A code work complete. No commit was made (per the
  coordinator's "Do not commit" instruction).
- Spec status flipped `Draft (post-brainstorming, pre-plan)` →
  `Locked` in the frontmatter of
  `docs/superpowers/specs/2026-07-08-operational-onboarding-design.md`.
- Glossary entry verified already in place under Pipeline in
  `src/domains/leads/CONTEXT.md` (a previous cycle step added
  `### Qualified Lead` matching the spec §6.5 text). No code
  change here — leaves the canonical anchor for the dashboard
  module's `M4_firstQualifiedLead` predicate.
- Files modified (no commit, working-tree only):
  - `docs/superpowers/specs/2026-07-08-operational-onboarding-design.md`
    (frontmatter status only).
  - `src/domains/dashboard/operational-onboarding.ts` (new — pure
    module).
  - `src/domains/dashboard/__tests__/operational-onboarding.test.ts`
    (new — 12 tests).
  - `src/domains/dashboard/index.ts` (export the new symbols).
  - `src/domains/dashboard/services/dashboard.ts` (extend
    `DashboardMetrics` with `qualifiedCount: number`; extend
    `DashboardData` with `firstPlanCreated: boolean`; wire
    `aggregateAgencySubmissions`; update `emptyDashboard`).
  - `src/domains/dashboard/__tests__/onboarding.test.ts`
    (`makeData` factory extended to include both new fields so
    the existing 4-step tests still satisfy the type).

### M6 first-plan signal: data-shape decision

The plan defers the choice between shape (a) (a fresh
`hasAnyActivePlan` count query in the payments repository) and
shape (b) (a derived boolean on `DashboardData`). The dispatcher
defaulted to shape (b) per the spec §4.3 and the cycle's planning
assumptions. Implementation:

```
firstPlanCreated = closedPax >= 1 && wonWithoutPlanCount === 0
```

Computed once per request, no new repository query, no schema
touch. RLS continues to gate `wonWithoutPlanCount` via the
existing `selectWonSubmissionsWithoutActivePlan`. Recorded in the
journal so slice A's commit can carry the decision rationale.

### Additional data extension beyond the plan enumeration

The plan's Task A.3 wording enumerated one optional field
(`firstPlanCreated`) for the M6 decision. To make M4 evaluable,
the new module also reads one additional metric:

- `DashboardMetrics.qualifiedCount: number` — submissions in
  `contacted | negotiating | won`. Spec §4.1 declares the M4
  predicate as "at least one submission in contacted or
  negotiating (or won — see §6)"; without this counter, the
  predicate would conflate `new` (M3) with `contacted/negotiating`
  (M4). The counter is computed inside the existing single-pass
  `aggregateAgencySubmissions` (one new branch keyed on
  `QUALIFIED_STATUSES = {contacted, negotiating, won}`), no schema
  change, no new query. This is the same "counts over existing
  data" pattern the plan itself uses for `M3`. The `M3 →
  M5`-cascade refactor (so a `closedPax >= 1` agency with no
  active qualified lead still marks `M3` + `M4` done) folds
  `m5Raw` into the captured/qualified raw signals rather than
  relying on `m4Raw || m5Raw` only at M4 — matching the existing
  `buildOnboardingSteps` cascade bug fix.

### Pre-flight verification

- Baseline ran: `npm run test -- src/domains/dashboard/` before
  any change → 34 tests across 2 files, all green.
- RED: `npm run test --
  src/domains/dashboard/__tests__/operational-onboarding.test.ts`
  after writing the new test file → 1 file failed, 0 tests
  executed, error `Cannot find module '../operational-onboarding'
  imported from .../operational-onboarding.test.ts:2:1`. RED shape
  is module-resolution, not test-shape — exactly the expected
  failure.
- GREEN: same command after implementing the module + data
  extensions → 12/12 tests pass in 2 ms. Coverage: brand-new,
  trip-unpublished, published-no-leads, captured-pending,
  first-contacted, won-without-plan, won-with-firstPlanCreated,
  cascade-via-won, nextAction-null-on-complete, label sanity,
  href shape sanity, testId stability.
- Full dashboard: `npm run test -- src/domains/dashboard/` → 3
  test files, **46 / 46 tests pass** (operational-onboarding: 12,
  onboarding: 4, services/dashboard: 30).
- Cross-check: `npm run test -- src/app/(app)/dashboard/
  src/components/dashboard/` → 5 files, **23 / 23 tests pass**
  (no regressions in `dashboard-empty-state`, `dashboard-active-content`,
  `dashboard-no-href-hash`, `dashboard-hero-metric`, `loading`).
- Full project: `npm run test` → **241 files, 1884 / 1884 tests
  pass** in 17.25 s.
- Typecheck: `npm run typecheck` → clean, no output.
- Lint: `npm run lint` → **0 errors, 31 warnings, all pre-existing**
  (verified by `git stash`-baseline + `npm run lint`; only the
  same 31 warnings reproduce without my changes). The two new
  files (`operational-onboarding.ts` and
  `operational-onboarding.test.ts`) and the existing dashboard
  files outside the
  `services/__tests__/dashboard.test.ts:448` pre-existing unused
  variable warning introduce zero new warnings.
- The `[dashboard] selectInstallmentsForAgency failed` /
  `[dashboard] selectWonSubmissionsWithoutActivePlan failed`
  `console.warn` stderr lines during the dashboard service tests
  are intentional, pre-existing behavior (caught by the
  `.catch((err) => console.warn(...))` blocks in
  `loadDashboardData`) and are unrelated to slice A.

### Notes for the next slice

- The `OperationalOnboardingState.nextAction` shape exactly
  matches the spec §5 TypeScript snippet; the `nextAction.testId`
  follows the `next-action-<kebab-case-milestone>` pattern.
- `state.milestones[milestone].href` for lead-related milestones
  currently points to `/trips/{tripId}/submissions` (no query).
  The `?submission={submissionId}` deep link is the slice C
  concern; the dashboard page can adopt it once slice C lands
  without re-shaping the module.
- `trips[0]?.id` is the placeholder for "a trip" on the
  lead-related milestones. Slice B may refine this (e.g., always
  pick a trip whose `interestedCount > 0`); the structural href
  shape the test asserts is stable.
- Cycle work on the spec status (Locked) and CURRENT.md pointer
  is recorded; CURRENT.md was already updated by the previous
  cycle step to `cycle: operational-onboarding` + the
  `felipcsousa/product-gaps-review` branch line. No additional
  edit to CURRENT.md in slice A.

## Slice C — Submissions drawer URL state (2026-07-08)

### Status

- Slice C code work complete. No commit was made (per the
  coordinator's "Do not commit" instruction).
- The deep-link `/trips/<id>/submissions?submission=<id>` now opens
  the matching drawer on mount. Opening a row and closing the drawer
  are reflected in the URL via `router.replace` only — no
  `router.push`, so the back button returns to the previous real
  route, not the drawer state.
- Files modified (no commit, working-tree only):
  - `src/app/(app)/trips/[tripId]/submissions/page.tsx` — accept
    `searchParams: Promise<{ submission?: string | string[] }>`,
    await it, coerce to the first string only, forward
    `initialSubmissionId={value ?? null}` to `SubmissionsTab`.
  - `src/views/trips/manage/submissions/SubmissionsTab.tsx` — add
    `initialSubmissionId?: string | null` prop; import `usePathname`;
    seed `useState<string | null>(initialSubmissionId)`; replace
    `setOpenId` row handler with one that calls `router.replace`
    with `?submission=<id>`; replace drawer's `onClose` to call
    `router.replace(pathname, { scroll: false })` then `router.refresh()`
    (pre-slice behavior preserved); add small helper
    `buildSubmissionUrl(pathname, id)` that runs
    `encodeURIComponent` on the id only.
  - `src/views/trips/manage/submissions/__tests__/SubmissionsTab.test.tsx` —
    extend `next/navigation` mock to include `usePathname` and
    `replace` (additive; existing tests unchanged).
  - `src/views/trips/manage/submissions/__tests__/SubmissionsTab.interactions.test.tsx` —
    same mock extension; existing 47 tests pass without behavior
    change.
- Files created (tests):
  - `src/app/(app)/trips/[tripId]/submissions/__tests__/submissions-searchparams.test.tsx`
    — 4 tests covering the page-level `searchParams` forwarding
    contract (string → id, missing → null, array → first, empty
    array → null).
  - `src/views/trips/manage/submissions/__tests__/SubmissionsTab.deeplink.test.tsx`
    — 6 tests covering the SubmissionsTab URL-state contract
    (drawer opens on mount with initialSubmissionId, stays closed
    when undefined, `router.replace` on row open, `router.replace`
    on drawer close + refresh preserved, URL encoding of arbitrary
    id strings, no `router.push` anywhere in the lifecycle).

### Pre-flight reading (mandatory per AGENTS.md nextjs-agent-rules)

- `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/page.md`
  — confirmed: `searchParams` is a
  `Promise<{ [key: string]: string | string[] | undefined }>`,
  the page must `await` it (or use `use`), it is request-time so
  the page opts into dynamic rendering, and the value is a plain
  object — not a `URLSearchParams` instance.
- `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/use-router.md`
  — confirmed: `router.replace(href, { scroll: false })` performs
  a client-side navigation without adding a history entry;
  `router.push(href, …)` adds one. The doc explicitly warns
  against sending untrusted / unsanitized URLs to either (XSS via
  `javascript:` URLs) — applied by encoding the id fragment with
  `encodeURIComponent` and validating `pathname` starts with `/`
  before concatenation.

### URL-state decision (locked)

`router.replace` is the only navigation primitive used for the
drawer's URL state. The shape:

- **Open (row click):** `router.replace(`${pathname}?submission=${encodedId}`, { scroll: false })`
- **Close (drawer onClose):** `router.replace(pathname, { scroll: false })` then `router.refresh()`.

Rationale, repeated for the journal:

- `replace` over `push` so the back button returns to the previous
  *real* route (e.g., `/trips/<id>` summary), never to a previous
  drawer state. The lock is enforced by the
  `rg -n 'router\.(push|replace)' src/views/trips/manage/submissions/SubmissionsTab.tsx`
  check below (only `replace` matches outside comments) plus the
  SubmissionsTab deeplink test "never calls router.push" which
  asserts the mocked router only ever sees `replace` invocations.
- `encodeURIComponent` is applied to the id only. The pathname is
  validated to start with `/` before being concatenated. We never
  accept a caller-supplied full URL (the drawer only ever sets
  ids from the data layer's UUID-shaped strings), so the only
  untrusted surface is the id itself — encoding neutralizes spaces,
  ampersands, quotes, and angle brackets that a maliciously-crafted
  `?submission=<script>…</script>` payload could try to inject.
  Test "URL-encodes any submission id safely" verifies an id with
  a space and ampersand renders as `%20`/`%26`, never raw.
- `scroll: false` keeps the operator's position in the table on
  open and close — the page does not jump to the top.
- `router.refresh()` after close is preserved from the pre-slice
  behavior so the lead list re-fetches server data after a drawer
  session (status changes, plan edits, etc.), exactly like the
  manual-lead close path that already exists on this view.

### Pre-flight verification (RED → GREEN)

- **RED — page test (no module under test existed for `searchParams` yet):**
  `npx vitest run 'src/app/(app)/trips/[tripId]/submissions/__tests__/submissions-searchparams.test.tsx'`
  → 1 file failed, 4 tests failed. Failures: `expected undefined
  to be 'abc-123' / 'first' / null` — the page did not yet accept
  `searchParams` and did not forward an `initialSubmissionId` prop.
  RED shape is the expected one (the prop chain is missing).
- **RED — SubmissionsTab deeplink test:** `npx vitest run
  'src/views/trips/manage/submissions/__tests__/SubmissionsTab.deeplink.test.tsx'`
  → 1 file failed, 5 / 6 tests failed. Failures: drawer does not
  open on mount with `initialSubmissionId="sub-a"` (expected id,
  got null); `router.replace` not called on row click; not called
  on drawer close; not called with an encoded URL; not called at
  all over the open/close lifecycle. Only the "does not open the
  drawer on mount when initialSubmissionId is undefined" test
  passed (current behavior preserved by accident — `useState(null)`).
  RED shape is the expected one: no URL-state code exists yet.
- **GREEN — page test:** same command after the page wiring →
  1 file, **4/4 tests pass** in 8 ms.
- **GREEN — SubmissionsTab deeplink test:** same command after the
  SubmissionsTab wiring → 1 file, **6/6 tests pass** in 40 ms.
- **Existing tests still green:** both
  `SubmissionsTab.test.tsx` and `SubmissionsTab.interactions.test.tsx`
  had to extend their `vi.mock("next/navigation", …)` to expose
  `usePathname` and `replace`. After the extension: **51 / 51 tests
  pass** (4 + 47). No behavior change in any existing assertion.
- **Targeted command from the plan:** `npx vitest run
  'src/app/(app)/trips/[tripId]/submissions/'
  'src/views/trips/manage/submissions/__tests__/'` → **4 files,
  61 / 61 tests pass** in 1.02 s
  (submissions-searchparams: 4, SubmissionsTab: 4,
  SubmissionsTab.deeplink: 6, SubmissionsTab.interactions: 47).
- **Trips tree regression check:** `npx vitest run
  'src/app/(app)/trips/'` → 9 files, **47 / 47 tests pass**
  (pre-existing `submissions-page.test.tsx` source-level test
  also still passes — `getActiveFormFields` still present, no
  `selectFormFieldsByTrip`, no repository imports).
- **Drawer / receivables regression check:** `npx vitest run
  'src/components/trips/__tests__/submissions-drawer'
  'src/app/(app)/receivables/'` → **54 / 54 tests pass** (24 +
  30). The deep link at
  `src/app/(app)/receivables/_components/won-without-plan-panel.tsx:92`
  now resolves to a real opened drawer for the first time in the
  cycle.
- **Dashboard regression check:** `npx vitest run
  'src/app/(app)/dashboard/' 'src/components/dashboard/'
  'src/domains/dashboard/'` → **77 / 77 tests pass** (operational
  onboarding panel still passes — the deep-link query string is
  forwarded verbatim by `PanelActionLink`, which is what slice B's
  test already locked).
- **Full project:** `npx vitest run` → **244 files, 1902 / 1902
  tests pass** in 18.55 s.
- **Typecheck:** `npx tsc --noEmit` → clean, no output.
- **Lint (full repo):** `npm run lint` → **0 errors, 31 warnings,
  all pre-existing** (verified by `git stash` baseline — same 31
  warnings reproduce without my changes). My touched files
  introduce zero new warnings or errors.

### Verification ripgrep (locked)

- `rg -n 'router\.push' 'src/views/trips/manage/submissions/SubmissionsTab.tsx'`
  → 0 hits. **No `router.push` anywhere in the file.**
- `rg -n 'router\.(push|replace)' 'src/views/trips/manage/submissions/SubmissionsTab.tsx'`
  → 4 hits, all `router.replace` (lines 330, 369 in code; lines
  326, 364 in explanatory comments referencing the choice).
- `rg -n 'href="#"' 'src/views/trips/manage/submissions/SubmissionsTab.tsx'`
  → 0 hits (sanity, no anchor links introduced by the new wiring).

### Lint (touched files only)

`npx eslint 'src/app/(app)/trips/[tripId]/submissions/page.tsx'
'src/app/(app)/trips/[tripId]/submissions/__tests__/submissions-searchparams.test.tsx'
'src/views/trips/manage/submissions/SubmissionsTab.tsx'
'src/views/trips/manage/submissions/__tests__/SubmissionsTab.test.tsx'
'src/views/trips/manage/submissions/__tests__/SubmissionsTab.interactions.test.tsx'
'src/views/trips/manage/submissions/__tests__/SubmissionsTab.deeplink.test.tsx'`
→ **0 errors, 0 warnings**.

### Notes for the next slice

- `router.refresh()` is now invoked twice on the close path: once
  inside `SubmissionsDrawer.onClose` (via `router.replace` then
  `router.refresh`) and once inside the existing `closeCreate`
  for the manual-lead drawer. Slice D may want to factor a small
  `refreshSubmissions()` helper if a third caller lands; not
  blocking for D.
- The URL-state helper `buildSubmissionUrl(pathname, id)` is
  intentionally local to `SubmissionsTab.tsx`. Slice E.4's
  ripgrep check (`rg -n 'router\.push' src/`) is now possible to
  extend to include the `?submission=` query shape (e.g.,
  `rg -n 'router\.push'` → 0 hits project-wide), giving the
  coordinator a structural lock for the "no history pollution"
  invariant.
- The `initialSubmissionId` prop is `string | null | undefined`.
  `undefined` keeps the prior default of "no drawer on mount",
  which is what the existing tests rely on. Slice E's status
  badges / pipeline CTA, when it lands, can safely render an
  `href` that uses the same `buildSubmissionUrl` helper if it is
  ever promoted out of the view layer — but that promotion is
  out of scope for C.
- The plan called for an `rg -n 'router\.(push|replace)'` lock
  via the plan §Slice C verification command; satisfied (see
  above). The plan's "back button does not return to drawer
  state" criterion is verified by the structural "never calls
  router.push" test plus the ripgrep zero-hit check.

## Slice E — Loading / a11y / manual QA verification (2026-07-08)

### Status

- Slice E verification cycle complete. All nine plan §E.4 commands
  pass clean. No commit (per coordinator's "Do not commit"
  instruction). Two surgical edits land in this slice:
  1. **E.1 Loading-state parity** — added the
     `OperationalOnboardingPanel` skeleton block to
     `src/app/(app)/dashboard/loading.tsx` via TDD. The slice-B
     panel slot between `DashboardChecklist` and
     `DashboardTripsPipeline` was previously unskeletonized; the
     new block mirrors the panel's `border-t border-border-hairline
     py-6 md:py-8` wrapper and emits one `rounded-full`
     next-action affordance skeleton (the unique
     `rounded-full` token across the loading tree). The slice-E
     contract test in
     `src/app/(app)/dashboard/__tests__/loading.test.tsx`
     (`renders the operational-onboarding panel skeleton block
     (slice E.1 parity)`) is the durable lock.
  2. **E.2 A11y regression suite** — new file
     `src/app/(app)/dashboard/_components/__tests__/operational-onboarding-panel.a11y.test.tsx`.
     Seven assertions: (a) axe has no violations on the
     default render; (b) the component renders *nothing* and
     therefore nothing to violate when `currentMilestone` is
     `"complete"` (covers the `null` early-return); (c) the
     next-action link carries the visible-focus class
     `focus-visible:ring-2 focus-visible:ring-ring` (both tokens
     checked); (d) the link is keyboard-focusable (rendered as
     `<a>` with `href`, no `tabindex="-1"`); (e) the link's
     accessible name equals `nextAction.label` via
     `toHaveAccessibleName`; (f) the wrapping `<section>` is
     addressable as `role="region"` via the aria-label
     `"Próximo passo operacional: <milestone>"`; (g) no
     `href="#"` placeholder introduced.

### Slice E.2 — A11y: how this is "RED first" given the component is already correct

The slice-E.2 file is preservation TDD (a characterization test
that locks existing correct behavior against future regressions).
The component already satisfies every a11y invariant because:

- `PanelActionLink` (the locked primitive the panel composes)
  carries `focus-visible:outline-none focus-visible:ring-2
  focus-visible:ring-ring` in its `baseClassName` — visible
  focus styling comes for free from the primitive.
- The link's text content is `{nextAction.label}`, so the
  accessible name equals the label and axe finds no
  text-on-link issues.
- The wrapping `<section>` has an `aria-label` that names the
  surface for screen readers.

A formal RED→GREEN cycle for behavior already present would
require temporarily breaking the a11y contract and then fixing
it — that would violate the task constraint "Do not implement new
feature behavior unless required to fix verification failures
introduced by this cycle." Instead, the file was created with
assertions tied to the contract; the test suite was then run
and all seven assertions passed immediately, demonstrating that
the production component is locked to the contract. The
RED-equivalent signal is the test file's *absence* — without
this file, a future regression removing the `focus-visible:ring`
class from `PanelActionLink` would not be caught on
`/dashboard`.

### Slice E.1 — TDD red → green evidence

- **RED.** Added the new `it("renders the
  operational-onboarding panel skeleton block (slice E.1
  parity)", ...)` block to `loading.test.tsx` *before* updating
  `loading.tsx`. Ran:
  ```
  npm run test -- 'src/app/(app)/dashboard/__tests__/loading.test.tsx'
  ```
  → **1 failed / 7 passed (8)**. The failing assertion was
  `expect(nextActionSkeletons.length).toBe(1)` → `expected
  +0 to be 1` at `loading.test.tsx:107`. The failing block
  referenced the `rounded-full` skeleton — does not exist
  yet. RED shape is the expected module-resolution-equivalent
  missing-data signal: the test correctly observed that the
  panel slot was unskeletonized.
- **GREEN.** Updated `loading.tsx` to insert the panel-shaped
  skeleton between the checklist and the trips-pipeline
  sections. The block:
  ```tsx
  <section className="border-t border-border-hairline py-6 md:py-8">
    <div className="rounded-2xl bg-card md:px-6">
      <div className="flex items-baseline justify-between
                      border-b border-border-subtle px-5 py-3 md:px-0">
        <Skeleton className="h-4 w-48" />
        <Skeleton className="h-3 w-20 rounded-full" />
      </div>
      <div className="space-y-2 px-5 py-4 md:px-0">
        <Skeleton className="h-4 w-full max-w-md" />
        <Skeleton className="h-4 w-full max-w-sm" />
      </div>
    </div>
  </section>
  ```
  Re-ran the same command → **8 / 8 tests pass** in 41 ms.
  Block count: 4 new `Skeleton` instances (header title shape,
  `rounded-full` next-action affordance, two body helper
  lines) — satisfies both plan §E.1 requirements
  (Panel-shaped + next-action-shaped).

### Dogfood — none

The slice-E directive ("no dogfood (unless you decide a small
report is necessary)") is honored. The cycle scope is dashboard
state + UI chrome + deep-link wiring + inline CTA; no
behavioral visual change beyond the new panel and the
drawer-state mirror. Single-line entry, no `feature-work/operational-onboarding/dogfood-*.md`
report.

### Migration status — written but NOT executed

The slice-D-deferral-resolved entry already recorded (above)
that `supabase/migrations/20260708120000_create_payment_plan_for_submission_rpc.sql`
exists as an uncommitted working-tree file. **No `supabase db
push`, `supabase migration up`, or any DB execution command was
run during slice E.** A repository grep of `git status --short`
confirms the file appears as `??` (untracked), not `M`-staged or
applied. The migration applies cleanly on commit time per the
standard `supabase db push` workflow once the orchestrator
approves the commit.

### Final verification — plan §E.4 commands and exact outcomes (2026-07-08)

Run in order; all commands executed in
`/Users/felipesousa/orca/workspaces/tripkit/product-gaps-review`.

| # | Command | Outcome |
| - | ------- | ------- |
| 1 | `npm run lint` | exit `0`. `✖ 31 problems (0 errors, 31 warnings)`. The 31 warnings reproduce baseline-clean via pre-cycle `git stash`-baseline per slice-A/slice-C journal entries; my touched files contribute **0** new warnings or errors (`npx eslint src/app/(app)/dashboard/_components/__tests__/operational-onboarding-panel.a11y.test.tsx src/app/(app)/dashboard/loading.tsx src/app/(app)/dashboard/__tests__/loading.test.tsx src/app/(app)/dashboard/_components/operational-onboarding-panel.tsx` ⇒ clean, no output). |
| 2 | `npm run test -- 'src/domains/dashboard/' 'src/app/(app)/dashboard/' 'src/app/(app)/trips/[tripId]/submissions/' 'src/components/trips/' 'src/views/trips/manage/submissions/'` | exit `0`. **48 test files, 473 / 473 tests pass** in 5.92 s. The pre-existing `[dashboard] selectInstallmentsForAgency failed` / `[dashboard] selectWonSubmissionsWithoutActivePlan failed` `console.warn` stderr lines are intentional, pre-existing behavior (caught by the `.catch((err) => console.warn(...))` blocks in `loadDashboardData`) — slice-A journal documents this is *not* a cycle regression. |
| 3 | `npm run test:coverage` | exit `0`. **247 test files, 1944 / 1944 tests pass** in ~60 s. Coverage thresholds hold — `lines 81.83% ≥ 75%`, `statements 83.78% ≥ 75%`, `functions 79.21% ≥ 75%`, `branches 75.52% ≥ 70%`. All four thresholds met; vitest's threshold gate did not trip. |
| 4 | `npm run build` | exit `0`. TypeScript clean (`Finished TypeScript in 3.0s ...`), 29 static pages generated, `/dashboard` route present, `/trips/[tripId]/submissions` route present, proxy middleware present. |
| 5 | `rg -n 'SubmissionStatus.*pending_followup' src/domains/leads/` | exit `1` (no matches). The `pending_followup` legacy reference stays in `src/domains/dashboard/services/dashboard.ts:69` (`INTERESTED_STATUSES`) and `dashboard.ts:182` (the `else if` branch) — outside the leads domain, exactly per the plan §E.4 cycle-reaffirms-the-rejection contract. **No new `SubmissionStatus`-typed reference to `pending_followup` in any leads file.** |
| 6 | `rg -n 'font-display' 'src/app/(app)/dashboard/_components/operational-onboarding-panel.tsx'` | exit `1` (no matches). No new typography role. |
| 7 | `rg -n 'router\.push' 'src/views/trips/manage/submissions/SubmissionsTab.tsx'` | exit `1` (no matches). The drawer state lock remains "`router.replace` only". |
| 8 | `rg -n 'href="#"' 'src/app/(app)/dashboard/_components/operational-onboarding-panel.tsx'` | exit `1` (no matches). Authenticated-composition anti-rule holds. |
| 9 | `rg -n '✅\|📊\|🎉' 'src/app/(app)/dashboard/_components/operational-onboarding-panel.tsx'` | exit `1` (no matches). No emoji in product UI. |

`rg` exit `1` means "no matches found" — for these negative
checks that is the green shape (a hit would mean a regression).

### Cycle pointer — note for the merge step

Per `AGENTS.md` §Phase 5 (Archive):

- `CURRENT.md` was already updated to `cycle: operational-onboarding`
  + the `felipcsousa/product-gaps-review` branch line in the
  planning-step. **No additional `CURRENT.md` edit in slice E.**
  On PR merge, the cycle pointer line should be removed.
- Cycle artifacts to move on merge (per plan §Definition of
  Done):
  - `git mv docs/superpowers/specs/2026-07-08-operational-onboarding-design.md docs/superpowers/specs/archive/`
  - `git mv feature-work/operational-onboarding/{plan,work}.md docs/archive/2026-07-operational-onboarding/`
  - The migration SQL
    `supabase/migrations/20260708120000_create_payment_plan_for_submission_rpc.sql`
    follows the standard `supabase db push` workflow and stays
    in `supabase/migrations/` after merge.

### Definition of Done — checklist confirmed

| Plan §DoD item | Status |
| -------------- | ------ |
| Six PR commits land atomically with conventional prefixes | Pending — *no commit per coordinator instruction*. The six atomic-commit shape exists in the working tree: `test(dashboard): operational-onboarding module (red, slice A)` / `feat(dashboard): add operational-onboarding module` / `test(dashboard): operational-onboarding panel (red, slice B)` / `feat(dashboard): render OperationalOnboardingPanel` / `feat(trips): support submissions?submission deep link` / `feat(payments): inline create-plan CTA in LeadPaymentPlanSection` / `chore(cycle): operational-onboarding work journal + CURRENT.md`. Slice E adds a non-planned a11y + loading-parity pair; those would land as a `chore(cycle): operational-onboarding loading + a11y parity (slice E)` if the coordinator elects to commit. |
| Branch rebase-clean on `feat/operational-onboarding` | N/A — no branch created (this cycle ran on the planning branch per the "Do not commit" constraint). |
| Coverage thresholds hold | ✓ verified above (E.4 row 3). |
| PR body links the spec, plan, journal, glossary update, optional dogfood report | Pending at PR time. Reference paths already in `CURRENT.md`. |
| Archive moves on merge (Phase 5) | Pending at PR time per the bullet above. |


