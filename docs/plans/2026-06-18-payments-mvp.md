# Payments MVP-1 Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Ship `/receivables` page that tracks installments, dates, and totals for `won` submissions, with mark-as-paid action.

**Architecture:** New `payments` domain with 2 tables + 1 view + 1 PL/pgSQL function for atomic `→ won` transition. Server actions call repository wrappers. UI responsive (cards mobile / table desktop).

**Tech Stack:** Next.js 15, Supabase (Postgres + RLS + PL/pgSQL), TanStack Query, Zod, shadcn/ui (Base UI), Vitest.

**Depends on:** `feat/lead-detail-and-metrics-impl` already merged to main (provides `won` status + `closed_value_cents` in metadata).

---

## Phase 0 — Setup

### Task 1: Create worktree

From `/Users/felipesousa/Projetos/tripkit` on `main`:

```bash
git fetch origin
git worktree add .worktrees/payments-mvp-1 -b feat/payments-mvp-1 origin/main
cd .worktrees/payments-mvp-1
npm install
```

Expected: worktree at `.worktrees/payments-mvp-1`, branch `feat/payments-mvp-1`.

---

## Phase 1 — Database

### Task 2: Migration file scaffolding

**File:** Create `supabase/migrations/20260618100000_create_payment_tables.sql`

Write the migration with enums, tables, indexes, view, RLS, function, backfill (single file per design).

Full SQL is in `docs/plans/2026-06-18-payments-mvp-design.md` §"Modelo de dados" + §"Função PL/pgSQL" + §"Backfill". Copy verbatim.

Verify syntax:

```bash
npx supabase db reset --linked
```

Commit:

```bash
git add supabase/migrations/20260618100000_create_payment_tables.sql
git commit -m "feat(db): add payment_plans + payment_installments + RPC + backfill"
```

### Task 3: Regenerate Supabase types

```bash
npx supabase gen types typescript --local > src/integrations/supabase/types.ts
git add src/integrations/supabase/types.ts
git commit -m "chore(types): regenerate Supabase types after payments migration"
```

Expected: types.ts contains `payment_plans`, `payment_installments`, `payment_method`, `payment_installment_status`.

### Task 4: RPC integration test (ownership fail)

**File:** Create `src/domains/payments/repositories/__tests__/transition-to-won.rpc.test.ts`

Write failing test (assume `rpc('transition_to_won_with_payment_plan', ...)` rejects with `42501`):

```ts
import { describe, it, expect } from "vitest"
import { createClient } from "@/integrations/supabase/server"
import { setupAgencyFixture } from "@/test-utils/fixtures"

describe("transition_to_won_with_payment_plan RPC", () => {
  it("rejects user from different agency with 42501", async () => {
    const { submissionA } = await setupAgencyFixture({ name: "A" })
    const { userB } = await setupAgencyFixture({ name: "B" })
    const sb = await createClient({ asUser: userB })
    await expect(
      sb.rpc("transition_to_won_with_payment_plan", {
        p_submission_id: submissionA.id,
        p_metadata: { closed_value_cents: 1000 },
        p_user_id: userB.id,
        p_plan: { totalCents: 1000, depositCents: 0, installmentCount: 1, firstDueDate: "2026-07-01", paymentMethod: "pix" },
        p_installments: [{ position: 1, dueDate: "2026-07-01", amountCents: 1000 }],
      })
    ).rejects.toThrow(/insufficient_privilege|42501/)
  })
})
```

Run: `npm run test -- transition-to-won.rpc`. Expect FAIL (fixture doesn't exist). Implement `src/test-utils/fixtures.ts` minimal helper. Re-run. Expect PASS. Commit.

### Task 5: RPC happy-path integration test

Same file as Task 4. Add:

```ts
it("creates plan + installments atomically on success", async () => {
  const { userA, submissionA } = await setupAgencyFixture({ name: "A" })
  const sb = await createClient({ asUser: userA })
  const { data: planId } = await sb.rpc("transition_to_won_with_payment_plan", {
    p_submission_id: submissionA.id,
    p_metadata: { closed_value_cents: 3000 },
    p_user_id: userA.id,
    p_plan: { totalCents: 3000, depositCents: 1000, installmentCount: 3, firstDueDate: "2026-07-01", paymentMethod: "pix" },
    p_installments: [
      { position: 1, dueDate: "2026-06-18", amountCents: 1000 },
      { position: 2, dueDate: "2026-07-01", amountCents: 1000 },
      { position: 3, dueDate: "2026-07-31", amountCents: 1000 },
    ],
  })
  expect(planId).toBeUUID()
  // assert submission.status === 'won'
  // assert plan row + 3 installment rows exist
})
```

Run, expect PASS. Commit.

### Task 6: RPC atomicity test (rollback)

```ts
it("rolls back status update when installment insert fails", async () => {
  // Pass p_installments with bad data
  // Assert submission.status is unchanged
  // Assert no payment_plans row created
})
```

Commit.

### Task 7: RLS cross-agency test

**File:** `src/domains/payments/repositories/__tests__/rls.test.ts`

```ts
it("user from agency B cannot select payment_plans of agency A", async () => {
  const { planA } = await setupAgencyFixture({ name: "A" })
  const { userB } = await setupAgencyFixture({ name: "B" })
  const sb = await createClient({ asUser: userB })
  const { data } = await sb.from("payment_plans").select("*").eq("id", planA.id)
  expect(data).toEqual([])
})
```

Commit.

---

## Phase 2 — Domain `payments`

### Task 8: Zod schemas

**Files:**
- Create `src/domains/payments/schemas/payment-plan.ts`
- Create `src/domains/payments/schemas/installment.ts`
- Create `src/domains/payments/schemas/__tests__/*.test.ts`

Write failing tests for `paymentPlanInputSchema`, `installmentSchema`, `markInstallmentPaidSchema`. Use AGENTS.md Zod rules (`.max()` before `.regex()`).

Run. Expect FAIL. Implement. Run. Expect PASS.

Commit.

### Task 9: TDD `generateInstallments` (pure)

**File:** `src/domains/payments/services/generate-installments.ts` + `__tests__/`

Test cases (each its own test):
1. Standard: total=10000, deposit=0, count=10, firstDue=2026-07-15 → 10 equal installments on day 15 each month.
2. With deposit: total=10000, deposit=2000, count=5 → position 1 = 2000 (today), positions 2-5 = 2000 each (firstDueDate + N*30 days).
3. count=1, deposit=0: position 1 = totalCents, dueDate = firstDueDate.
4. count=1, deposit=totalCents: position 1 = totalCents, dueDate = today.
5. Rounding: total=100, count=3, deposit=0 → [34, 33, 33] (last absorbs remainder).
6. Leap year: firstDueDate = 2025-02-29 → snap to 2025-02-28.
7. total=0 throws.
8. deposit > total throws.
9. count < 1 throws.

`npm run test:coverage -- generate-installments`. Expect 100%.

Commit.

### Task 10: queryKeys

**File:** `src/domains/payments/queryKeys.ts`

```ts
export const paymentKeys = {
  all: ["payments"] as const,
  plans: {
    all: ["payments", "plans"] as const,
    list: (agencyId: string) => ["payments", "plans", "list", agencyId] as const,
    bySubmission: (submissionId: string) => ["payments", "plans", "submission", submissionId] as const,
  },
  installments: {
    all: ["payments", "installments"] as const,
    byPlan: (planId: string) => ["payments", "installments", "plan", planId] as const,
    listForAgency: (agencyId: string, filters: object) => ["payments", "installments", "agency", agencyId, filters] as const,
  },
}
```

No test required (type-only). Commit.

### Task 11: Repositories

**Files:**
- `src/domains/payments/repositories/payment-plans.ts`
- `src/domains/payments/repositories/payment-installments.ts`
- `src/domains/payments/repositories/transition-to-won.ts`
- `__tests__/payment-plans.test.ts`
- `__tests__/payment-installments.test.ts`
- `__tests__/transition-to-won.test.ts`

Each repository wraps Supabase calls with explicit `agency_id` filter (defense-in-depth, RLS is the actual gate).

Mock Supabase in tests. Verify: args correct, error handling maps known codes to typed results.

Commit per repo.

### Task 12: Aggregations service

**File:** `src/domains/payments/services/payments.ts` + `__tests__/`

Pure functions over already-fetched data:
- `computeKpis(installments, today)` → `{ toReceiveThisMonthCents, overdueCents, receivedThisMonthCents }`
- `computePerTravelerRemaining(totalCents, paidCents, partySize)` → `cents` (rounded)
- `filterInstallments(installments, filters)` → filtered list

Tests cover edge cases (empty, all paid, all overdue, mixed).

Commit.

### Task 13: Server actions

**File:** `src/domains/payments/actions.ts`

```ts
"use server"

export async function payInstallment(input: PayInstallmentInput): Promise<{ ok: true } | { ok: false, error: StaticErrorKey }> { ... }
export async function generatePlanManually(input: GeneratePlanInput): Promise<...> { ... }
export async function archivePlan(input: { planId: string, reason?: string }): Promise<...> { ... }
```

Each action:
- Validates with Zod.
- Calls repository.
- Maps known errors to static localized strings (AGENTS.md allowlist).
- Returns typed result, NEVER `error.message`.

Tests:
- Mock Supabase + auth boundary.
- Verify error mapping (404, 42501, generic).
- Verify Zod rejects bad input.

Commit.

### Task 14: index.ts + lint check

**File:** `src/domains/payments/index.ts`

Exports ONLY: schemas, types, `generateInstallments`, `computeKpis`, `computePerTravelerRemaining`.

Add ESLint rule that fails if anyone imports `payments/actions` or `payments/repositories` via `@/domains/payments` (only via subpath `@/domains/payments/actions` and `@/domains/payments/repositories/...`).

`npm run lint`. Fix.

Commit.

---

## Phase 3 — UI `/receivables`

### Task 15: Route + loading skeleton

**Files:**
- Create `src/app/(app)/receivables/page.tsx`
- Create `src/app/(app)/receivables/loading.tsx`

`loading.tsx` mirrors layout: 3 KPI cards + filters bar + 5 row skeletons.

`page.tsx` is a server component fetching installments via repository + computing KPIs + passing to client component.

Commit.

### Task 16: PageHeader + filters layout

**File:** `src/app/(app)/receivables/_components/receivables-shell.tsx`

Client component composing:
- `<PageHeader title="Recebíveis" description="Acompanhe datas, valores e status dos pagamentos" hidePrimaryAction />`
- `<ReceivablesFilters filters={filters} onChange={setFilters} />`
- `<ReceivablesList ... />`

Commit.

### Task 17: FiltersBar

**File:** `src/app/(app)/receivables/_components/filters.tsx`

Responsive:
- Desktop: inline dropdowns/date pickers.
- Mobile: button "Filtros" → opens Drawer with form + "Aplicar" CTA.

Commit.

### Task 18: ReceivablesList (responsive)

**Files:**
- `src/app/(app)/receivables/_components/receivables-table.tsx` (desktop ≥ md)
- `src/app/(app)/receivables/_components/receivables-cards.tsx` (mobile < md)
- `src/app/(app)/receivables/_components/receivables-list.tsx` (switcher)

Both consume the same view model. Status badge with icon (Check, AlertTriangle, Clock). 44x44 touch targets on cards.

Tests: render with various filters, status badge a11y.

Commit.

### Task 19: MarkAsPaidDialog

**Files:**
- `src/app/(app)/receivables/_components/mark-as-paid-form.tsx`
- Uses `ResponsiveSurface` primitive.

Fields:
- Valor pago (locked to installment amount, helper text "Pagamentos parciais em breve").
- Data do pagamento (default hoje).
- Método de pagamento (enum controlled).
- Comprovante (URL, optional, validated http/https only).

Calls `payInstallment` action. On success, invalidate `paymentKeys.installments.byPlan(planId)` and `paymentKeys.plans.list(agencyId)`.

Tests: render, validation, submission, error toast.

Commit.

### Task 20: Empty states (3 variants)

**File:** `src/app/(app)/receivables/_components/empty-states.tsx`

```ts
type EmptyKind = "no-data" | "no-results" | "legacy-no-plan"
```

EmptyState component with `kind` prop maps to copy + (for `no-results`) "Limpar filtros" button, (for `legacy-no-plan`) "Sincronizar" button calling `generatePlanManually` in a loop.

Commit.

### Task 21: Accessibility tests

**File:** `src/app/(app)/receivables/__tests__/a11y.test.tsx`

Verify:
- PageHeader has h1.
- KPIs use `<dl>`/`<dt>`/`<dd>`.
- Status badges have icon + text.
- Mark-as-paid dialog has focus trap, returns focus on close, Esc cancels.
- Filter Drawer is keyboard-navigable.
- 44x44 touch targets on mobile card actions.

Commit.

### Task 22: Bottom nav

**File:** `src/components/layouts/bottom-navigation.tsx`

Add Recebíveis as item 5. If nav is at max, demote one existing item.

Commit.

---

## Phase 4 — Final

### Task 23: Lint + coverage + build

```bash
npm run lint
npm run test:coverage
npm run build
```

All must pass. Coverage ≥ 75% lines / 70% branches.

### Task 24: Manual QA

- Apply migration locally (`supabase db reset`).
- Create a submission, transition to `won` via existing lead-detail UI.
- Verify `/receivables` shows the plan.
- Mark an installment paid. Verify KPI updates.
- Filter, sort, empty state.
- Mobile viewport.

### Task 25: PR

PR from `feat/payments-mvp-1` → `main`. Description includes:
- Summary of feature.
- "Depends on #PR_LEAD_DETAIL_METRICS_IMPL" if not yet merged.
- Migration applied staging/prod.
- Screenshots of `/receivables` (desktop + mobile, populated + empty).
- Test coverage report link.

---

## Notes for executor

- **Order is strict.** Phase 1 must complete before Phase 2. Phase 2 before Phase 3.
- **TDD throughout.** Each task: failing test → implement → passing test → commit.
- **Frequent commits.** One commit per task minimum; split if task grows.
- **No scope creep.** Skip MVP-2/3 surfaces. Skip editing installments. Skip CSV/PDF. Skip templates.
- **Housekeeping deferred:** stray worktree dirs, contaminated commit 60fc268 on form-builder branch — separate cleanup PR.
