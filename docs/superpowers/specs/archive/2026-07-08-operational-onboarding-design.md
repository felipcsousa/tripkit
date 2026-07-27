---
title: Operational Onboarding to First Qualified Lead and First Plan
status: Locked
date: 2026-07-08
cycle: operational-onboarding
---

# Operational Onboarding to First Qualified Lead and First Plan

## 1. Problem

A brand-new Brazilian travel agency opens TripKit already knowing how to make
a trip and share a public form. What they don't know is **what to do next**,
and the product currently answers that only up to the moment they share a
link:

- `src/domains/dashboard/onboarding.ts` produces a linear and broad
  4-step checklist ending at "Confirme seu primeiro viajante". The
  checklist tracks capture and closed traveler, but it does not name
  or drive qualification or first payment plan, and it does not make
  the receivables deep link / create-later path actionable.
- The `WonWithoutPlanPanel` in `/receivables` already lists won leads with
  no active plan and **links to
  `/trips/{trip_id}/submissions?submission={submission_id}` to "Criar
  plano"** — but `submissions/[tripId]/page.tsx` does not consume the
  `submission` query param and the local drawer state in
  `SubmissionsTab` has no way to pick it up, so the deep link is a dead
  click.
- `LeadPaymentPlanSection` shows "Ganho sem plano" but offers no
  create-later CTA. Operators who close a lead without a plan (the
  common case from WhatsApp) have to navigate away from the drawer,
  find the lead again, then dig into the same form by another path.

The result is an onboarding gap between two product moments that already
exist on screen: "I got a lead" and "I closed a lead with a plan". New
operators describe the product as "good at listing trips, hard to know
what to do with a lead". Conversion from captured lead → closed lead →
first plan is the operational proof of value the product needs in the
agent's first session.

## 2. Goals

1. Promote "first captured lead → first qualified lead → first payment
   plan" to an explicit, dashboard-driven onboarding track that survives
   the moment a single submission exists and stays useful across the
   early wins of a new agency.
2. Wire the `WonWithoutPlanPanel` "Criar plano" deep link into the
   submissions drawer so the operator lands on the right lead with the
   drawer already open — closing a real UX gap, no extra clicks.
3. Inline the create-plan CTA inside `LeadPaymentPlanSection` so an
   operator who is already inside a lead drawer with a won lead and no
   plan can complete the next step in one place, using the shared
   `PaymentPlanForm` and the existing status-action seam.
4. Define **Qualified Lead** as a product milestone (a counting predicate
   over existing statuses), not a new pipeline status — see §6 and the
   `src/domains/leads/CONTEXT.md` glossary update.
5. Keep the change coherent and scoped: one domain module, one new
   dashboard panel section, one URL-state extension on the submissions
   route, one CTA in the existing payment plan section. No schema, no
   new enum, no analytics package.

## 3. Non-goals

- **No new `SubmissionStatus` enum value.** The existing
  `new | contacted | negotiating | won | lost` pipeline stays as-is.
  `pending_followup` is **not** introduced; it is referenced only in
  the legacy `INTERESTED_STATUSES` set in
  `src/domains/dashboard/services/dashboard.ts` and is out of scope
  here.
- **No schema migration.** No new tables, columns, or RLS policies. All
  data needed by the new module is already present on
  `trip_submissions` and computed by the existing aggregation in
  `services/dashboard.ts`.
- **No analytics package.** Onboarding completion is observed by
  reading the dashboard data the request already loads — no separate
  analytics call, no new SDK.
- **No broad dashboard redesign.** The new module renders inside the
  existing dashboard panels (a section the existing
  `DashboardChecklist` already exposes for the linear track). The
  composition rules in `AGENTS.md` "Authenticated App Composition"
  continue to hold: `PageHeader`, `Panel`, `PanelActionLink`,
  `EmptyState`, no `href="#"`, no emoji, no extra CTAs competing with
  the page header.

## 4. Domain vocabulary

### 4.1 Milestones (NEW — defined here, glossary-linked)

The cycle introduces six operational milestones an agency passes through
to reach its first end-to-end proof of value. Each milestone is a
**predicate** over existing domain data; no new status, no new field.

| Milestone              | Definition (counts over existing data) |
| ---------------------- | --------------------------------------- |
| `M1_firstTrip`         | `dashboardData.trips.length >= 1` |
| `M2_firstPublishedTrip`| `dashboardData.metrics.publishedCount >= 1` |
| `M3_firstCapturedLead` | `dashboardData.metrics.newLeads + pendingFollowUps >= 1` (or `interestedCount >= 1` on any displayed trip) |
| `M4_firstQualifiedLead`| At least one submission in `contacted` or `negotiating` (or `won` — see §6) |
| `M5_firstWonLead`      | `dashboardData.metrics.closedPax >= 1` |
| `M6_firstPaymentPlan`  | Either an active payment plan exists for any submission, **or** `dashboardData.wonWithoutPlanCount` transitioned from `> 0` to `0` after plan creation |

> **Cumulative semantics.** As with the existing
> `buildOnboardingSteps` function, milestones cascade: `M_i` is done
> only if `M_(i-1)` is also done. A closed lead (`M5`) necessarily
> passed through `M4`, so `M5 === true` implies `M4 === true` even if
> the contacted/negotiating row is no longer in the active set.

### 4.2 `QualifiedLead` (NEW — product milestone, not a status)

A submission counts as **qualified** for onboarding purposes at the
moment it transitions to either `contacted` or `negotiating`. `won` also
counts as qualified because a won lead is qualified and then closed —
this is what makes the cumulative cascade above provable. The glossary
definition lives in `src/domains/leads/CONTEXT.md` under Pipeline
("Qualified Lead"). It is **not** a stored pipeline status, **not** a
new enum, and **not** a marketing term — it is the dashboard-side
counter that powers `M4_firstQualifiedLead` and an onboarding label
displayed in `pt-BR` ("Lead qualificado").

### 4.3 First Active Plan Signal (NEW — minor data extension)

`M6_firstPaymentPlan` needs to know whether *any* active payment plan
exists in the agency today. Two viable signal shapes:

- **(a)** A new boolean field on `DashboardData` (e.g.
  `hasAnyActivePlan: boolean`) computed by a single count query against
  the existing `payment_plans` table via
  `selectWonSubmissionsWithoutActivePlan` — **the inverse** is more
  useful. We prefer an existing count and compare it to
  `wonWithoutPlanCount`.
- **(b)** A `firstPlanCreated: boolean` boolean flag derived
  per-render from `M5_firstWonLead && (wonWithoutPlanCount === 0 ||
  hasAnyActivePlan)`.

The plan (§B in the implementation plan) picks shape (b) first and adds
shape (a) only if the existing repository query cannot answer it in O(1)
without an N+1. The `selectWonSubmissionsWithoutActivePlan` query
already returns rows for an agency; if `wonWithoutPlanCount === 0`
after-at-least-one-won-lead, the agency has at least one plan for every
won submission. The dispatcher decides between the two during slice A
of execution; this is the only data-shape decision left open.

## 5. Alternatives considered

### A. Linear 5th-and-6th-step appended to the existing checklist

Extend `buildOnboardingSteps(data)` to add two more steps:
"Qualifique seu primeiro lead" and "Crie seu primeiro plano".

- **Pro:** smallest possible change (one function, one block in the
  UI); no new module; no new field anywhere.
- **Con:** the resulting list has 6 steps gated by 6 different
  predicates with different sources (some on `trips`, some on
  submissions, some on payment plans). The cumulative cascading breaks
  the function's single-purpose design and increases its size past
  the threshold where a single `buildOnboardingSteps` is legible. The
  future "first traveler outreach" or "first paid installment"
  milestones would re-trigger the same growth.
- **Con:** the existing checklist is **intentionally** linear and
  stops being useful once the agency has any submission. Appending
  more steps to a list the agency has already crossed turns a done
  checklist into stale UI chrome.

### B. **Milestone + next-action module backed by dashboard domain (RECOMMENDED)**

A small pure module in the dashboard domain
(`src/domains/dashboard/operational-onboarding.ts`) that exports:

```ts
export type OperationalMilestone =
  | "firstTrip" | "firstPublishedTrip" | "firstCapturedLead"
  | "firstQualifiedLead" | "firstWonLead" | "firstPaymentPlan"

export interface OperationalOnboardingState {
  currentMilestone: OperationalMilestone | "complete"
  milestones: Record<OperationalMilestone, {
    done: boolean
    label: string
    href: string
  }>
  nextAction: {
    label: string
    href: string
    /** Stable data-testid for the dashboard "next action" affordance. */
    testId: string
  }
}

export function buildOperationalOnboarding(
  data: DashboardData,
  now: Date,
): OperationalOnboardingState
```

The dashboard page renders an `OperationalOnboardingPanel` (a
`Panel` per the locked design contract) that consumes the state.

- **Pro:** single source of truth for operational onboarding,
  coexisting with the existing `buildOnboardingSteps` (which stays in
  place for the linear "first trip / first published" checklist during
  the truly-empty agency state).
- **Pro:** future-proof: adding "first paid installment" or "first
  traveler" outreach milestones is a one-line predicate addition to
  the new module, not a function rewrite.
- **Pro:** testable as a pure function in
  `src/domains/dashboard/__tests__/operational-onboarding.test.ts`
  using the same `makeData(...)` test factory pattern the existing
  `onboarding.test.ts` already uses.
- **Pro:** the dashboard panel surfaces a **next action** with a
  stable `data-testid`, which lets dogfood tests confirm the user sees
  the right CTA on the right dashboard state without scraping copy.
- **Con (mitigated):** introduces a small new surface
  (`OperationalOnboardingPanel`) and a new domain module
  (`operational-onboarding.ts`). Both ship with colocated tests; the
  total new surface is well under any reuse threshold we have today.
- **Con (mitigated):** requires resolving `M6` first-plan signal
  (§4.3). This is a known minor data-shape decision the plan
  resolves in slice A.

### C. Embed the operational track entirely inside the `SubmissionsTab`

Skip the dashboard and put the "next action" CTA inside the trip
submissions tab.

- **Pro:** no new dashboard surface; everything the agent needs is on
  the one trip page.
- **Con (rejected):** the operational track is **cross-trip**: a new
  agency with two trips needs to see the milestone at the
  **agency** level, not per trip. Hiding it inside a single trip's
  submissions makes the cohort "first captured lead from any trip"
  invisible until the agent visits every trip individually.
- **Con (rejected):** duplicates the deep-link wiring (the submissions
  drawer deep link is the same deep link the dashboard CTA would
  share; but without the dashboard CTA the operator has no entry
  point).

**Decision:** B, with the cumulative cascading adopted from the
existing `buildOnboardingSteps` so the new module does not regress the
linear checklist's invariant.

## 6. Design decisions

### 6.1 No new pipeline status (re-confirmation)

The dashboard-domain module reads `won | lost | contacted | negotiating |
new` exactly as `services/dashboard.ts` already aggregates them. The
"Qualified Lead" milestone is **a derived counter**, not a stored
column. The leads-domain glossary gains a single entry under Pipeline
("Qualified Lead") that maps the milestone to the existing statuses;
nothing in `schemas/submission.ts` or in `services/lead-pipeline.ts`
changes.

### 6.2 Dashboard surface locality

The new panel is rendered **inline within the authenticated dashboard
page**, after the existing `DashboardChecklist` panel and before the
trips pipeline. This keeps the deep-link and the create-plan CTA on the
same screen the operator looks at after their first win. The panel
disappears entirely (renders `null`) when every milestone is done so a
mature agency never sees operational-onboarding chrome.

### 6.3 Submissions drawer URL state

`/trips/[tripId]/submissions?submission={submissionId}` is the canonical
deep link. The page accepts `searchParams`, passes the initial
`submissionId` to `SubmissionsTab`, and `SubmissionsTab` opens the
drawer on mount when an initial id is present, then `router.replace`s
the URL on open/close to keep the link canonical and shareable. This
requires reading the Next.js `page.md` docs at execution time
(`searchParams: Promise<{ ... }>`) per `AGENTS.md` nextjs-agent-rules.

### 6.4 Create-later CTA inside `LeadPaymentPlanSection`

`LeadPaymentPlanSection` already renders a `NoPlanPanel` (title "Ganho
sem plano", body "Crie o plano para acompanhar vencimentos e baixas.").
We add an inline `Button` "Criar plano" that mounts the shared
`PaymentPlanForm` (collapsed → expanded pattern, same as the existing
lead-status-change dropdown). On submit, the form calls
`updateSubmissionStatusAction` with the existing `paymentPlan` payload
shape (the seam `LeadStatusChangeDropdown` already uses for
"create-with-won") plus the plan fields. **No new server action is
preferred** — the existing action already accepts a plan payload when
target is `won`. If execution shows the existing action cannot cover
the "add plan to an already-won lead" case, a small
`createPaymentPlanForSubmissionAction` server action in
`src/domains/payments/actions.ts` is the fallback (out of scope to
decide here).

### 6.5 `Qualified Lead` glossary update (RE-CONFIRMATION)

`src/domains/leads/CONTEXT.md` gains a glossary-only entry under
Pipeline: "Qualified Lead — product milestone that a submission has
reached once its status is `contacted` or `negotiating` (`won` also
counts, since a won lead is a qualified lead that was closed). It is
not a stored pipeline status." The dashboard-domain design consumes
that definition when it derives the `firstQualifiedLead` milestone;
the glossary itself stays implementation-free.

## 7. Product flow

### 7.1 New agency (no submissions yet)

`buildOnboardingSteps` continues to gate `M1`, `M2`. The new
`buildOperationalOnboarding` module reports `currentMilestone === "firstTrip"`
with a single-panel "Próximo passo: crie sua primeira viagem" linking to
`/trips/new`. Both panels render in their respective slots; the
checklist is the larger contract (5 locked fixed fields, panel +
helper), the operational panel is the smaller next-action widget.

### 7.2 First submission has arrived

The dashboard's `dashboardData.metrics` reports `newLeads >= 1`.
`buildOperationalOnboarding` shifts to `firstCapturedLead` and renders
the next-action "Qualifique seu primeiro lead" pointing to the open
submissions tab. CTA click navigates to
`/trips/{tripId}/submissions?submission={submissionId}` for the
newest `new` submission.

### 7.3 First qualified lead

The submission was moved to `contacted` or `negotiating`. The
dashboard re-derives state on the next request (no client polling);
`currentMilestone === "firstQualifiedLead"`, next-action "Confirme seu
primeiro viajante" opens the trip's submissions with the latest
qualified lead.

### 7.4 First closed lead without a plan

`closedPax >= 1` but `wonWithoutPlanCount >= 1`. The operational panel
renders `currentMilestone === "firstPaymentPlan"`, next-action "Crie
seu primeiro plano" pointing to
`/trips/{tripId}/submissions?submission={submissionId}`. The
submissions page opens the drawer immediately; the drawer's
`LeadPaymentPlanSection` now shows a "Criar plano" CTA that mounts
the shared `PaymentPlanForm`. Submit creates the plan and the
drawer auto-refreshes; the dashboard's next request reports
`M6_firstPaymentPlan === true` and the panel disappears.

### 7.5 First closed lead **with** a plan (the common expected path)

When the won transition is created **with** the payment plan payload
(via `LeadStatusChangeDropdown`), no `wonWithoutPlanCount` row exists.
`M6` is satisfied immediately. The `WonWithoutPlanPanel` does not show
on `/receivables` because there are no won-without-plan rows.

## 8. Architecture / seams (codebase-design vocabulary)

### 8.1 The new domain module — deep module, narrow interface

`src/domains/dashboard/operational-onboarding.ts` is a **deep module**:
a small public surface (`buildOperationalOnboarding`,
`OperationalOnboardingState`) that hides a deliberate interior
(predicates per milestone, next-action selection, cumulative cascade).
The interface is **declared in terms of public domain types only** —
`DashboardData`, `OperationalMilestone` — so no consumer needs to know
which metrics are summed, which statuses count toward qualified, or how
the cascade is implemented. A new milestone in the future is a one-line
predicate inside the module.

### 8.2 The dashboard panel — adapter at the seam

`src/app/(app)/dashboard/_components/operational-onboarding-panel.tsx`
is an **adapter** at the seam between the pure domain module and the
composed dashboard. It takes the state, returns markup composed from
locked primitives (`Panel`, `PanelActionLink`, `EmptyState` per
`docs/design.md` §4). If the design language changes, only this file
re-renders; the domain module does not move.

### 8.3 Submissions drawer deep link — locality-of-state

`SubmissionsTab` currently holds its drawer-open state in local
component state. The deep link introduces **a route-owned seam**: the
`page.tsx` reads `searchParams`, hands an initial `submissionId` to
`SubmissionsTab`, and `SubmissionsTab` mirrors state back into the URL
via `router.replace`. The component remains presentational; the URL is
the single source of truth. This is the same pattern
`docs/design.md` §5 uses for filter pills and status tabs.

### 8.4 Create-later CTA — leverage via existing shared form

`LeadPaymentPlanSection` does **not** reinvent the payment plan form.
It composes the existing `PaymentPlanForm` from
`src/components/payments/payment-plan-form.tsx` — the same form
component the won-status transition already composes. This is **deep
reuse**: one form, one validation, one set of edge cases
(`makePaymentPlanFormFieldsSchema` lives in the payments domain). The
section grows by one collapsed/expanded toggle; the form itself is
unchanged.

### 8.5 Glossary update — locality of language

`Qualified Lead` is defined in `src/domains/leads/CONTEXT.md` (the
leads domain owns the pipeline vocabulary) even though the **predicate**
lives in the dashboard domain. The dashboard module imports the
domain-internal type via the public barrel of `@/domains/leads`, never
from leads domain internals. This respects the existing
"domain-anatomy" rule in `AGENTS.md` "Project Structure & Module
Organization".

## 9. Data model

**No migration. No new columns. No new tables.** All data needed by the
new module is computable from `DashboardData` as
`services/dashboard.ts` already produces it.

- `M1`–`M5` are computable from `trips.length`, `metrics.*`, and the
  counts already aggregated in `aggregateAgencySubmissions`.
- `M6` requires `wonWithoutPlanCount` (already on `DashboardData`)
  plus a `hasAnyActivePlan` boolean. The boolean is computed by a
  **new** lightweight helper that calls
  `selectWonSubmissionsWithoutActivePlan` (already exists in
  `src/domains/payments/repositories/payment-plans.ts`) and compares
  the result to the agency's won submissions — see §4.3 for the
  decision path.
- The submissions drawer URL state is exactly the existing
  `?submission={id}` query parameter format already produced by
  `won-without-plan-panel.tsx` line 92.

The Supabase migration directory (`supabase/migrations/`) is **not**
touched.

## 10. UX / copy guardrails

- **Microcopy tone.** "Professional, Welcoming, and Direct" per
  `AGENTS.md` "Frontend UX Rules" §Microcopy. No emoji. pt-BR labels
  for user-facing strings. English comments and type names.
- **Labels (pt-BR):** "Lead qualificado" (definition term),
  "Primeiro lead capturado", "Primeiro lead qualificado",
  "Primeiro lead ganho", "Primeiro plano de pagamento".
- **Next-action label format:** "Qualifique seu primeiro lead" (verb +
  count + object). Matches the existing
  `buildOnboardingSteps` voice ("Crie sua primeira viagem",
  "Publique sua viagem").
- **Empty state.** When all milestones are done, the operational
  panel renders `null`. No celebration copy, no dismissed chrome —
  matches the existing agency-first session after checklist is done
  pattern in `docs/design.md` §4.
- **Touch targets on the new CTA.** "Criar plano" inside the
  drawer uses `min-h-11 md:min-h-9` per `AGENTS.md` "Mobile UX"
  §Touch targets.
- **No emoji in the new UI surface.** Per `AGENTS.md` "Frontend UX
  Rules" §Microcopy and "Authenticated App Composition" §Empty states.
- **Composition rules.** Panel header (if any) and primary CTA follow
  the rules in `AGENTS.md` "Authenticated App Composition": the page
  `PageHeader` continues to own the primary page CTA, the new panel
  only renders its own panel-action link.

## 11. Testing strategy

All four slices follow TDD: red → green → refactor. Spec classes:

1. **Domain / business logic** — pure unit tests for
   `buildOperationalOnboarding` in
   `src/domains/dashboard/__tests__/operational-onboarding.test.ts`,
   following the existing
   `src/domains/dashboard/__tests__/onboarding.test.ts` factory
   pattern (`makeData(...)`).
2. **Server actions** — mock the Supabase client and verify the
   action correctly forwards a plan payload (if a small new
   `createPaymentPlanForSubmissionAction` is needed). Existing
   patterns in `src/domains/leads/__tests__/actions-*.test.ts`.
3. **React components** — render `OperationalOnboardingPanel` with
   crafted state; assert the `nextAction` testid is present, the
   `href` matches, and the panel renders `null` when `currentMilestone
   === "complete"`. Pattern follows
   `src/components/trips/__tests__/lead-payment-plan-section.test.tsx`.
4. **URL state** — render `SubmissionsTab` with an
   `initialSubmissionId` prop; assert `SubmissionsDrawer` opens with
   the right id and a `router.replace` is fired on close. Mock
   `next/navigation`'s `useRouter` and `usePathname` per the existing
   `SubmissionsTab.test.tsx` pattern.
5. **Accessibility** — add
   `.a11y.test.tsx` for the new panel, checking the panel links have
   visible focus styles and a screen-reader name.
6. **Security regression** — no new Zod schema, no new server action
   surface (the fallback action only adds a thin endpoint if §6.4
   requires it). The existing `AGENTS.md` security policy on `.max()`
   before `.regex()` continues to hold because the schema is reused.

## 12. Approval gate

Production code (slice A onward) requires an explicit go-ahead from
the coordinator (per the writing-plans skill, a plan is not code).
This spec is **Draft (post-brainstorming, pre-plan)**. After coordinator
convergence (or a `grill-me` review), the status flips to **Locked**,
the plan and journal ship in `feature-work/operational-onboarding/`,
and execution begins on a fresh cycle branch.

Until the coordinator approves:

- `feature-work/operational-onboarding/plan.md` is a plan, not a code
  change request.
- `docs/superpowers/specs/2026-07-08-operational-onboarding-design.md`
  is the design record, not the implementation.
- `CURRENT.md` is updated to point to the new cycle but `branch`
  remains `felipcsousa/product-gaps-review` (the working tree this
  spec was authored on), not a new cycle branch — the cycle branch
  is created at execution time per `AGENTS.md` worktree policy.

## 13. Rollout

Once approved and executed, the cycle ships in one PR with these
atomic commits in this order:

1. `docs(glossary): add Qualified Lead to leads CONTEXT`
   (`src/domains/leads/CONTEXT.md`).
2. `feat(dashboard): add operational-onboarding module`
   (`src/domains/dashboard/operational-onboarding.ts`,
   `index.ts`, `__tests__/operational-onboarding.test.ts`).
3. `feat(dashboard): render OperationalOnboardingPanel`
   (panel + adapter + dashboard page wiring + tests).
4. `feat(trips): support submissions?submission deep link`
   (`page.tsx` accepts `searchParams`, `SubmissionsTab` reads/mirrors
   them; tests).
5. `feat(payments): inline create-plan CTA in LeadPaymentPlanSection`
   (shared `PaymentPlanForm`, optional thin server action, tests).
6. `chore(cycle): operational-onboarding work journal + CURRENT.md`.

Coverage thresholds hold (lines/statements/functions ≥ 75%,
branches ≥ 70% per `AGENTS.md` "Testing Guidelines"). Targeted
verification (`npm run lint`, `npm run test`,
`npm run test:coverage`, `npm run build`) runs per the work journal.

## 14. Risks

- **`M6` first-plan signal resolution.** §4.3 leaves shape (a) vs (b)
  to the implementer, with the existing repository query as the
  deciding evidence. If both shapes are feasible, prefer (b) for
  minimal new surface.
- **Drawer URL state thrash.** `router.replace` on every open/close
  can pollute browser history if implemented carelessly. The plan
  pins the implementation to `replace`, never `push`, and adds a
  regression test that the back button never returns to the drawer
  state.
- **No new status — confirmation drift.** A future contributor may
  re-introduce `pending_followup` as a real status and break the
  `INTERESTED_STATUSES` set already containing it. The plan rejects
  this drift in §3 and the glossary locks the existing 5-value
  pipeline.
- **Cumulative cascade regression.** The existing
  `buildOnboardingSteps` fixed a bug where closed-but-not-interested
  produced a non-visually-cascade-able step. The new module inherits
  the same cascade discipline; its unit tests have the same
  regression-style coverage as
  `src/domains/dashboard/__tests__/onboarding.test.ts:39-50`.
