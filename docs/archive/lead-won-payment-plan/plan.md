# Lead Won Payment Plan Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Connect lead `Ganho` transitions to optional payment-plan creation and make won leads without active plans visible and actionable.

**Architecture:** Keep lead semantics in `src/domains/leads`, payment persistence in `src/domains/payments`, and UI composition in shared components plus route-specific surfaces. Use the existing `transition_to_won_with_payment_plan` RPC for atomic `Ganho + plan now`; add focused repositories/actions for later plan creation, plan lookup, active-plan archiving, and pending won lead queries.

**Tech Stack:** Next.js App Router, React client components, Server Actions, Supabase/Postgres/RLS, Zod, Vitest + Testing Library, Tailwind/shadcn TripKit primitives.

---

## File Map

- Modify `CURRENT.md` — point agents to this active cycle.
- Create `feature-work/lead-won-payment-plan/work.md` — execution journal for non-obvious decisions.
- Create migration `supabase/migrations/<timestamp>_allow_archived_payment_plan_history.sql` — replace `payment_plans.submission_id` unique constraint with a partial unique active-plan index.
- Modify `src/domains/leads/services/lead-pipeline.ts` — add semantic status helpers.
- Modify `src/domains/leads/index.ts` — export semantic helpers.
- Modify `src/domains/leads/schemas/status-extras.ts` and tests if `booking_confirmed` is currently required/accepted for `won`.
- Modify `src/components/trips/status-expansion-form.tsx` — remove `Reserva confirmada`, add optional payment-plan expansion, use shared form.
- Create `src/domains/payments/schemas/payment-plan.ts` — Zod schemas for plan creation.
- Create `src/domains/payments/repositories/payment-plans.ts` — active/archived plan queries, pending won lead query, insert/archive helpers.
- Create `src/domains/payments/repositories/transition-to-won.ts` — wrapper around `transition_to_won_with_payment_plan`.
- Modify `src/domains/payments/repositories/payment-installments.ts` — exclude archived plans from active receivables queries; add helpers if needed for plan details.
- Modify `src/domains/payments/actions.ts` — add `transitionToWonWithPaymentPlanAction`, `createPaymentPlanForWonSubmissionAction`, and archive support.
- Create `src/components/payments/payment-plan-form.tsx` — shared client form with installment preview.
- Create `src/components/trips/lead-payment-plan-section.tsx` — drawer section for active plan, no-plan state, and archived history.
- Modify `src/app/api/submissions/[submissionId]/route.ts` — include payment-plan data for the drawer.
- Modify `src/components/trips/submissions-drawer.tsx` — render the payment-plan section and route status changes through new actions when needed.
- Modify `src/components/trips/submission-row.tsx` — avoid silent exit from `Ganho` with active plan in row menu, or route row status changes through safe semantics.
- Modify `src/components/trips/submissions-bulk-action-bar.tsx` and `src/domains/leads/actions.ts` — block bulk exit from revenue status when active plans exist.
- Create `src/app/(app)/receivables/_components/won-without-plan-panel.tsx` — pending won leads panel.
- Modify `src/app/(app)/receivables/page.tsx` and `receivables-list.tsx` — fetch/render pending won leads and let search filter both lists.

---

## Task 0: Active Cycle Setup

**Files:**
- Modify: `CURRENT.md`
- Create: `feature-work/lead-won-payment-plan/work.md`

- [ ] **Step 1: Point CURRENT.md at this cycle**

Replace the “No cycle is active” note with:

```md
# Current Cycle

cycle: lead-won-payment-plan
plan: feature-work/lead-won-payment-plan/plan.md
branch: main
```

- [ ] **Step 2: Create work journal**

Create `feature-work/lead-won-payment-plan/work.md`:

```md
# Lead Won Payment Plan Work Journal

## Decisions During Execution

- 2026-07-02: Started from locked spec `docs/superpowers/specs/2026-07-02-lead-won-payment-plan-design.md`.
```

- [ ] **Step 3: Verify files are tracked**

Run: `git status --short`

Expected: `CURRENT.md`, `feature-work/lead-won-payment-plan/plan.md`, and `feature-work/lead-won-payment-plan/work.md` appear as changed/untracked.

- [ ] **Step 4: Commit setup**

```bash
git add CURRENT.md feature-work/lead-won-payment-plan/plan.md feature-work/lead-won-payment-plan/work.md
git commit -m "docs: start lead won payment plan cycle"
```

---

## Task 1: Lead Semantic Helpers

**Files:**
- Modify: `src/domains/leads/services/lead-pipeline.ts`
- Modify: `src/domains/leads/index.ts`
- Test: `src/domains/leads/services/__tests__/lead-pipeline.test.ts`

- [ ] **Step 1: Write failing tests**

Add tests to `src/domains/leads/services/__tests__/lead-pipeline.test.ts`:

```ts
import {
  canHavePaymentPlan,
  isLostStatus,
  isRevenueStatus,
  requiresClosedValue,
} from "../lead-pipeline"

describe("lead semantic status helpers", () => {
  it("treats won as the only revenue status today", () => {
    expect(isRevenueStatus("won")).toBe(true)
    expect(isRevenueStatus("new")).toBe(false)
    expect(isRevenueStatus("contacted")).toBe(false)
    expect(isRevenueStatus("negotiating")).toBe(false)
    expect(isRevenueStatus("lost")).toBe(false)
  })

  it("requires closed value only for statuses that can generate receivables", () => {
    expect(requiresClosedValue("won")).toBe(true)
    expect(canHavePaymentPlan("won")).toBe(true)
    expect(requiresClosedValue("negotiating")).toBe(false)
    expect(canHavePaymentPlan("negotiating")).toBe(false)
  })

  it("keeps lost as non-revenue terminal status", () => {
    expect(isLostStatus("lost")).toBe(true)
    expect(isLostStatus("won")).toBe(false)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- src/domains/leads/services/__tests__/lead-pipeline.test.ts`

Expected: FAIL because the helper exports do not exist.

- [ ] **Step 3: Implement helpers**

Add to `src/domains/leads/services/lead-pipeline.ts`:

```ts
export function isRevenueStatus(status: string): status is LeadStageKey {
  return getStage(status)?.isWon === true
}

export function isLostStatus(status: string): status is LeadStageKey {
  return getStage(status)?.isLost === true
}

export function requiresClosedValue(status: string): boolean {
  return isRevenueStatus(status)
}

export function canHavePaymentPlan(status: string): boolean {
  return isRevenueStatus(status)
}
```

Export those helpers from `src/domains/leads/index.ts` next to `statusLabel`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test -- src/domains/leads/services/__tests__/lead-pipeline.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/domains/leads/services/lead-pipeline.ts src/domains/leads/index.ts src/domains/leads/services/__tests__/lead-pipeline.test.ts
git commit -m "feat(leads): add semantic status helpers"
```

---

## Task 2: Remove Booking Confirmation From Won Metadata

**Files:**
- Modify: `src/domains/leads/schemas/status-extras.ts`
- Modify: `src/components/trips/status-expansion-form.tsx`
- Tests: existing status/schema tests under `src/domains/leads/schemas/__tests__/` and `src/components/trips/__tests__/status-expansion-form.test.tsx`

- [ ] **Step 1: Write failing tests**

Add or update tests so `won` metadata accepts `closed_value_cents` and optional `notes`, but rejects `booking_confirmed` as unrecognized.

Expected schema assertion:

```ts
expect(() => validateStatusMetadata("won", { closed_value_cents: 100_00 })).not.toThrow()
expect(() =>
  validateStatusMetadata("won", {
    closed_value_cents: 100_00,
    booking_confirmed: true,
  })
).toThrow()
```

Expected component assertion:

```ts
render(<StatusExpansionForm targetStatus="won" onCancel={vi.fn()} onSave={onSave} />)
expect(screen.queryByLabelText(/reserva confirmada/i)).not.toBeInTheDocument()
```

- [ ] **Step 2: Run tests to verify failure**

Run: `npm run test -- status-expansion-form submission`

Expected: FAIL until schema/component are updated.

- [ ] **Step 3: Implement minimal changes**

In `status-expansion-form.tsx`:

- remove `bookingConfirmed` from `FormState` and `EMPTY_STATE`;
- remove checkbox markup for `Reserva confirmada`;
- change `won.toMetadata` to return only `{ closed_value_cents: s.closedValueCents }` plus notes added by the existing common logic.

In `status-extras.ts`, change the `won` schema to require only `closed_value_cents` and optional `notes` if notes are currently accepted there.

- [ ] **Step 4: Run tests**

Run: `npm run test -- status-expansion-form submission`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/domains/leads/schemas/status-extras.ts src/components/trips/status-expansion-form.tsx src/domains/leads/schemas/__tests__ src/components/trips/__tests__/status-expansion-form.test.tsx
git commit -m "feat(leads): simplify won status metadata"
```

---

## Task 3: Payment Plan History Migration

**Files:**
- Create: `supabase/migrations/<timestamp>_allow_archived_payment_plan_history.sql`

- [ ] **Step 1: Write migration**

Create a migration with this shape, using the actual existing constraint name from local schema if it differs:

```sql
-- Allow historical archived payment plans while keeping one active plan per submission.

alter table public.payment_plans
  drop constraint if exists payment_plans_submission_id_key;

create unique index if not exists payment_plans_one_active_per_submission_idx
  on public.payment_plans(submission_id)
  where archived_at is null;
```

- [ ] **Step 2: Verify migration syntax locally if Supabase is available**

Run: `npx supabase db reset`

Expected: migration applies. If local Supabase is not running, record the blocker in `feature-work/lead-won-payment-plan/work.md` and continue with SQL review plus tests.

- [ ] **Step 3: Commit migration before applying remotely**

```bash
git add supabase/migrations/*_allow_archived_payment_plan_history.sql feature-work/lead-won-payment-plan/work.md
git commit -m "feat(db): allow archived payment plan history"
```

---

## Task 4: Payment Plan Schemas

**Files:**
- Create: `src/domains/payments/schemas/payment-plan.ts`
- Modify: `src/domains/payments/index.ts`
- Test: `src/domains/payments/schemas/__tests__/payment-plan.test.ts`

- [ ] **Step 1: Write failing schema tests**

Create `payment-plan.test.ts` covering valid payload, invalid date, invalid payment method, deposit greater than total, and notes max length.

Expected input shape:

```ts
const valid = {
  submissionId: "11111111-1111-4111-8111-111111111111",
  totalCents: 480_000,
  depositCents: 0,
  installmentCount: 3,
  firstDueDate: "2026-07-02",
  paymentMethod: "pix",
  notes: "Entrada combinada por WhatsApp",
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- src/domains/payments/schemas/__tests__/payment-plan.test.ts`

Expected: FAIL because schema file does not exist.

- [ ] **Step 3: Implement schema**

Create `src/domains/payments/schemas/payment-plan.ts` with:

```ts
import { z } from "zod"

export const paymentMethodSchema = z.enum([
  "pix",
  "credit_card",
  "boleto",
  "transfer",
  "cash",
  "other",
])

const centsSchema = z.number().int().min(0).max(1_000_000_000_00)

const dueDateSchema = z
  .string()
  .max(10)
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida (YYYY-MM-DD).")

export const createPaymentPlanSchema = z
  .object({
    submissionId: z.string().uuid().max(64),
    totalCents: centsSchema.refine((v) => v > 0, "Valor total deve ser positivo."),
    depositCents: centsSchema,
    installmentCount: z.number().int().min(1).max(360),
    firstDueDate: dueDateSchema,
    paymentMethod: paymentMethodSchema,
    notes: z.string().max(2000).optional(),
  })
  .superRefine((input, ctx) => {
    if (input.depositCents > input.totalCents) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["depositCents"],
        message: "Entrada não pode exceder o valor total.",
      })
    }
    if (input.installmentCount > 1 && input.depositCents === input.totalCents) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["depositCents"],
        message: "Entrada total exige parcela única.",
      })
    }
  })

export type CreatePaymentPlanInput = z.infer<typeof createPaymentPlanSchema>
```

Export the schema/type from `src/domains/payments/index.ts` only if it is client-safe and needed by UI.

- [ ] **Step 4: Run test**

Run: `npm run test -- src/domains/payments/schemas/__tests__/payment-plan.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/domains/payments/schemas/payment-plan.ts src/domains/payments/schemas/__tests__/payment-plan.test.ts src/domains/payments/index.ts
git commit -m "feat(payments): add payment plan schema"
```

---

## Task 5: Payment Plan Repositories

**Files:**
- Create: `src/domains/payments/repositories/payment-plans.ts`
- Create: `src/domains/payments/repositories/transition-to-won.ts`
- Modify: `src/domains/payments/repositories/payment-installments.ts`
- Tests: `src/domains/payments/repositories/__tests__/payment-plans.test.ts`, `transition-to-won.test.ts`, existing `payment-installments.test.ts`

- [ ] **Step 1: Write failing repository tests**

Cover these contracts:

- `selectWonSubmissionsWithoutActivePlan(agencyId)` filters `trip_submissions.status = won`, joins traveler/trip, and excludes active payment plans.
- `selectPaymentPlanBundleForSubmission(submissionId, agencyId)` returns active plan, archived plans, and installments.
- `archiveActivePaymentPlanForSubmission({ submissionId, agencyId })` updates active plan `archived_at`, cancels only `pending` installments, leaves `paid` rows alone.
- `transitionToWonWithPaymentPlan(...)` calls RPC `transition_to_won_with_payment_plan` with generated plan/installment JSON.
- `selectInstallmentsForAgency` excludes archived plans with `.is("payment_plans.archived_at", null)` or equivalent active-plan filter.

- [ ] **Step 2: Run tests to verify failure**

Run: `npm run test -- src/domains/payments/repositories/__tests__`

Expected: FAIL for missing functions/filter assertions.

- [ ] **Step 3: Implement repository functions**

Implement server-only repositories. Use `import "server-only"` as the first line. Use Supabase query builders consistent with existing repository tests.

Core exported types:

```ts
export interface WonSubmissionWithoutPlan {
  id: string
  trip_group_id: string
  traveler_id: string
  status: "won"
  submitted_at: string
  last_won_at: string | null
  closed_value_cents: number | null
  travelers: { id: string; full_name: string; email: string; phone: string }
  trip_groups: { id: string; name: string; agency_id: string }
}

export interface PaymentPlanBundle {
  activePlan: PaymentPlanWithInstallments | null
  archivedPlans: PaymentPlanWithInstallments[]
}
```

For `selectWonSubmissionsWithoutActivePlan`, prefer a query that can be tested clearly. If PostgREST anti-join is awkward, query won submissions with the latest won metadata and active payment plans separately, then filter with a `Set` in the repository. Keep the result size bounded or agency-scoped.

- [ ] **Step 4: Run repository tests**

Run: `npm run test -- src/domains/payments/repositories/__tests__`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/domains/payments/repositories src/domains/payments/repositories/__tests__
git commit -m "feat(payments): add payment plan repositories"
```

---

## Task 6: Payment Actions

**Files:**
- Modify: `src/domains/payments/actions.ts`
- Tests: `src/domains/payments/__tests__/actions.test.ts`

- [ ] **Step 1: Write failing action tests**

Add tests for:

- `transitionToWonWithPaymentPlanAction` validates input, generates installments server-side, calls repository, revalidates affected paths, returns `{ ok: true }`.
- `createPaymentPlanForWonSubmissionAction` rejects missing `closed_value_cents` with static message.
- duplicate active plan maps to `Este lead já tem um plano de pagamento ativo.`
- invalid input maps to `Revise os dados do plano e tente novamente.`

- [ ] **Step 2: Run tests to verify failure**

Run: `npm run test -- src/domains/payments/__tests__/actions.test.ts`

Expected: FAIL for missing action exports.

- [ ] **Step 3: Implement actions**

Keep the file-level `"use server"`. Use existing static error style. Add constants:

```ts
const PLAN_ERRORS = {
  lead_not_found: "Lead não encontrado.",
  forbidden: "Você não tem permissão para alterar este lead.",
  missing_closed_value: "Este ganho não tem valor fechado registrado.",
  active_plan_exists: "Este lead já tem um plano de pagamento ativo.",
  invalid_plan: "Revise os dados do plano e tente novamente.",
  generic: "Não foi possível salvar o plano. Tente novamente.",
} as const
```

Use `generateInstallments` server-side with `today = new Date()` and convert dates to `YYYY-MM-DD` before sending to the RPC.

Invalidate at least `/receivables` and customer/trip affected paths after successful mutations.

- [ ] **Step 4: Run action tests**

Run: `npm run test -- src/domains/payments/__tests__/actions.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/domains/payments/actions.ts src/domains/payments/__tests__/actions.test.ts
git commit -m "feat(payments): add payment plan actions"
```

---

## Task 7: Shared Payment Plan Form

**Files:**
- Create: `src/components/payments/payment-plan-form.tsx`
- Test: `src/components/payments/__tests__/payment-plan-form.test.tsx`

- [ ] **Step 1: Write failing component tests**

Tests must verify:

- displays `Valor fechado registrado` as locked/disabled;
- default method is Pix;
- preview updates when installment count changes;
- submit returns `depositCents`, `installmentCount`, `firstDueDate`, `paymentMethod`, and `notes`;
- invalid deposit greater than total prevents submit and shows helper copy.

- [ ] **Step 2: Run test to verify failure**

Run: `npm run test -- src/components/payments/__tests__/payment-plan-form.test.tsx`

Expected: FAIL because component does not exist.

- [ ] **Step 3: Implement component**

Create a client component using existing `Button`, `CurrencyInput`, and design tokens. Props:

```ts
interface PaymentPlanFormSubmitPayload {
  depositCents: number
  installmentCount: number
  firstDueDate: string
  paymentMethod: "pix" | "credit_card" | "boleto" | "transfer" | "cash" | "other"
  notes?: string
}

interface PaymentPlanFormProps {
  totalCents: number
  onSubmit: (payload: PaymentPlanFormSubmitPayload) => void | Promise<void>
  onCancel?: () => void
  submitLabel?: string
  isSubmitting?: boolean
}
```

Use `generateInstallments` for preview and catch validation errors into a visible `text-destructive` message.

- [ ] **Step 4: Run component tests**

Run: `npm run test -- src/components/payments/__tests__/payment-plan-form.test.tsx`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/payments/payment-plan-form.tsx src/components/payments/__tests__/payment-plan-form.test.tsx
git commit -m "feat(payments): add payment plan form"
```

---

## Task 8: Lead Drawer Payment Plan Data

**Files:**
- Modify: `src/app/api/submissions/[submissionId]/route.ts`
- Create: `src/components/trips/lead-payment-plan-section.tsx`
- Modify: `src/components/trips/submissions-drawer.tsx`
- Tests: `src/app/api/submissions/__tests__/route.test.ts`, `src/components/trips/__tests__/lead-payment-plan-section.test.tsx`, existing drawer tests

- [ ] **Step 1: Write failing tests**

API route test asserts response includes `paymentPlan` with `activePlan` and `archivedPlans`.

Component tests assert:

- active plan shows contracted/received/balance;
- won without plan shows `Ganho sem plano` and `Criar plano`;
- missing closed value shows guidance and disables creation;
- archived plans render collapsed history.

- [ ] **Step 2: Run tests to verify failure**

Run: `npm run test -- src/app/api/submissions src/components/trips/__tests__/lead-payment-plan-section.test.tsx`

Expected: FAIL.

- [ ] **Step 3: Implement data and section**

Extend route to call payment-plan repository after `selectSubmissionById`. Keep error classification static.

Render `LeadPaymentPlanSection` immediately after `LeadDrawerStatusStepper` and any expanded status form in `SubmissionsDrawer`.

- [ ] **Step 4: Run tests**

Run: `npm run test -- src/app/api/submissions src/components/trips/__tests__/lead-payment-plan-section.test.tsx`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/app/api/submissions/[submissionId]/route.ts src/components/trips/lead-payment-plan-section.tsx src/components/trips/submissions-drawer.tsx src/app/api/submissions/__tests__/route.test.ts src/components/trips/__tests__/lead-payment-plan-section.test.tsx
git commit -m "feat(trips): show payment plan in lead drawer"
```

---

## Task 9: Optional Plan Creation In Won Form

**Files:**
- Modify: `src/components/trips/status-expansion-form.tsx`
- Modify: `src/components/trips/submissions-drawer.tsx`
- Tests: `src/components/trips/__tests__/status-expansion-form.test.tsx`, drawer interaction tests

- [ ] **Step 1: Write failing tests**

Assert the won form starts without payment fields, shows `Criar plano agora`, expands the shared form, and changes submit label to `Marcar como ganho e criar plano`.

Assert drawer calls `transitionToWonWithPaymentPlanAction` when plan payload is submitted and existing `updateSubmissionStatusAction` when saving without plan.

- [ ] **Step 2: Run tests to verify failure**

Run: `npm run test -- status-expansion-form SubmissionsDrawer`

Expected: FAIL.

- [ ] **Step 3: Implement branching**

Update form save contract to support either metadata-only or metadata plus plan payload. Keep the public component API explicit:

```ts
type WonStatusSavePayload = {
  metadata: Record<string, unknown>
  paymentPlan?: PaymentPlanFormSubmitPayload
}
```

Only use the new action when `targetStatus` is revenue and `paymentPlan` exists.

- [ ] **Step 4: Run tests**

Run: `npm run test -- status-expansion-form SubmissionsDrawer`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/trips/status-expansion-form.tsx src/components/trips/submissions-drawer.tsx src/components/trips/__tests__
git commit -m "feat(leads): create payment plan while marking won"
```

---

## Task 10: Safe Exit From Revenue Status

**Files:**
- Modify: `src/components/trips/submissions-drawer.tsx`
- Modify: `src/components/trips/submission-row.tsx`
- Modify: `src/domains/leads/actions.ts`
- Tests: drawer/row/bulk action tests

- [ ] **Step 1: Write failing tests**

Tests:

- drawer asks for confirmation when moving a revenue lead with active plan to non-revenue status;
- confirming calls an action path that archives active plan and changes status;
- canceling leaves status unchanged;
- row menu does not silently move a won lead with active plan out of won;
- bulk action returns a static error when selected rows include won leads with active plans.

- [ ] **Step 2: Run tests to verify failure**

Run: `npm run test -- submissions-drawer submission-row actions-bulk`

Expected: FAIL.

- [ ] **Step 3: Implement safe transitions**

Add payment-plan active lookup before bulk transition. If any selected row has an active plan and target is non-revenue, return:

`Alguns leads têm planos ativos. Atualize esses leads individualmente.`

In drawer, use an explicit confirmation surface with destructive/outline buttons before archiving.

- [ ] **Step 4: Run tests**

Run: `npm run test -- submissions-drawer submission-row actions-bulk`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/trips/submissions-drawer.tsx src/components/trips/submission-row.tsx src/domains/leads/actions.ts src/components/trips/__tests__ src/domains/leads/__tests__
git commit -m "feat(leads): guard revenue exits with active plans"
```

---

## Task 11: `/receivables` Won Without Plan Panel

**Files:**
- Create: `src/app/(app)/receivables/_components/won-without-plan-panel.tsx`
- Modify: `src/app/(app)/receivables/page.tsx`
- Modify: `src/app/(app)/receivables/_components/receivables-list.tsx`
- Tests: receivables component tests

- [ ] **Step 1: Write failing tests**

Assert:

- panel appears above list when pending won leads exist;
- it renders at most five rows before expansion;
- `Ver todos` expands remaining rows inline;
- text search filters both pending leads and receivables;
- status/period installment filters do not hide pending leads.

- [ ] **Step 2: Run tests to verify failure**

Run: `npm run test -- src/app/(app)/receivables/_components`

Expected: FAIL.

- [ ] **Step 3: Implement panel and page fetch**

Fetch pending leads in `page.tsx` with `selectWonSubmissionsWithoutActivePlan(agencyId)`. Pass to `ReceivablesList` or a shell component. Keep the panel visually compact with `Panel`, `Button`, warm alert/status hints, and no decorative shadows.

- [ ] **Step 4: Run tests**

Run: `npm run test -- src/app/(app)/receivables/_components`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/app/(app)/receivables/page.tsx src/app/(app)/receivables/_components src/domains/payments/repositories/payment-plans.ts
git commit -m "feat(receivables): show won leads without plans"
```

---

## Task 12: Final Verification

**Files:**
- Any file touched by previous tasks.

- [ ] **Step 1: Run targeted test suite**

Run:

```bash
npm run test -- src/domains/leads src/domains/payments src/components/payments src/components/trips src/app/api/submissions src/app/(app)/receivables
```

Expected: PASS.

- [ ] **Step 2: Run lint**

Run: `npm run lint`

Expected: PASS.

- [ ] **Step 3: Run coverage**

Run: `npm run test:coverage`

Expected: PASS with repo thresholds.

- [ ] **Step 4: Run build**

Run: `npm run build`

Expected: PASS.

- [ ] **Step 5: Manual smoke test**

Using local app:

- create or open a lead;
- mark it as `Ganho` without plan;
- verify drawer shows `Ganho sem plano`;
- verify `/receivables` panel shows the lead;
- create a plan from the drawer;
- verify installments appear in `/receivables`;
- mark one installment paid;
- move lead out of `Ganho` and confirm archive;
- verify pending installments disappear from active `/receivables` and archived plan remains in drawer.

- [ ] **Step 6: Commit verification fixes if needed**

If verification required fixes:

```bash
git add <fixed-files>
git commit -m "fix: stabilize lead won payment plan flow"
```

Do not create an empty commit if no fixes were needed.

---

## Self-Review

- Spec coverage: all locked decisions from `docs/superpowers/specs/2026-07-02-lead-won-payment-plan-design.md` map to Tasks 1-12.
- Placeholder scan: no `TBD`, `TODO`, or unbounded “handle appropriately” steps remain.
- Type consistency: status helpers, action names, form payload names, and repository concepts are reused consistently across tasks.
