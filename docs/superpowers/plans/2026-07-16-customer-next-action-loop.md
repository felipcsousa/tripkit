# Customer Next-Action Loop — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn Customer 360 into a context + next-action router (honest deep links, clarified labels, map-teaching copy) without adding sale/collection mutations on the fiche.

**Architecture:** Pure `deriveCustomerNextAction` over the 360 view model (+ won-without-plan target from submissions × `selectSubmissionIdsWithActivePlan`). `CustomerNextActionBlock` replaces passive insight-only description with one primary CTA. Receivables honors `?traveler=` via `travelerId` filter on installment queries + filter chip. Labels rename submission counts away from "Viagens". No second workbench.

**Tech Stack:** Next.js App Router, Vitest + Testing Library, existing `InsightCallout`, `Button`+`Link`, `PanelActionLink`, payments/travelers domains.

**Spec:** `docs/superpowers/specs/2026-07-16-customer-next-action-loop-design.md`

---

## File map

| File | Role |
|------|------|
| `src/domains/travelers/services/customer-next-action.ts` | **Create** — client-safe next-action contract, derivation, and submission-target pick helpers |
| `src/domains/travelers/services/__tests__/customer-next-action.test.ts` | **Create** — complete pure-function priority, copy, date, and href coverage |
| `src/domains/travelers/services/customer-detail.ts` | **Modify** — load won-without-plan and follow-up targets; extend `CustomerDetail360` |
| `src/domains/travelers/services/__tests__/customer-detail.test.ts` | **Modify** — mock active-plan lookup and assert target selection |
| `src/domains/travelers/server.ts` | **Modify** — export the extended server-side detail type if required by the adapter |
| `src/components/customers/customer-detail-adapters.ts` | **Modify** — carry targets and derive the view-model `nextAction` |
| `src/components/customers/__tests__/customer-detail-adapters.test.ts` | **Modify** — target pass-through and deterministic next-action adapter assertions |
| `src/components/customers/customer-next-action-block.tsx` | **Create** — signal + single primary CTA block |
| `src/components/customers/__tests__/customer-next-action-block.test.tsx` | **Create** — collect/create-plan/follow-up/null rendering and locked hrefs |
| `src/components/customers/customer-detail-view.tsx` | **Modify** — replace `CustomerInsightBanner`; demote/hide WhatsApp for collect |
| `src/components/customers/__tests__/customer-detail-view.test.tsx` | **Modify** — next-action composition, no passive duplicate banner, WhatsApp demotion |
| `src/components/customers/customer-insight-banner.tsx` | **Delete** — superseded by the next-action block |
| `src/components/customers/__tests__/customer-insight-banner.test.tsx` | **Delete** — old insight-only behavior is replaced, not retained in parallel |
| `src/domains/payments/repositories/payment-installments.ts` | **Modify** — optional traveler filters on overdue/pending and paid-month queries |
| `src/domains/payments/repositories/__tests__/payment-installments.test.ts` | **Modify** — query-filter regression coverage |
| `src/app/(app)/receivables/page.tsx` | **Modify** — parse/validate `traveler`, load chip name, filter all datasets, scope totals |
| `src/app/(app)/receivables/_components/traveler-filter-chip.tsx` | **Create** — clearable traveler chip preserving `period` |
| `src/app/(app)/receivables/_components/__tests__/traveler-filter-chip.test.tsx` | **Create** — label, clear href, and no-invalid-link coverage |
| `src/app/(app)/receivables/_components/receivables-empty.tsx` | **Modify** — honest filtered-empty copy |
| `src/app/(app)/receivables/_components/types.ts` | **Modify** — retain `traveler_id` in the UI projection used by the won-without-plan filter |
| `src/app/(app)/receivables/_components/__tests__/won-without-plan-panel.test.tsx` | **Modify** — fixtures include `traveler_id` |
| `src/app/(app)/receivables/_components/__tests__/receivables-list.test.tsx` | **Modify** — fixtures include `traveler_id`; preserve panel behavior |
| `src/app/(app)/receivables/__tests__/page.test.tsx` | **Create** — valid/invalid traveler query integration assertions and filtered data/panel behavior |
| `src/components/customers/travelers-directory-columns.ts` | **Modify** — `Inscrições` and `Última atividade` labels |
| `src/components/customers/customer-summary.tsx` | **Modify** — mobile singular/plural "inscrição/inscrições" copy |
| `src/components/customers/__tests__/customer-summary.test.tsx` | **Modify** — label regression assertions |
| `src/components/customers/customer-trips-panel.tsx` | **Modify** — `Viagens de interesse` title + `viagem/viagens` counter + `Nenhuma viagem de interesse ainda…` empty copy |
| `src/components/customers/__tests__/customer-trips-panel.test.tsx` | **Modify** — updated interest title/counter/empty-state assertions |
| `src/components/customers/__tests__/customer-detail-view.test.tsx` | **Modify** — panel title expectations and next-action behavior |
| `src/app/(app)/travelers/page.tsx` | **Modify** — PageHeader description teaches Clientes → Recebíveis map |
| `src/app/(app)/travelers/__tests__/page.test.tsx` | **Modify** — map-copy assertions |
| `CURRENT.md` | **Modify** — point the repository at this cycle and plan |

The plan deliberately does **not** add an RPC, migration, payment mutation, plan mutation, lead-status mutation, notes editor, or WhatsApp composer to Customer 360. The existing trip-submission drawer and Receivables remain the owners of those workflows.

## Locked implementation decisions

These decisions are part of the plan, not implementation-time options:

1. **Won-without-plan on 360:** After loading the raw `FETCH_LIMIT + 1` (51-row) traveler submission window and before the 50-row display slice, filter `status === "won"`, call existing `selectSubmissionIdsWithActivePlan(wonIds, agencyId)`, and pick the newest won submission without a plan by `submitted_at`. Pass `{ submissionId, tripGroupId } | null` into the adapter/view model. This is the locked per-traveler source. **No new RPC/migration.**

2. **Receivables `?traveler=`:** Add optional `travelerId` to `selectInstallmentsForAgency` filters (`.eq("payment_plans.traveler_id", …)`). Same for paid-this-month select if it has a filters object — or filter after load if cheaper; prefer query filter. For overdue totals hero when filtered: either scope totals to traveler rows or hide global hero and show simpler filtered header — **prefer:** keep hero computed from the filtered datasets (overdue ∪ pending period ∪ paid month all filtered by travelerId).

3. **Won-without-plan panel on receivables when traveler set:** Do not call `selectWonSubmissionsWithoutActivePlan` and do not render its capped agency-wide panel. Pass `pendingWonLeads: []`; Customer 360 owns exact per-traveler won-without-plan routing through `selectSubmissionIdsWithActivePlan(wonIds, agencyId)`. Preserve the current panel unchanged on global `/receivables`. Do not post-filter the capped global result in JavaScript.

4. **Follow-up submission pick:** Latest non-terminal (`new|contacted|negotiating`) by submitted_at; else latest submission.

5. **WhatsApp:** When next action kind is `collect`, demote WhatsApp (e.g. `variant="outline"` or hide from primaryAction slot, keep sticky mobile secondary). No full composer.

6. **Labels:** Directory column → `Inscrições` (count of submission records); mobile card → `1 inscrição` / `N inscrições`. `CustomerSubmissionsPanel` stays `Inscrições` (records). `CustomerTripsPanel` shows unique trip groups derived from submissions, so its title is `Viagens de interesse` and its counter is `1 viagem` / `N viagens`; empty copy is `Nenhuma viagem de interesse ainda…`. Never use bare `Viagens` or unqualified `Interesses` for a submission count. Never use `interesse/interesses` as the noun on the directory or mobile card either — that's reserved for the trip-group panel.

7. **Back link "Clientes" on 360:** out of scope this cycle (optional in spec; YAGNI).
8. **Status predicate / derived model:** the follow-up predicate inside `deriveCustomerNextAction` reads from `customerStatus` (the `CustomerStatus` derived type from `deriveCustomerStatus`), not from the raw `trip_submissions.status` DB enum. VIP status never triggers follow-up for staleness; `novo` only qualifies when `submissionsCount <= 1`. The `novo` / `recorrente` / `em-viagem` / `vip` union is the only legal input — a hand-written DB enum value is never substituted in. See `src/domains/travelers/services/customer-next-action.ts` and `src/domains/travelers/customer-status.ts`.
9. **WhatsApp is a `wa.me` utility, never a server mutation:** the Customer 360 WhatsApp CTA is built by `buildWhatsAppUrl` (`src/lib/whatsapp-link.ts`) as a static `wa.me/<phone>?text=<greeting>` deep link. It is read-only and ships zero server-side write of payment / plan / lead-status / notes in this cycle. No Zod schema, no server action, no RPC wrap.
10. **Target derivation window is bounded:** won-without-plan and follow-up submission targets are picked from the raw `FETCH_LIMIT + 1` (= 51) submission window loaded in `loadCustomerFullDetail`, before the 50-row display slice. There is no unbounded source for `wonWithoutPlan` / `followUp`, no N+1 query, and no new RPC or migration.
11. **`selectWonSubmissionsWithoutActivePlan` global cap = 50; panel omitted under traveler filter:** the repository defaults `options.limit` to 50. The page passes no override on the global `/receivables` path. Under a `?traveler=` filter the page intentionally skips the call and renders `pendingWonLeads: []` so a capped agency-wide list is never shown inside a per-traveler scope; Customer 360 owns exact no-plan routing through `selectSubmissionIdsWithActivePlan(wonIds, agencyId)`.
12. **Domain surface separation:** `@/domains/travelers` (the barrel re-export) ships schemas, types, query keys, and pure services only — `deriveCustomerNextAction`, `pickNewestWonWithoutActivePlan`, `pickFollowUpSubmission`, `deriveCustomerStatus`, `pickActiveTrip`. Server-only helpers (server actions, repositories, Supabase clients) live behind `@/domains/travelers/server`. The barrel never re-exports server-only modules; the server surface is the only one that owns the repository / server-action boundary.

### Existing seams to preserve

- `loadCustomerFullDetail` is server-only and already loads up to `FETCH_LIMIT + 1` submissions and unpaid installments. Keep its agency-scoped repositories and `summarizeReceivables` path.
- `selectSubmissionIdsWithActivePlan` lives in `src/domains/payments/repositories/payment-plans.ts` and already returns `Set<string>`. It is the only active-plan lookup used by this cycle.
- `CustomerDetail360ViewModel` is the client-safe adapter boundary. Do not import server repositories into components. Pass only `{ submissionId, tripGroupId } | null` targets through the model.
- `InsightCallout` accepts `label`, `headline`, optional body children, and an `action` node. Use its `action` slot for the one CTA.
- This repository uses Base UI's `Button`; the equivalent of an `asChild` link is `render={<Link href="..." />}`. Follow the existing pattern rather than introducing a Radix-only `asChild` prop.
- Next App Router pages receive `searchParams` as a promise. Read `traveler` in the server page and pass the resolved filter to child components; do not add `useSearchParams` to the page for this server-data path.

---

## Shared contract and routing map

The pure service owns the only priority policy:

| Kind | Condition | Label | Route | `callout` |
|------|-----------|-------|-------|-----------|
| `collect` | `overdueInstallmentsCount > 0` | `Cobrar R$ X` when amount > 0; otherwise `Cobrar no Recebíveis` | `/receivables?traveler={travelerId}` | `true` |
| `create_plan` | no overdue; `wonWithoutPlan` exists | `Criar plano de pagamento` | `/trips/{tripGroupId}/submissions?submission={submissionId}` | `false` |
| `follow_up` | no overdue/plan; `novo` with ≤1 submission **or** stale non-VIP activity >14 days; `followUp` exists | `Continuar atendimento` | `/trips/{tripGroupId}/submissions?submission={submissionId}` | `false` |
| `null` | no actionable signal or no routable target | — | — | — |

Priority is strictly `collect > create_plan > follow_up > null`. The service must never produce an operational action without its required target: `create_plan` requires `wonWithoutPlan`, and `follow_up` requires `followUp`.

Currency labels are formatted in the pure service with a client-safe `Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" })` helper or an equivalent pure formatter. Do not import a server-only module. Route IDs should be URL-encoded when interpolated.

---

### Task 1: `deriveCustomerNextAction` pure function

**Files:**
- Create: `src/domains/travelers/services/customer-next-action.ts`
- Create: `src/domains/travelers/services/__tests__/customer-next-action.test.ts`

**Public API (locked):**

```ts
export type CustomerNextActionKind = "collect" | "create_plan" | "follow_up"

export type CustomerNextAction = {
  kind: CustomerNextActionKind
  label: string // CTA button text
  href: string
  headline: string // short signal
  body?: string
  callout: boolean // true for collect (terracota)
}

export type CustomerNextActionInput = {
  travelerId: string
  overdueInstallmentsCount: number
  overdueAmountCents: number
  customerStatus: "novo" | "recorrente" | "em-viagem" | "vip"
  submissionsCount: number
  lastActivityAt: string | null
  /** newest won submission without active plan */
  wonWithoutPlan: { submissionId: string; tripGroupId: string } | null
  /** latest non-terminal or latest submission for follow-up */
  followUp: { submissionId: string; tripGroupId: string } | null
  now?: Date
}

export function deriveCustomerNextAction(input: CustomerNextActionInput): CustomerNextAction | null
```

Export pure target-picking helpers from the same file so Task 2 does not duplicate status/date rules. Keep them typed against `SubmissionForDetailRow` or a small structural submission type, and keep the service free of `server-only`, Supabase, React, and framework imports:

```ts
export function pickNewestWonWithoutActivePlan(
  submissions: ReadonlyArray<{ status: string; submitted_at: string; id: string; trip_group_id: string }>,
  activePlanSubmissionIds: ReadonlySet<string>,
): { submissionId: string; tripGroupId: string } | null

export function pickFollowUpSubmission(
  submissions: ReadonlyArray<{ status: string; submitted_at: string; id: string; trip_group_id: string }>,
): { submissionId: string; tripGroupId: string } | null
```

#### Step 1: Write the failing test

Create the complete test file below. The tests pin the locked priority and route contracts while allowing the implementation to choose the exact explanatory `body` copy beyond the required labels.

```ts
import { describe, expect, it } from "vitest"
import {
  deriveCustomerNextAction,
  type CustomerNextActionInput,
} from "../customer-next-action"

const TRAVELER_ID = "11111111-1111-4111-8111-111111111111"
const TRIP_GROUP_ID = "22222222-2222-4222-8222-222222222222"
const SUBMISSION_ID = "33333333-3333-4333-8333-333333333333"

const BASE: CustomerNextActionInput = {
  travelerId: TRAVELER_ID,
  overdueInstallmentsCount: 0,
  overdueAmountCents: 0,
  customerStatus: "recorrente",
  submissionsCount: 3,
  lastActivityAt: "2026-07-10T12:00:00.000Z",
  wonWithoutPlan: null,
  followUp: null,
  now: new Date("2026-07-16T12:00:00.000Z"),
}

describe("deriveCustomerNextAction", () => {
  it("routes overdue customers to filtered receivables with a formatted amount", () => {
    const action = deriveCustomerNextAction({
      ...BASE,
      overdueInstallmentsCount: 2,
      overdueAmountCents: 123456,
    })

    expect(action).toEqual(
      expect.objectContaining({
        kind: "collect",
        label: "Cobrar R$ 1.234,56",
        href: `/receivables?traveler=${TRAVELER_ID}`,
        callout: true,
      }),
    )
    expect(action?.headline).toMatch(/2 parcelas em atraso/i)
  })

  it("uses the receivables label without a zero currency amount", () => {
    const action = deriveCustomerNextAction({
      ...BASE,
      overdueInstallmentsCount: 1,
      overdueAmountCents: 0,
    })

    expect(action?.kind).toBe("collect")
    expect(action?.label).toBe("Cobrar no Recebíveis")
    expect(action?.label).not.toMatch(/R\$\s*0/)
    expect(action?.href).toBe(`/receivables?traveler=${TRAVELER_ID}`)
    expect(action?.callout).toBe(true)
  })

  it("keeps collect above create-plan and follow-up signals", () => {
    const action = deriveCustomerNextAction({
      ...BASE,
      overdueInstallmentsCount: 1,
      overdueAmountCents: 1000,
      wonWithoutPlan: { submissionId: SUBMISSION_ID, tripGroupId: TRIP_GROUP_ID },
      followUp: { submissionId: SUBMISSION_ID, tripGroupId: TRIP_GROUP_ID },
    })

    expect(action?.kind).toBe("collect")
  })

  it("routes the newest won submission without a plan to the drawer", () => {
    const action = deriveCustomerNextAction({
      ...BASE,
      wonWithoutPlan: { submissionId: SUBMISSION_ID, tripGroupId: TRIP_GROUP_ID },
    })

    expect(action).toEqual(
      expect.objectContaining({
        kind: "create_plan",
        label: "Criar plano de pagamento",
        href: `/trips/${TRIP_GROUP_ID}/submissions?submission=${SUBMISSION_ID}`,
        callout: false,
      }),
    )
  })

  it("routes a new customer with at most one submission to follow-up", () => {
    const action = deriveCustomerNextAction({
      ...BASE,
      customerStatus: "novo",
      submissionsCount: 1,
      followUp: { submissionId: SUBMISSION_ID, tripGroupId: TRIP_GROUP_ID },
    })

    expect(action).toEqual(
      expect.objectContaining({
        kind: "follow_up",
        label: "Continuar atendimento",
        href: `/trips/${TRIP_GROUP_ID}/submissions?submission=${SUBMISSION_ID}`,
        callout: false,
      }),
    )
  })

  it("routes stale non-VIP activity after more than 14 days", () => {
    const action = deriveCustomerNextAction({
      ...BASE,
      customerStatus: "recorrente",
      lastActivityAt: "2026-07-01T12:00:00.000Z",
      followUp: { submissionId: SUBMISSION_ID, tripGroupId: TRIP_GROUP_ID },
    })

    expect(action?.kind).toBe("follow_up")
    expect(action?.label).toBe("Continuar atendimento")
  })

  it("does not treat exactly 14 days as stale and does not route VIPs for staleness", () => {
    const exactBoundary = deriveCustomerNextAction({
      ...BASE,
      lastActivityAt: "2026-07-02T12:00:00.000Z",
      followUp: { submissionId: SUBMISSION_ID, tripGroupId: TRIP_GROUP_ID },
    })
    const vip = deriveCustomerNextAction({
      ...BASE,
      customerStatus: "vip",
      lastActivityAt: "2026-06-01T12:00:00.000Z",
      followUp: { submissionId: SUBMISSION_ID, tripGroupId: TRIP_GROUP_ID },
    })

    expect(exactBoundary).toBeNull()
    expect(vip).toBeNull()
  })

  it("returns no action when a signal has no routable target", () => {
    expect(
      deriveCustomerNextAction({
        ...BASE,
        customerStatus: "novo",
        submissionsCount: 1,
        followUp: null,
      }),
    ).toBeNull()
  })

  it("returns null for a customer without an operational signal", () => {
    expect(deriveCustomerNextAction(BASE)).toBeNull()
  })
})
```

#### Step 2: Run the focused test and verify it fails

- [ ] Run:

```bash
npm run test -- src/domains/travelers/services/__tests__/customer-next-action.test.ts
```

- [ ] Expected: FAIL because `../customer-next-action` and the exported function do not exist yet. Do not weaken the assertions to make a red test pass without the routing contract.

#### Step 3: Implement the minimal pure service

- [ ] Add the types exactly as specified.
- [ ] Implement `formatCurrency` with `Intl.NumberFormat` or a pure equivalent; format cents as BRL.
- [ ] Derive `collect` first. Use `Cobrar R$ X` only when `overdueAmountCents > 0`; otherwise use `Cobrar no Recebíveis`. Set `callout: true`.
- [ ] Derive `create_plan` only when `wonWithoutPlan` is non-null. Set the locked drawer href and `callout: false`.
- [ ] Derive `follow_up` only when `followUp` is non-null and either `customerStatus === "novo" && submissionsCount <= 1` or a non-VIP `lastActivityAt` is more than 14 full days before `now`.
- [ ] Treat invalid/missing activity dates as non-stale. Use `now ?? new Date()` and do not use `Date.now()` in a way that prevents deterministic tests.
- [ ] Return `null` when there is no actionable signal or routable target; never return a `{ kind: ... }` object that is not one of the operational kinds.
- [ ] Implement `pickNewestWonWithoutActivePlan` by filtering `status === "won"`, excluding IDs in the active-plan set, and reducing by parsed `submitted_at` descending. Return `{ submissionId: id, tripGroupId: trip_group_id }` or `null`.
- [ ] Implement `pickFollowUpSubmission` by first filtering `new|contacted|negotiating`; sort/reduce by `submitted_at` descending; if none exist, use the latest submission of any status. Return `null` for an empty list.

#### Step 4: Run the focused test and verify it passes

- [ ] Run:

```bash
npm run test -- src/domains/travelers/services/__tests__/customer-next-action.test.ts
```

- [ ] Expected: PASS with all priority, label, href, date-boundary, and no-target cases green.

#### Step 5: Type-check the pure seam

- [ ] Run:

```bash
npx tsc --noEmit
```

- [ ] Expected: no TypeScript errors. If the structural picker type does not accept `SubmissionForDetailRow`, narrow the helper's input structurally rather than importing a server-only module into the service.

#### Step 6: Commit the isolated service

- [ ] Run:

```bash
git add src/domains/travelers/services/customer-next-action.ts src/domains/travelers/services/__tests__/customer-next-action.test.ts
git commit -m "feat(travelers): derive customer next action"
```

---

### Task 2: Wire won-without-plan and follow-up into `loadCustomerFullDetail`

**Files:**
- Modify: `src/domains/travelers/services/customer-detail.ts`
- Modify: `src/domains/travelers/services/__tests__/customer-detail.test.ts`
- Modify: `src/domains/travelers/server.ts` only if the re-export needs to expose the new target type (keep it server-only)

#### Step 1: Write failing service tests

- [ ] Add the active-plan repository mock to `customer-detail.test.ts`:

```ts
vi.mock("@/domains/payments/repositories/payment-plans", () => ({
  selectSubmissionIdsWithActivePlan: vi.fn(),
}))

import { selectSubmissionIdsWithActivePlan } from "@/domains/payments/repositories/payment-plans"
```

- [ ] Update the shared setup/defaults so existing tests return `new Set<string>()` from the new mock; otherwise the service test suite should fail for the missing mocked result rather than silently relying on `undefined`.
- [ ] Add fixtures with at least four submissions: an old won, a newest won, a newest `contacted`, and a newer `lost` or another terminal row. Assert:

```ts
expect(selectSubmissionIdsWithActivePlan).toHaveBeenCalledWith(
  [newestWon.id, oldWon.id],
  AGENCY_ID,
)
expect(out?.wonWithoutPlan).toEqual({
  submissionId: newestWon.id,
  tripGroupId: newestWon.trip_group_id,
})
expect(out?.followUp).toEqual({
  submissionId: contacted.id,
  tripGroupId: contacted.trip_group_id,
})
```

- [ ] Add a case where the newest won ID is returned in the active set and the older won is returned as unplanned; assert the older target is selected.
- [ ] Add a case with no won rows and no submissions; assert both fields are `null` and the active-plan lookup receives `[]` (the existing repository returns an empty set without querying Supabase).
- [ ] Add a fallback case with no non-terminal rows; assert `followUp` points to the latest submission regardless of status.

#### Step 2: Run the service tests and verify they fail

- [ ] Run:

```bash
npm run test -- src/domains/travelers/services/__tests__/customer-detail.test.ts
```

- [ ] Expected: FAIL because `CustomerDetail360` lacks `wonWithoutPlan`/`followUp` and `loadCustomerFullDetail` does not call the active-plan lookup or select targets.

#### Step 3: Implement the server-side composition

- [ ] Import `selectSubmissionIdsWithActivePlan` from the existing payments repository and the pure picker helpers from `./customer-next-action`.
- [ ] Preserve the existing four base queries and agency scope. After `submissionsRaw` has loaded, build `wonSubmissions = submissionsRaw.filter((submission) => submission.status === "won")` and `wonIds = wonSubmissions.map(({ id }) => id)`.
- [ ] Call `selectSubmissionIdsWithActivePlan(wonIds, agencyId)`; do not call it for arbitrary non-won IDs, do not add a new RPC, and do not query payment plans one submission at a time.
- [ ] Select targets from the raw submission set before slicing the display preview, so the latest routable target is not accidentally lost at the `FETCH_LIMIT` boundary. The repository still controls the maximum fetched window; no unbounded query is introduced.
- [ ] Extend `CustomerDetail360` with:

```ts
wonWithoutPlan: { submissionId: string; tripGroupId: string } | null
followUp: { submissionId: string; tripGroupId: string } | null
```

- [ ] Return the two values alongside the existing customer, submissions, installments, and stats. Keep the target object intentionally small; do not pass whole submission rows to the client view model.
- [ ] Keep `customer.stats` and `summarizeReceivables` behavior unchanged.

#### Step 4: Run the service tests and verify they pass

- [ ] Run:

```bash
npm run test -- src/domains/travelers/services/__tests__/customer-detail.test.ts src/domains/travelers/services/__tests__/customer-next-action.test.ts
```

- [ ] Expected: PASS, including existing receivables regressions and the new active-plan/follow-up target tests.

#### Step 5: Type-check the server/client boundary

- [ ] Run:

```bash
npx tsc --noEmit
```

- [ ] Expected: any fixture that constructs `CustomerDetail360` now reports missing fields; update only the relevant test fixtures in the adapter/page tests before proceeding to Task 3. Do not make the domain fields `any` or optional merely to suppress fixture errors.

#### Step 6: Commit the loader change

- [ ] Run:

```bash
git add src/domains/travelers/services/customer-detail.ts src/domains/travelers/services/__tests__/customer-detail.test.ts src/domains/travelers/server.ts
git commit -m "feat(travelers): load next-action targets on customer detail"
```

---

### Task 3: Adapter and `CustomerNextActionBlock` UI

**Files:**
- Modify: `src/components/customers/customer-detail-adapters.ts`
- Modify: `src/components/customers/__tests__/customer-detail-adapters.test.ts`
- Create: `src/components/customers/customer-next-action-block.tsx`
- Create: `src/components/customers/__tests__/customer-next-action-block.test.tsx`
- Modify: `src/components/customers/customer-detail-view.tsx`
- Modify: `src/components/customers/__tests__/customer-detail-view.test.tsx`
- Delete: `src/components/customers/customer-insight-banner.tsx`
- Delete: `src/components/customers/__tests__/customer-insight-banner.test.tsx`
- Modify any other customer component fixtures that construct `CustomerDetail360ViewModel` (`customer-submissions-panel.test.tsx`, `customer-payments-panel.test.tsx`, and `customer-trips-panel.test.tsx`) by adding `nextAction: null` or a fixture action as needed

#### Step 1: Write failing adapter and component tests

- [ ] Extend the view-model fixture contract with `nextAction: CustomerNextAction | null` and add deterministic `now?: Date` to `ToCustomerDetailViewModelArgs` if the adapter computes the action. Prefer this adapter shape:

```ts
export interface CustomerDetail360ViewModel {
  customer: CustomerView
  stats: CustomerDetail360Stats
  recentSubmissions: SubmissionListItem[]
  upcomingInstallments: InstallmentListItem[]
  trips: CustomerDetailTripView[]
  wonWithoutPlan: CustomerDetail360["wonWithoutPlan"]
  followUp: CustomerDetail360["followUp"]
  nextAction: CustomerNextAction | null
  hasMoreSubmissions: boolean
  hasMoreInstallments: boolean
}
```

- [ ] In adapter tests, pass a detail with `wonWithoutPlan` and `followUp`, `now: new Date(...)`, and assert both targets are forwarded and `nextAction.kind` follows the pure priority. Also assert an overdue fixture produces `collect` even when a plan target exists.
- [ ] Add `customer-next-action-block.test.tsx` cases:
  - `collect`: terracota `aside`, overdue signal, one link/button labeled `Cobrar R$ ...`, href `/receivables?traveler=...`.
  - `create_plan`: label `Criar plano de pagamento`, drawer href, no second CTA.
  - `follow_up`: label `Continuar atendimento`, drawer href.
  - `null`: renders no block and no operational link.
  - all action kinds expose exactly one primary link within the block.
- [ ] Add detail-view assertions that the old passive insight-only text is not rendered as a second banner, and that the model's `nextAction` is the only operational block in the PageHeader description.
- [ ] Add a collect fixture with a customer phone and assert the desktop PageHeader does not render a competing WhatsApp primary while the sticky mobile WhatsApp remains available. Keep the existing no-phone and accessibility coverage.

#### Step 2: Run the focused UI tests and verify they fail

- [ ] Run:

```bash
npm run test -- src/components/customers/__tests__/customer-next-action-block.test.tsx src/components/customers/__tests__/customer-detail-adapters.test.ts src/components/customers/__tests__/customer-detail-view.test.tsx
```

- [ ] Expected: FAIL because the view model has no `nextAction`, the new block does not exist, and the detail view still imports `CustomerInsightBanner`.

#### Step 3: Implement the adapter and block

- [ ] Import the client-safe `deriveCustomerNextAction` and `CustomerNextAction` types in the adapter. Build the input from `detail.customer.id`, `detail.stats`, `detail.customer.status`, and the two target fields. Use the optional adapter `now` for deterministic tests and `new Date()` in production.
- [ ] Keep the current submission/installment schema parsing and distinct trip-group adapter behavior unchanged.
- [ ] Implement `CustomerNextActionBlock` as a presentational component that reads `model.nextAction`; it must not load data or mutate anything.
- [ ] For `callout: true`, render `InsightCallout` with the overdue label/headline/body and place one `Button` CTA in its `action` slot. For soft actions, render the signal/headline/body in the existing understated inline language and pair it with one CTA. Use the repository's Base UI link pattern:

```tsx
<Button
  variant={action.kind === "collect" ? "dark" : "default"}
  render={<Link href={action.href} />}
>
  {action.label}
</Button>
```

- [ ] Ensure CTA touch targets remain at least `min-h-11` on mobile; use the existing Button defaults rather than shrinking the action below the mobile UX rule.
- [ ] Do not render a no-action placeholder, a second WhatsApp composer, a payment action, or any mutation control.

#### Step 4: Replace the passive detail banner and demote WhatsApp

- [ ] In `customer-detail-view.tsx`, replace the `CustomerInsightBanner` import and `description` with `<CustomerNextActionBlock model={model} />`.
- [ ] Remove the old insight banner and its tests after the new block owns overdue/new/stale messaging. Do not leave both components mounted.
- [ ] When `model.nextAction?.kind === "collect"`, omit WhatsApp from `PageHeader.primaryAction` (or add an outline variant if the existing component is extended); keep the existing sticky mobile WhatsApp secondary. This is the simplest locked demotion and avoids introducing a new Button API.
- [ ] For non-collect/no-action states, preserve existing WhatsApp behavior unless the tests show an actual competing primary. No full composer is added.

#### Step 5: Run the focused UI tests and verify they pass

- [ ] Run:

```bash
npm run test -- src/components/customers/__tests__/customer-next-action-block.test.tsx src/components/customers/__tests__/customer-detail-adapters.test.ts src/components/customers/__tests__/customer-detail-view.test.tsx src/components/customers/__tests__/customer-payments-panel.test.tsx src/components/customers/__tests__/customer-submissions-panel.test.tsx src/components/customers/__tests__/customer-trips-panel.test.tsx
```

- [ ] Expected: PASS, including axe tests, one-block composition, locked routes, and WhatsApp demotion.

#### Step 6: Type-check and commit

- [ ] Run:

```bash
npx tsc --noEmit
```

- [ ] Expected: PASS with every `CustomerDetail360ViewModel` fixture updated explicitly.
- [ ] Commit:

```bash
git add src/components/customers/customer-detail-adapters.ts src/components/customers/__tests__/customer-detail-adapters.test.ts src/components/customers/customer-next-action-block.tsx src/components/customers/__tests__/customer-next-action-block.test.tsx src/components/customers/customer-detail-view.tsx src/components/customers/__tests__/customer-detail-view.test.tsx src/components/customers/customer-insight-banner.tsx src/components/customers/__tests__/customer-insight-banner.test.tsx src/components/customers/__tests__/customer-payments-panel.test.tsx src/components/customers/__tests__/customer-submissions-panel.test.tsx src/components/customers/__tests__/customer-trips-panel.test.tsx
git commit -m "feat(customers): next-action block on customer 360"
```

The `git add` command intentionally includes the two deleted banner paths so the replacement is atomic.

---

### Task 4: Receivables traveler filter and chip

**Files:**
- Modify: `src/domains/payments/repositories/payment-installments.ts`
- Modify: `src/domains/payments/repositories/__tests__/payment-installments.test.ts`
- Modify: `src/app/(app)/receivables/page.tsx`
- Create: `src/app/(app)/receivables/_components/traveler-filter-chip.tsx`
- Create: `src/app/(app)/receivables/_components/__tests__/traveler-filter-chip.test.tsx`
- Modify: `src/app/(app)/receivables/_components/receivables-empty.tsx`
- Modify: `src/app/(app)/receivables/_components/types.ts`
- Modify: `src/app/(app)/receivables/_components/__tests__/won-without-plan-panel.test.tsx`
- Modify: `src/app/(app)/receivables/_components/__tests__/receivables-list.test.tsx`
- Create: `src/app/(app)/receivables/__tests__/page.test.tsx`

#### Step 1: Write failing repository and chip tests

- [ ] Add `travelerId?: string` to `selectInstallmentsForAgency`'s filters and write the query assertion first:

```ts
it("filters agency installments by the embedded payment plan traveler", async () => {
  const chain = setupSelectMock({ data: [], error: null })
  createClientMock.mockResolvedValue({ from: vi.fn().mockReturnValue(chain) })

  await selectInstallmentsForAgency(AGENCY_ID, {
    status: "overdue",
    travelerId: TRAVELER_ID,
  })

  expect(chain.eqCalls).toContainEqual([
    "payment_plans.traveler_id",
    TRAVELER_ID,
  ])
  expect(chain.select.mock.calls[0]?.[0]).toMatch(
    /payment_plans!inner\([^)]*traveler_id/,
  )
})
```

- [ ] Extend `selectPaidInstallmentsForAgencyInMonth`'s range object with optional `travelerId`, project `traveler_id`, and assert the same embedded filter. Existing callers without it must remain valid.
- [ ] Add component tests for `TravelerFilterChip`:

```tsx
render(
  <TravelerFilterChip
    fullName="Maria Silva"
    travelerId={TRAVELER_ID}
    period="all"
  />,
)
expect(screen.getByText("Filtrando por Maria Silva")).toBeInTheDocument()
expect(screen.getByRole("link", { name: /limpar/i })).toHaveAttribute(
  "href",
  "/receivables?period=all",
)
```

- [ ] Add a `period="month"` case asserting clear routes to `/receivables?period=month` if the current URL explicitly carried `period=month`; if the component receives no period, clear is `/receivables`.
- [ ] Add page tests proving an active traveler filter does not call `selectWonSubmissionsWithoutActivePlan` and passes `pendingWonLeads: []` to `ReceivablesList`; add a global-path regression proving the existing repository result still reaches the panel.

#### Step 2: Run tests and verify they fail

- [ ] Run:

```bash
npm run test -- src/domains/payments/repositories/__tests__/payment-installments.test.ts 'src/app/(app)/receivables/_components/__tests__/traveler-filter-chip.test.tsx'
```

- [ ] Expected: FAIL because the repository ignores `travelerId` and the filter chip file does not exist.

#### Step 3: Implement repository filters

- [ ] Add `travelerId?: string` to `selectInstallmentsForAgency`.
- [ ] Add `traveler_id` to the `payment_plans!inner(...)` projection so PostgREST can resolve `.eq("payment_plans.traveler_id", travelerId)`; keep the existing nested traveler display projection.
- [ ] Apply the filter only when `filters.travelerId` is truthy, after the agency/archived filters. Do not use a bare `traveler_id` filter on the installment view.
- [ ] Extend `selectPaidInstallmentsForAgencyInMonth`'s range input with `travelerId?: string`, add `traveler_id` to the projection, and apply the same embedded filter. This is preferred over loading the whole agency's paid month and filtering in JavaScript.
- [ ] Leave `selectOverdueTotalsForAgency` unchanged; it is an agency-global RPC and cannot honestly scope to traveler without a migration/RPC change. The page will derive filtered overdue totals from the filtered overdue dataset when `travelerId` is active.

#### Step 4: Implement server page parsing, filtered datasets, and chip

- [ ] Expand the page `searchParams` type to `{ period?: string | string[]; traveler?: string | string[] }` and destructure both values after awaiting the promise.
- [ ] Add a basic case-insensitive UUID format guard. If `traveler` is absent, repeated, empty, or not a UUID, treat it as absent and preserve the current global Receivables behavior. Do not pass arbitrary user input to a repository query.
- [ ] For a valid traveler ID, load `selectCustomerDetailById(travelerId, agencyId)` for the chip name. Keep the selected `travelerId` for filtering; tests cover the known traveler path. If the agency-scoped lookup has no row, use the existing empty/unknown-safe fallback rather than leaking another customer's name.
- [ ] Pass `travelerId` to all three installment dataset queries: overdue, pending period, and paid month. When a traveler is selected, omit the overdue list cap or use a cap that is demonstrably sufficient for the filtered total; prefer the uncapped filtered dataset so the hero count/amount is honest.
- [ ] When `travelerId` is active, compute `overdueTotals` from the filtered overdue rows (`count` plus a single-pass sum of `amount_cents`). When it is absent, keep the existing `selectOverdueTotalsForAgency` RPC for the global hero.
- [ ] Keep the existing `computeKpis` composition for pending/paid rows, but ensure every input dataset is already traveler-filtered. The filtered hero must not combine a traveler-specific list with global overdue/paid totals.
- [ ] When `travelerId` is active, do not call `selectWonSubmissionsWithoutActivePlan`; resolve that `Promise.all` slot to `[]` and pass the empty result as `pendingWonLeads`. The selector is agency-wide and capped at 50 before any JavaScript traveler filter, so post-filtering can create a false empty. Customer 360 owns exact per-traveler no-plan routing. Keep the selector and panel unchanged when no traveler filter is active.
- [ ] Render `<TravelerFilterChip ... />` near the PageHeader/hero when a valid traveler filter is active. The clear link must route to `/receivables` and preserve `period` if it was present.
- [ ] Add a filtered empty mode to `ReceivablesEmpty` with exact honest copy: `Nenhuma parcela para esta pessoa neste filtro.` The chip remains visible so the operator can clear the filter. Use this mode when a traveler is active and there is no filtered receivable work; the capped global won-without-plan panel is intentionally outside this scope.
- [ ] Do not add a second customer queue, a new mutation, or a client-side `useSearchParams` data loader.

#### Step 5: Add page integration tests and run the green suite

- [ ] Create `src/app/(app)/receivables/__tests__/page.test.tsx` with mocked agency, installment repositories, payment-plan repository, traveler lookup, and child UI components as necessary. Cover:
  - valid `traveler` passes it into overdue/pending/paid repository calls;
  - active traveler scope does not call `selectWonSubmissionsWithoutActivePlan` and passes `pendingWonLeads: []` to `ReceivablesList`;
  - global scope still loads and renders the existing won-without-plan repository result;
  - the chip renders the selected full name and clear href preserves `period`;
  - invalid `traveler` makes no traveler-scoped repository call and leaves the page global;
  - filtered overdue hero totals are derived from filtered rows, not the global overdue RPC;
  - no filtered work renders the person-specific empty copy.
- [ ] Run:

```bash
npm run test -- src/domains/payments/repositories/__tests__/payment-installments.test.ts 'src/app/(app)/receivables/_components/__tests__/traveler-filter-chip.test.tsx' 'src/app/(app)/receivables/_components/__tests__/won-without-plan-panel.test.tsx' 'src/app/(app)/receivables/_components/__tests__/receivables-list.test.tsx' 'src/app/(app)/receivables/__tests__/page.test.tsx'
```

- [ ] Expected: PASS, including all prior Receivables filters and won-without-plan panel regressions.

#### Step 6: Type-check and commit

- [ ] Run:

```bash
npx tsc --noEmit
```

- [ ] Expected: PASS. Pay special attention to the paid-month range argument and the newly required `traveler_id` UI fixture property.
- [ ] Commit:

```bash
git add src/domains/payments/repositories/payment-installments.ts src/domains/payments/repositories/__tests__/payment-installments.test.ts 'src/app/(app)/receivables/page.tsx' 'src/app/(app)/receivables/_components/traveler-filter-chip.tsx' 'src/app/(app)/receivables/_components/__tests__/traveler-filter-chip.test.tsx' 'src/app/(app)/receivables/_components/receivables-empty.tsx' 'src/app/(app)/receivables/_components/types.ts' 'src/app/(app)/receivables/_components/__tests__/won-without-plan-panel.test.tsx' 'src/app/(app)/receivables/_components/__tests__/receivables-list.test.tsx' 'src/app/(app)/receivables/__tests__/page.test.tsx'
git commit -m "feat(receivables): honor traveler query filter"
```

---

### Task 5: Labels and PageHeader map copy

**Files:**
- Modify: `src/components/customers/travelers-directory-columns.ts`
- Modify: `src/components/customers/customer-summary.tsx`
- Modify: `src/components/customers/__tests__/customer-summary.test.tsx`
- Modify: `src/components/customers/customer-trips-panel.tsx`
- Modify: `src/components/customers/__tests__/customer-trips-panel.test.tsx`
- Modify: `src/components/customers/__tests__/customer-detail-view.test.tsx`
- Modify: `src/app/(app)/travelers/page.tsx`
- Modify: `src/app/(app)/travelers/__tests__/page.test.tsx`

#### Step 1: Write failing label/copy assertions

- [ ] Change/add tests before changing strings:

```tsx
expect(screen.getByText(/3 inscrições · última atividade em/i)).toBeInTheDocument()
expect(screen.queryByText(/3 viagens · última em/i)).not.toBeInTheDocument()
```

```ts
expect(TRAVELERS_DIRECTORY_COLUMNS).toEqual([
  { key: "name", label: "Cliente" },
  { key: "email", label: "Email" },
  { key: "trips", label: "Inscrições", align: "right" },
  { key: "last", label: "Última atividade", align: "right" },
  { key: "status", label: "Status" },
])
```

- [ ] Add singular mobile coverage: `1 inscrição · última atividade em ...`.
- [ ] Update the trips panel tests to expect `Viagens de interesse`, `1 viagem`, `0 viagens`, and `3 viagens`; update the empty copy to mention "viagem de interesse" (the panel counts unique trip groups derived from demonstrated interest/submissions).
- [ ] Update the `/travelers` page test to assert the map-teaching description contains `Histórico e pendências por pessoa` and `Cobrança do dia em Recebíveis` while retaining the count.

#### Step 2: Run the label tests and verify they fail

- [ ] Run:

```bash
npm run test -- src/components/customers/__tests__/customer-summary.test.tsx src/components/customers/__tests__/customer-trips-panel.test.tsx src/components/customers/__tests__/customer-detail-view.test.tsx 'src/app/(app)/travelers/__tests__/page.test.tsx'
```

- [ ] Expected: FAIL on the old `Viagens`/`Última viagem`/`última em` assertions and the old short PageHeader description.

#### Step 3: Implement the copy changes

- [ ] Change directory column labels to `Inscrições` and `Última atividade`; keep stable keys/grid layout so sorting/layout code does not change. The list counts *submission records*, not confirmed travel.
- [ ] In `customer-summary.tsx`, use singular/plural grammar (`inscrição`/`inscrições`) and describe the date as `última atividade em`. Keep counts/dates in `MonoText`. The mobile card also counts submission records, so the noun is "inscrição(s)", not "interesse(s)".
- [ ] In `customer-trips-panel.tsx`, use `Viagens de interesse` because the adapter deduplicates trip groups from all submissions, not confirmed travel records. Use `viagem`/`viagens` for the counter (and `Nenhuma viagem de interesse ainda…` for the empty state). Do not rename the component or change its TripSummary visual contract; this is a truth-in-labeling correction that distinguishes the trip-group panel from the submission-records panel.
- [ ] Update `/travelers/page.tsx` for non-empty directories to teach the map, using a direct PT-BR description in the existing `PageHeader` slot, e.g. `{N} pessoas · Histórico e pendências por pessoa. Cobrança do dia em Recebíveis.` Handle singular `pessoa` if the implementation already has a helper; do not add a new CTA.
- [ ] Keep the empty page copy and all authenticated UI emoji-free.

#### Step 4: Run the label tests and verify they pass

- [ ] Run:

```bash
npm run test -- src/components/customers/__tests__/customer-summary.test.tsx src/components/customers/__tests__/customer-trips-panel.test.tsx src/components/customers/__tests__/customer-detail-view.test.tsx 'src/app/(app)/travelers/__tests__/page.test.tsx'
```

- [ ] Expected: PASS with no user-visible submission count calling itself bare `Viagens`.
- [ ] Run a targeted content scan:

```bash
npx eslint src/components/customers/travelers-directory-columns.ts src/components/customers/customer-summary.tsx src/components/customers/customer-trips-panel.tsx 'src/app/(app)/travelers/page.tsx'
```

#### Step 5: Commit the labeling change

- [ ] Run:

```bash
git add src/components/customers/travelers-directory-columns.ts src/components/customers/customer-summary.tsx src/components/customers/__tests__/customer-summary.test.tsx src/components/customers/customer-trips-panel.tsx src/components/customers/__tests__/customer-trips-panel.test.tsx src/components/customers/__tests__/customer-detail-view.test.tsx 'src/app/(app)/travelers/page.tsx' 'src/app/(app)/travelers/__tests__/page.test.tsx'
git commit -m "fix(customers): clarify interest labels and map copy"
```

---

### Task 6: Verification and dogfood

**Files:**
- No planned product changes. Only touch code if verification exposes a real regression; keep any fix in the smallest relevant prior commit scope and make a separate conventional commit if needed.

#### Step 1: Run affected tests

- [ ] Run the focused pure/service tests:

```bash
npm run test -- src/domains/travelers/services/__tests__/customer-next-action.test.ts src/domains/travelers/services/__tests__/customer-detail.test.ts
```

- [ ] Run the customer component tests:

```bash
npm run test -- src/components/customers/__tests__/customer-next-action-block.test.tsx src/components/customers/__tests__/customer-detail-adapters.test.ts src/components/customers/__tests__/customer-detail-view.test.tsx src/components/customers/__tests__/customer-summary.test.tsx src/components/customers/__tests__/customer-trips-panel.test.tsx
```

- [ ] Run the Receivables/payment tests:

```bash
npm run test -- src/domains/payments/repositories/__tests__/payment-installments.test.ts 'src/app/(app)/receivables/_components/__tests__/traveler-filter-chip.test.tsx' 'src/app/(app)/receivables/_components/__tests__/receivables-list.test.tsx' 'src/app/(app)/receivables/_components/__tests__/won-without-plan-panel.test.tsx' 'src/app/(app)/receivables/__tests__/page.test.tsx'
```

- [ ] Run the full test suite when the focused suites are green:

```bash
npm run test
```

#### Step 2: Run lint, type-check, and production build

- [ ] Run ESLint on all touched TypeScript files (quote paths containing parentheses):

```bash
npx eslint \
  src/domains/travelers/services/customer-next-action.ts \
  src/domains/travelers/services/customer-detail.ts \
  src/domains/travelers/services/__tests__/customer-next-action.test.ts \
  src/domains/travelers/services/__tests__/customer-detail.test.ts \
  src/components/customers \
  'src/app/(app)/travelers/page.tsx' \
  'src/app/(app)/receivables/page.tsx' \
  'src/app/(app)/receivables/_components' \
  src/domains/payments/repositories/payment-installments.ts
```

- [ ] Run:

```bash
npx tsc --noEmit
npm run build
```

- [ ] Expected: clean lint, type-check, and production build. The build is important because the Receivables page now consumes request-time `searchParams`; it must remain a valid App Router server page.

#### Step 3: Manual dogfood checklist

- [ ] Start the app with `npm run dev` using the repository's normal placeholder environment.
- [ ] Open `/travelers` with at least one customer: confirm the PageHeader teaches `Clientes` as person context and points daily collection to `Recebíveis`.
- [ ] Open a customer with overdue installments: confirm exactly one terracota `collect` block, amount-aware `Cobrar R$ ...` (or zero-safe `Cobrar no Recebíveis`), no competing desktop WhatsApp primary, and the mobile sticky WhatsApp remains.
- [ ] Follow the collect CTA: confirm `/receivables?traveler=<uuid>` lands with only that traveler's installments, filtered overdue/pending/paid hero numbers, `Filtrando por ...`, and a clear link preserving `period`.
- [ ] Clear the chip: confirm the route returns to `/receivables` (preserving `period` when present) and the global queue returns.
- [ ] Open a customer with a won submission without an active plan: confirm `Criar plano de pagamento` opens `/trips/{tripGroupId}/submissions?submission={submissionId}` and no plan mutation exists on the fiche itself.
- [ ] Open a new/stale customer with a follow-up target: confirm `Continuar atendimento` opens the latest non-terminal submission, with latest-submission fallback when no non-terminal row exists.
- [ ] Confirm a customer with no signal has no operational next-action CTA, while existing read-only panels remain.
- [ ] Check desktop and mobile labels: directory shows `Inscrições` / `Última atividade`; mobile uses `1 inscrição` / `N inscrições`; the trip-group detail panel reads `Viagens de interesse` with `1 viagem` / `N viagens`; no surface mislabels a submission count as bare `Viagens` or unqualified `Interesses`.
- [ ] Confirm no Customer 360 surface introduces pay, plan, status, notes, bulk, or WhatsApp-composer mutations.

#### Step 4: Verification fixes only

- [ ] If a verification command fails, load `superpowers:systematic-debugging`, identify the root cause, add the smallest regression test first, then fix and rerun the relevant command.
- [ ] If code needs to change, commit only the fix with a conventional message, for example:

```bash
git add <only-the-fixed-files>
git commit -m "fix(customers): resolve next-action verification regression"
```

- [ ] Do not create a no-op verification commit.

---

## Spec coverage checklist

| Spec requirement | Task |
|------------------|------|
| Single priority next action on Customer 360 | 1 + 3 |
| Overdue route to honest traveler-filtered Receivables | 1 + 4 |
| Won-without-plan route without new RPC/migration | 2 + 3 |
| Latest non-terminal follow-up target with latest fallback | 1 + 2 + 3 |
| WhatsApp secondary when collect | 3 |
| Receivables traveler filter + clearable chip | 4 |
| Traveler-scoped overdue/pending/paid hero data | 4 |
| Traveler-scoped won-without-plan panel | 4 |
| `Inscrições` / `Última atividade` directory labels + `Viagens de interesse` trip-group panel | 5 |
| PageHeader map-teaching copy | 5 |
| No second workbench or Customer 360 mutations | all |
| Regression, type-check, lint, and build verification | 6 |

## Commit sequence

1. `feat(travelers): derive customer next action`
2. `feat(travelers): load next-action targets on customer detail`
3. `feat(customers): next-action block on customer 360`
4. `feat(receivables): honor traveler query filter`
5. `fix(customers): clarify interest labels and map copy`
6. Optional, only if verification requires a real fix: a focused `fix(...)` or `test(...)` commit; never an empty verification commit.

## Execution handoff

Plan complete and saved to:

**`docs/superpowers/plans/2026-07-16-customer-next-action-loop.md`**

The implementation should be executed task-by-task with `superpowers:subagent-driven-development` (recommended) or `superpowers:executing-plans`, preserving the red → green → commit loop above. Keep the cycle journal/dogfood report in the active `feature-work/customer-next-action-loop/` cycle when execution begins; this plan itself is the implementation source of truth.
