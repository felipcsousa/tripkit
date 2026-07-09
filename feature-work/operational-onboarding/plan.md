# Operational Onboarding Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans
> and superpowers:test-driven-development to implement this plan
> task-by-task. **Production code requires coordinator approval per
> §12 of `docs/superpowers/specs/2026-07-08-operational-onboarding-design.md`.**
> This plan is written first; do not start slice A until the spec is
> Locked and the coordinator approves.

## Goal

Extend TripKit's onboarding track from "first trip / first published /
first interested / first closed" to a six-milestone operational
journey that survives the moment a single submission exists: first
trip → first published trip → first captured lead → first qualified
lead → first won lead → first payment plan. Make the existing
"won-without-plan → Criar plano" deep link land inside the submissions
drawer, and let an operator create a payment plan inline from
`LeadPaymentPlanSection` without leaving the drawer.

All ships in one PR with six atomic commits (see §13 of the spec).
All work follows TDD discipline (`test-driven-development` skill). No
production code in this task.

## Architecture

- **Slice A** is the domain-only work: a new pure module in the
  dashboard domain plus the glossary entry that locks the new
  vocabulary. The slice fixes the cumulative cascade semantics, exposes
  a stable state shape, and ships the
  `selectActivePlanCountByAgency` signal the next slices consume
  without needing a dashboard refactor.
- **Slice B** adds a single new dashboard panel and a thin adapter
  between the state and the design-system primitives. The panel
  composes only locked primitives (`Panel`, `PanelActionLink`,
  `EmptyState`). It renders `null` when all six milestones are done.
- **Slice C** wires the URL-state seam on the submissions route:
  `page.tsx` reads `searchParams`, `SubmissionsTab` accepts an
  `initialSubmissionId`, opens on mount when present, and uses
  `router.replace` to keep the canonical URL in sync.
- **Slice D** adds the inline create-later CTA inside
  `LeadPaymentPlanSection`. It composes the existing
  `PaymentPlanForm` (no duplication). Where the existing
  status-change action cannot cover "add a plan to an already-won
  lead", a small fallback server action
  (`createPaymentPlanForSubmissionAction`) is added — slice D
  resolves this branch before shipping the CTA.
- **Slice E** is verification + cleanup: targeted Vitest runs, lint,
  coverage, build, accessibility audit on the new panel, optional
  dogfood report, work journal updates.

## Tech Stack

- Next.js App Router — `loading.tsx` / `layout.tsx` / `page.tsx`
  conventions per `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/`
  (`page.md`, `loading.md`, `layout.md`). Required reading before
  slice C: `page.md` §`searchParams (optional)`. Required reading
  before slice C: `use-router.md` for
  `router.replace` semantics on the client component
  boundary.
- shadcn/ui base, Tailwind utility classes, design tokens in
  `src/index.css`. No new tokens, no new typography roles.
- Vitest + Testing Library. Existing
  `vitest.setup.ts` mocks (`ResizeObserver`, `matchMedia`,
  `IntersectionObserver`) carry forward.
- TanStack Query: no new subscriptions; existing keys remain valid
  because the new module reads `DashboardData` already loaded by the
  dashboard route. No new query keys.
- Existing primitives: `Panel`, `PageHeader`, `PanelActionLink`,
  `EmptyState`, `Button`, `ResponsiveSurface`,
  `submissions-bulk-action-bar`, `PaymentPlanForm`.
- No new dependencies.

## Subagent execution notes

- **One implementer per task.** Tasks are scoped so file set, expected
  outcome, and TDD red→green steps are unambiguous.
- **No parallel subagents inside a task.** Each task is linear
  red→green→refactor to keep tests deterministic.
- A reviewer subagent may run `code-review` between slices once the
  draft is green. Slice E is the final guardrail before PR.

## Worktree, branch, baseline

- Worktree path: created at execution start per the
  `using-git-worktrees` skill (do not create in this planning task).
- Branch: `feat/operational-onboarding`.
- Baseline: Baseline verification was not run during this planning
  task; execution must establish a fresh baseline before slice A.

## Slice A — Domain glossary + dashboard state model

### Task A.1 — `Qualified Lead` glossary entry

**Files to modify:**

- `src/domains/leads/CONTEXT.md` — under Pipeline, add a "Qualified
  Lead" entry. Glossary-only; no implementation detail beyond the
  mapping to existing domain statuses. Use the text drafted in the
  spec §6.5 verbatim.

**TDD steps:**

This is a glossary update, not code. Steps:

1. Read the existing `CONTEXT.md` structure (`headings`, bullets
   under Pipeline).
2. Add the entry in the same style as adjacent entries
   (`### TermName` heading + short prose paragraph + one
   cross-reference line).
3. `rg -n 'Qualified Lead' src/domains/leads/CONTEXT.md` ⇒ one hit.
4. `rg -n 'Qualified Lead' src/domains/leads/` ⇒ one hit (the
   glossary only — no source files reference it yet; that lands in
   A.2/A.3).

**Intended commit:** `docs(glossary): add Qualified Lead to leads CONTEXT`

### Task A.2 — `OperationalOnboardingState` module (RED)

**Files to create (test):**

- `src/domains/dashboard/__tests__/operational-onboarding.test.ts`
  — first describe block: "buildOperationalOnboarding — milestone
  predicates (slice A)". Tests (12 minimum):
  - brand-new agency: every milestone pending,
    `currentMilestone === "firstTrip"`,
    `nextAction.testId === "next-action-first-trip"`,
    `nextAction.href === "/trips/new"`.
  - one trip, unpublished: `M1` done, `M2` pending,
    `currentMilestone === "firstPublishedTrip"`.
  - one published trip: `M1`, `M2` done, `M3` pending (no leads yet),
    `currentMilestone === "firstCapturedLead"`.
  - at least one `new` lead: `M3` done, `M4` pending,
    `currentMilestone === "firstQualifiedLead"`.
  - first `contacted` lead: `M4` done, `M5` pending,
    `currentMilestone === "firstWonLead"`.
  - first `won` lead with no plan (`wonWithoutPlanCount >= 1`):
    `M5` done, `M6` pending, `currentMilestone === "firstPaymentPlan"`.
  - first `won` lead with a plan (`wonWithoutPlanCount === 0` and
    active plan count > 0, or `wonWithoutPlanCount === 0` after at
    least one close): every milestone done,
    `currentMilestone === "complete"`.
  - cumulative cascade: a `won` lead with `contacted === 0` AND
    `negotiating === 0` must still mark `M4` done (proves that a won
    lead counts as qualified, see spec §4.2).
  - cumulative cascade: a `closedPax >= 1` agency with no contact
    and no negotiation must have `M5` done **AND** `M4` done (the
    cascade is bidirectional because `won` counts as qualified).
  - `nextAction` is `null` when `currentMilestone === "complete"`.
  - pt-BR label sanity: each milestone's `label` matches
    `expect(...).toBe("...")` for the literal strings the spec
    defines ("Primeiro lead capturado", etc.).
  - `href` per milestone matches the spec's deep-link convention
    (`firstQualifiedLead` → `/trips/{tripId}/submissions?submission=...`,
    where `tripId` is the trip of the newest qualifying lead).

**TDD steps:**

1. Create the test file. Run `npm run test --
   src/domains/dashboard/__tests__/operational-onboarding.test.ts`
   — expect red on `Cannot find module '../operational-onboarding'`.
2. Re-run to confirm the red shape: errors are module-resolution
   errors, not test-shape errors.
3. Snapshot the red run count.

**Intended commit (test-first):** `test(dashboard): operational-onboarding module (red, slice A)`

### Task A.3 — `OperationalOnboardingState` module (GREEN)

**Files to create (source):**

- `src/domains/dashboard/operational-onboarding.ts` — pure module
  with the interface described in spec §5 Alternative B. Single
  function `buildOperationalOnboarding(data, now): OperationalOnboardingState`.
  Cumulative cascading inline. Doesn't depend on `now` for shape
  assertions; the `now` parameter is included for forward
  compatibility (the future "first paid installment" milestone may
  need it).

**Files to modify:**

- `src/domains/dashboard/index.ts` — add the new exports:
  `export { buildOperationalOnboarding, type OperationalOnboardingState, type OperationalMilestone } from "./operational-onboarding"`.

**Files to modify (data):**

- `src/domains/dashboard/services/dashboard.ts` — extend
  `DashboardData` with one optional field:
  `firstPlanCreated: boolean` (per spec §4.3 shape (b)). Computed as
  `(closedPax >= 1) && (wonWithoutPlanCount === 0)`. Default to
  `false` in `emptyDashboard()` and set in `loadDashboardData`.
- If the existing
  `selectWonSubmissionsWithoutActivePlan` cannot answer "is there
  any active plan at all", add a tiny
  `selectAnyActivePaymentPlanByAgency` in
  `src/domains/payments/repositories/payment-plans.ts` per spec
  §4.3 shape (a). Decide during this task; default to shape (b) when
  shape (a) requires touching RLS or writing a new query that
  duplicates logic in `selectWonSubmissionsWithoutActivePlan`.

**TDD steps:**

1. Implement `buildOperationalOnboarding` to make every test green.
2. Add the `firstPlanCreated` field on `DashboardData`; update
   `emptyDashboard()` and `loadDashboardData()` assignment.
3. Run targeted tests; expect green.

**Verification commands:**

- `npm run test -- src/domains/dashboard/__tests__/operational-onboarding.test.ts`
  ⇒ all green.
- `npm run test -- src/domains/dashboard/` (full dashboard
  directory) — confirm no regression in `onboarding.test.ts`.

**Intended commit:** `feat(dashboard): add operational-onboarding module`

### Definition of done for slice A

- `npm run lint` clean.
- `npm run test -- src/domains/dashboard/` clean.
- Glossary entry exists at `src/domains/leads/CONTEXT.md` under
  Pipeline.
- `index.ts` exports the new symbols.
- `DashboardData.firstPlanCreated` is computed and tested
  end-to-end.

## Slice B — Dashboard active/first-run UI consumes state

### Task B.1 — `OperationalOnboardingPanel` adapter (RED)

**Files to create (test):**

- `src/app/(app)/dashboard/_components/__tests__/operational-onboarding-panel.test.tsx`
  — render the panel with a `state` prop and assert:
  - when `currentMilestone === "complete"`, the panel renders
    `null` (no chrome left behind).
  - when `currentMilestone !== "complete"`, the panel renders a
    `Panel` with the milestone's `label` as `title` and the next
    action as a `PanelActionLink` whose `href` matches
    `state.nextAction.href`.
  - the next-action `data-testid` is present on the link.
  - when a deep link href contains `?submission=`, the link target
    pointer is preserved (assert the `href` attribute matches the
    full URL with query).

**TDD steps:**

1. Create the test. Run — expect red (component does not exist).
2. Snapshot the red run.

**Intended commit (test-first):** `test(dashboard): operational-onboarding panel (red, slice B)`

### Task B.2 — `OperationalOnboardingPanel` adapter (GREEN)

**Files to create (component):**

- `src/app/(app)/dashboard/_components/operational-onboarding-panel.tsx`
  — presentational panel. Accepts `{ state: OperationalOnboardingState }`.
  Renders `null` when `currentMilestone === "complete"`. Otherwise
  returns a `Panel title={state.nextAction.label}` containing a
  `PanelActionLink href={state.nextAction.href}
  data-testid={state.nextAction.testId}>…</PanelActionLink>`. Uses
  the locked design tokens (Manrope, mono next-action count, hairline
  border on contained surface headers per `docs/design.md` §4).

**Files to modify:**

- `src/app/(app)/dashboard/page.tsx` (or the existing
  `_components/dashboard-active-content.tsx`; whichever currently
  mounts `DashboardChecklist` — verify via ripgrep) — render the new
  panel **after** the existing checklist and **before** the trips
  pipeline. Pass the state built by
  `buildOperationalOnboarding(dashboardData, now)`.

**TDD steps:**

1. Implement the panel. Re-run the test from B.1 — expect green.
2. Confirm the existing `DashboardChecklist` test still passes
   (the new panel is additive, not a replacement).

**Verification commands:**

- `npm run test -- src/app/(app)/dashboard/_components/__tests__/operational-onboarding-panel.test.tsx`
  ⇒ all green.
- `npm run test -- src/app/(app)/dashboard/__tests__/` — confirms
  existing dashboard tests are unaffected.
- `rg -n 'href="#"' src/app/(app)/dashboard/_components/operational-onboarding-panel.tsx`
  ⇒ zero hits (the `AGENTS.md` "Authenticated App Composition"
  rule against placeholder anchors).

**Intended commit:** `feat(dashboard): render OperationalOnboardingPanel`

### Definition of done for slice B

- `npm run lint` clean.
- Dashboard tests pass (existing + new).
- `npm run build` clean (component types must align with
  `PageHeader`/`Panel`/`PanelActionLink` primitives — verify by
  reading each one's `.tsx` signature before the commit).
- No new emoji; pt-BR labels; `min-h-11 md:min-h-9` on the panel
  action link.

## Slice C — Submissions drawer URL state

### Task C.1 — Deep-link wiring (RED)

> **Pre-flight reading (mandatory per `AGENTS.md` nextjs-agent-rules).**
> Read these docs before writing code:
> - `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/page.md`
>   — `searchParams` is a `Promise<{ ... }>`; the page must be
>   `async` (or use `use`) to consume it.
> - `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/use-router.md`
>   — `router.replace` semantics on the client.

**Files to create (test):**

- `src/app/(app)/trips/[tripId]/submissions/__tests__/submissions-searchparams.test.tsx`
  — uses `next/navigation`'s mock pattern already in
  `src/views/trips/manage/submissions/__tests__/SubmissionsTab.test.tsx`.
  Tests:
  - mounting the page with `searchParams = { submission: "abc" }`
    forwards `initialSubmissionId="abc"` to `SubmissionsTab`.
  - mounting with `searchParams = {}` (no `submission`) forwards
    `initialSubmissionId={null}`.
  - mounting with `searchParams = { submission: ["a","b"] }` (array
    shape) coerces to the single string `"a"` (we only honor the
    first segment).
  - on `SubmissionsDrawer` `onClose`, `router.replace` fires with
    the pathname (no query string).
  - on `SubmissionsDrawer` open via interaction after mount, the
    URL is `replace`d to include `?submission=<id>`.
  - the back button (simulated history) does not return to a
    previously open drawer — `router.replace` (not `push`) means
    there is no history entry.

**TDD steps:**

1. Create the test file. Run — expect red on the consumer
   (the test must fail because the page does not read `searchParams`
   and `SubmissionsTab` has no `initialSubmissionId` prop yet).
2. Snapshot the red run.

**Intended commit (test-first):** `test(trips): submissions?submission deep link (red, slice C)`

### Task C.2 — Deep-link wiring (GREEN)

**Files to modify:**

- `src/app/(app)/trips/[tripId]/submissions/page.tsx` — add
  `searchParams: Promise<{ ... }>` to the props, await it, extract
  the single string submission id, pass
  `initialSubmissionId={submissionId ?? null}` to `SubmissionsTab`.
- `src/views/trips/manage/submissions/SubmissionsTab.tsx`:
  1. Add `initialSubmissionId?: string | null` to the props.
  2. Use `useRouter()` from `next/navigation` and `usePathname()`.
  3. Convert drawer-open state from a plain `useState` to
     `useState(initialSubmissionId ?? null)` so the drawer opens on
     mount when the URL has `?submission=`.
  4. Use the existing `useEffect` that loads the submission only if
     the id differs (avoid re-fetch on every render).
  5. Wire `onClose` and open handlers to call `router.replace` —
     on open: `router.replace(${pathname}?submission=${id})`; on
     close: `router.replace(pathname)`.

**TDD steps:**

1. Implement the wiring. Run the test from C.1 — expect green.
2. Run the full submissions test suite — confirm existing
   `SubmissionsTab.test.tsx` and
   `SubmissionsTab.interactions.test.tsx` still pass with the new
   prop defaulting to `null`.

**Verification commands:**

- `npm run test --
   src/app/(app)/trips/[tripId]/submissions/__tests__/submissions-searchparams.test.tsx
   src/views/trips/manage/submissions/__tests__/` ⇒ all green.
- `rg -n 'router\.(push|replace)' src/views/trips/manage/submissions/SubmissionsTab.tsx`
  ⇒ only `router.replace` (no `push`).

**Intended commit:** `feat(trips): support submissions?submission deep link`

### Definition of done for slice C

- `npm run lint` clean.
- `npm run test -- src/app/(app)/trips/[tripId]/submissions/` and
  the views test files all pass.
- `npm run build` clean.
- Back button does not return to drawer state (manual or simulated
  in the test).

## Slice D — Lead payment plan create-later CTA / form

### Task D.1 — Decision: reuse existing action vs new server action

Read `src/domains/leads/actions.ts` (`updateSubmissionStatusAction`
export) and confirm whether the existing action accepts a payment
plan payload when the target status is `won` AND the lead is already
in `won` (idempotent re-submit with plan fields).

- **If yes:** Task D.2 only. CTA posts the action with
  `status: "won"` and the plan payload; on success the dashboard's
  revalidation reports `firstPlanCreated === true`.
- **If no:** ship a thin
  `createPaymentPlanForSubmissionAction` in
  `src/domains/payments/actions.ts`. Pattern mirrors
  `archiveActivePaymentPlanForSubmissionAction` (already exists per
  `submissions-drawer.tsx:21`). Schema is a single object
  `{ submissionId, paymentPlan: PaymentPlanFormFieldsInput }`. RLS +
  ownership via the same agency_id check as `updateSubmissionStatusAction`.

Decide BEFORE Task D.2; record the decision in `work.md`.

### Task D.2 — `LeadPaymentPlanSection` create-later CTA (RED)

**Files to modify (test):**

- `src/components/trips/__tests__/lead-payment-plan-section.test.tsx`
  — extend with a new describe block
  "LeadPaymentPlanSection — create-later CTA":
  - when `status` is `won` and `paymentPlanBundle` is `null` AND
    `canCreatePlan` is `true`, the `NoPlanPanel` renders a "Criar
    plano" button (`data-testid="lead-payment-plan-cta-create"`).
  - clicking the button swaps the panel body for the
    `PaymentPlanForm` (form is rendered, "Criar plano" button is
    gone).
  - submitting the form calls the `onCreatePlan` callback (passed
    from the parent) with the form's payload.
  - cancel reverts to the default "Crie o plano…" body.
  - when `canCreatePlan` is `false` (out of scope / wrong role),
    the CTA is hidden (regression: if the seam needs to disappear
    for non-admin roles, the right primitive is the disabled
    affordance per `AGENTS.md` "Authenticated App Composition").

**TDD steps:**

1. Extend the test. Run — expect red on the new assertions
   (CTA absent, form not mounted on click).
2. Snapshot the red run.

**Intended commit (test-first):** `test(trips): lead-payment-plan-section create CTA (red, slice D)`

### Task D.3 — Create-later CTA (GREEN)

**Files to modify:**

- `src/components/trips/lead-payment-plan-section.tsx`:
  1. Add `canCreatePlan?: boolean` and `onCreatePlan?: (...) => void
     | Promise<void>` props (default `false` / no-op for
     test-friendliness).
  2. In `NoPlanPanel`, conditionally render a `Button
     data-testid="lead-payment-plan-cta-create"
     onClick={() => setShowForm(true)}` above the helper
     paragraph, gated by `canCreatePlan`.
  3. When `showForm` is `true`, mount the shared `PaymentPlanForm`
     (`totalCents` from a new prop — pass the lead's `partySize *
     tripPriceCents` from the call site, or `0` if unknown and let
     the shared form's `makePaymentPlanFormFieldsSchema(0)` refuse
     non-zero deposits). On submit, call `onCreatePlan(payload)`;
     on cancel, `setShowForm(false)`.
  4. Compose only from the existing UI primitive set
     (`Panel`, `Button`, `PaymentPlanForm`); no new primitive.
- `src/components/trips/submissions-drawer.tsx` — pass
  `canCreatePlan` (derived from the same agency role the
  `canCreateManual` flag uses, available on
  `SubmissionsTab`'s props) and `onCreatePlan` (a small async
  function that calls the chosen server action with the existing
  `submissions/drawer` submission id + payload, then refetches).

**Files to modify (if D.1 chose to add a server action):**

- `src/domains/payments/actions.ts` — add
  `createPaymentPlanForSubmissionAction` per D.1's "if no" branch.
- `src/domains/payments/__tests__/` — add the server-action test
  per `AGENTS.md` "Testing Guidelines" §Server actions.

**TDD steps:**

1. Implement the CTA in the section.
2. Wire the submission drawer.
3. Run the test from D.2 — expect green.
4. Run the full component test suite — confirm existing 19+ tests
   still pass.

**Verification commands:**

- `npm run test -- src/components/trips/__tests__/lead-payment-plan-section.test.tsx`
  ⇒ all green.
- `npm run test -- src/components/trips/__tests__/submissions-drawer.test.tsx`
  ⇒ green (or added coverage as needed).
- `rg -n 'PaymentPlanForm' src/components/trips/lead-payment-plan-section.tsx`
  ⇒ exactly one import (no duplication).

**Intended commit:** `feat(payments): inline create-plan CTA in LeadPaymentPlanSection`

### Definition of done for slice D

- `npm run lint` clean.
- All touched test files pass.
- `npm run build` clean.
- The CTA satisfies the locked design rules: pt-BR label
  "Criar plano", no emoji, `min-h-11 md:min-h-9` on the button,
  Panel container, no helper text removed.

## Slice E — Loading / a11y / manual QA verification

### Task E.1 — Loading-state parity on `/dashboard`

If the dashboard route has a `loading.tsx` (verify with
`ls src/app/(app)/dashboard/loading.tsx`), ensure the new panel has a
corresponding skeleton block:

- a `Panel`-shaped skeleton (hairline + `Panel`-like block)
- a "next-action" skeleton inside (`h-4 w-20 rounded-full` is fine)

If `dashboard/loading.tsx` does not currently exist, this task is a
no-op (the existing surface has no `loading.tsx` and adding one is out
of the cycle scope).

### Task E.2 — A11y regression on the new panel

**Files to create:**

- `src/app/(app)/dashboard/_components/__tests__/operational-onboarding-panel.a11y.test.tsx`
  — render the panel with a `state`, assert:
  - the panel link is keyboard-focusable and has a visible
    focus style (smoke test against `focus-visible:ring-*`
    classes).
  - the panel link exposes an accessible name equal to the
    `nextAction.label`.

### Task E.3 — Manual / dogfood verification

**Conditional** based on coordinator preference:

- If coordinator requests a Tier-2 report, create
  `feature-work/operational-onboarding/dogfood-2026-07-08.md`
  with a manual walk through: brand-new agency → first trip → first
  published → first captured lead → first qualified → first won →
  first plan. Record screenshot paths under
  `.dogfood/sessions/operational-onboarding/screenshots/`.
- If no request, write a single-line entry in `work.md`: "no
  dogfood — cycle scope is dashboard state + UI chrome + CTA wiring;
  no behavioral visual change beyond the new panel".

### Task E.4 — Final verification commands

Run in order; record outcomes in `work.md`:

1. `npm run lint` ⇒ clean.
2. `npm run test -- src/domains/dashboard/ src/app/(app)/dashboard/
   src/app/(app)/trips/[tripId]/submissions/
   src/components/trips/ src/views/trips/manage/submissions/`
   ⇒ all green.
3. `npm run test:coverage` ⇒ thresholds hold
   (`lines/statements/functions ≥ 75%`, `branches ≥ 70%`).
4. `npm run build` ⇒ clean.
5. `rg -n 'SubmissionStatus.*pending_followup' src/domains/leads/`
   ⇒ no new occurrence outside the existing
   `INTERESTED_STATUSES` set (the cycle reaffirms the rejection).
6. `rg -n 'font-display' src/app/(app)/dashboard/_components/operational-onboarding-panel.tsx`
   ⇒ zero hits (no new typography role; spec §10 forbids new roles).
7. `rg -n 'router\.push' src/views/trips/manage/submissions/SubmissionsTab.tsx`
   ⇒ zero hits (drawer state must use `replace`, never `push`).
8. `rg -n 'href="#"' src/app/(app)/dashboard/_components/operational-onboarding-panel.tsx`
   ⇒ zero hits (the `AGENTS.md` "Authenticated App Composition"
   anti-rule).
9. `rg -n '✅|📊|🎉' src/app/(app)/dashboard/_components/operational-onboarding-panel.tsx`
   ⇒ zero hits (no emoji per `AGENTS.md` §Microcopy).

**Intended commit:** `chore(cycle): operational-onboarding work journal + CURRENT.md`

## Definition of Done for the cycle

- All six PR commits land atomically with conventional prefixes.
- The cycle branch rebase-clean on `feat/operational-onboarding`
  with the cycle pointer updated in `CURRENT.md` to remove the
  pointer line at merge time (per `AGENTS.md` Phase 5).
- Coverage thresholds hold.
- The PR body links the spec, plan, journal, glossary update, and
  any optional dogfood report.
- On PR merge, perform the archive moves per `AGENTS.md` Phase 5:
  - `git mv docs/superpowers/specs/2026-07-08-operational-onboarding-design.md docs/superpowers/specs/archive/`
  - `git mv feature-work/operational-onboarding/{plan,work}.md docs/archive/2026-07-operational-onboarding/`
  - `CURRENT.md`: pointer line removed.
  - `git worktree remove .worktrees/operational-onboarding` (if a
    worktree was used).
