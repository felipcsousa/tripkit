# Cycle 4 — Customer 360 + Coverage Hardening Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task.

**Goal:** Ship the read-only Customer 360 detail page at `/clientes/[id]` (Identidade, Viagens, Submissões, Pagamentos) and harden coverage on `trips/services/trip-groups.ts`, `payments/repositories/payment-installments.ts`, `trips/services/{public-form,form-fields}.ts`, plus the `runAction` migration in `leads/actions.ts`. One PR, two atomic commits.

**Architecture:** Two-commit PR. Commit 1 is pure test+refactor work that drives the coverage gate green. Commit 2 is the Customer 360 feature: 2 new agency-scoped repository functions (`selectSubmissionsForTraveler`, `selectInstallmentsForTraveler`), 1 new pure service (`loadCustomerFullDetail`), 1 new view-model adapter (`toCustomerDetailViewModel`), 1 new visual component (`CustomerDetailView`) composing 3 new `Panel`s with locked primitives, plus a PageHeader widening and a `CustomerIdentity` Button-migration refactor.

**Tech Stack:** Next.js 16 (App Router), React 19, Supabase, TanStack Query, Tailwind, shadcn/ui, Zod, Vitest + Testing Library.

**Worktree:** `.worktrees/feat-pending-decision` on branch `feat/customer-360`.

---

## Commit 1 — `test+refactor: harden trips+payments services and migrate to runAction`

**Pre-flight check:** Verify baseline test state. Run `npm run test:coverage 2>&1 | tail -20` and confirm current coverage of `trips/services/trip-groups.ts` (~1.61%) and the absence of `payments/repositories/__tests__/payment-installments.test.ts`.

### Task 1.1: Extend `trips/services/__tests__/trip-groups.test.ts` for full coverage

**Files:**
- Modify: `src/domains/trips/services/__tests__/trip-groups.test.ts` (existing — currently only covers `tripGroupStatusLabel`)

**Step 1:** Read `src/domains/trips/services/trip-groups.ts` end-to-end to enumerate the exports that need coverage. Note the slug-collision retry loop, all 5 lifecycle transitions (`publishTripGroup`, `closeTripGroup`, `reopenTripGroup`, `unpublishTripGroup`, `softDeleteTrip`), `getTripGroupForAgency` 3 reasons, `listTripGroups` cursor passthrough.

**Step 2:** Append a `describe("trip-groups service", ...)` block with mocked `repositories/trip-groups` and `next/cache` (the existing `vi.mock` patterns in `__tests__/customer-directory.test.ts` and `leads/repositories/__tests__/travelers-upsert.test.ts` are the reference). Cover at minimum:

```ts
describe("createTripGroup", () => {
  it("retries on slug collision (23505) and succeeds on the second attempt");
  it("throws slug_collision after 5 attempts");
  it("propagates non-collision errors without retry");
});

describe("publishTripGroup", () => { it("calls update with published status"); });
describe("closeTripGroup", () => { it("calls update with closed status"); });
describe("reopenTripGroup", () => { it("calls update with open status"); });
describe("unpublishTripGroup", () => { it("calls update with draft status"); });
describe("softDeleteTrip", () => { it("calls update with deleted status"); });

describe("getTripGroupForAgency", () => {
  it("returns null when repo returns not_found");
  it("returns null when trip belongs to another agency");
  it("returns null when trip is closed");
  it("returns the trip on happy path");
});

describe("listTripGroups", () => {
  it("passes cursor, limit, and status through to the repository");
});
```

**Step 3:** Run `npm run test -- src/domains/trips/services/__tests__/trip-groups.test.ts 2>&1 | tail -20`. Expected: All new tests pass (we are extending, not adding behavior).

**Step 4:** Run `npm run test:coverage -- src/domains/trips/services/trip-groups.ts 2>&1 | tail -25`. Expected: `trip-groups.ts` lines ≥ 75%. If not, identify and cover the missing branches in the same test file.

**Step 5:** Commit.
```bash
git add src/domains/trips/services/__tests__/trip-groups.test.ts
git commit -m "test(trips): cover trip-groups service lifecycle and edge cases"
```

### Task 1.2: Add `payments/repositories/__tests__/payment-installments.test.ts`

**Files:**
- Create: `src/domains/payments/repositories/__tests__/payment-installments.test.ts`

**Step 1:** Read `src/domains/payments/repositories/payment-installments.ts` to enumerate functions. Reference mock pattern from `leads/repositories/__tests__/travelers-upsert.test.ts` (mock `@/integrations/supabase/server`).

**Step 2:** Write tests covering:

```ts
describe("selectInstallmentsForAgency", () => {
  it("queries payment_installments_with_status scoped by agency_id");
  it("filters by status → effective_status column");
  it("filters by tripGroupId → payment_plans.trip_group_id");
  it("filters by dateFrom → due_date >= dateFrom");
  it("filters by dateTo → due_date <= dateTo");
  it("orders by due_date ascending");
  it("returns empty array on no rows");
});

describe("updateInstallmentAsPaid", () => {
  it("reads then updates the installment with paid_at + paid_amount_cents");
  it("throws PaymentNotFoundError when installment is missing");
  it("throws when installment belongs to a different agency (404 path)");
});
```

**Step 3:** Run `npm run test -- src/domains/payments/repositories/__tests__/payment-installments.test.ts 2>&1 | tail -20`. Expected: All pass.

**Step 4:** Run `npm run test:coverage -- src/domains/payments/repositories/payment-installments.ts 2>&1 | tail -25`. Expected: lines ≥ 75%.

**Step 5:** Commit.
```bash
git add src/domains/payments/repositories/__tests__/payment-installments.test.ts
git commit -m "test(payments): cover payment-installments repository"
```

### Task 1.3: Add `trips/services/__tests__/public-form.test.ts` and `form-fields.test.ts`

**Files:**
- Create: `src/domains/trips/services/__tests__/public-form.test.ts`
- Create: `src/domains/trips/services/__tests__/form-fields.test.ts`

**Step 1:** Read both source files. For `public-form.ts` cover: `getPublicFormBundle` (cache miss returns fresh, cache hit returns cached, returns null when trip is missing). For `form-fields.ts` cover: `addFormField`, `editFormField`, `archiveFormField`, `reinstateFormField`, `reorderFormFields` — all with mocked repository and assert the `revalidatePath('trips/<id>/form')` call where applicable.

**Step 2:** Write tests using the existing `vi.mock` patterns.

**Step 3:** Run targeted tests. Expected: All pass.

**Step 4:** Run coverage on both files. Expected: lines ≥ 75% each.

**Step 5:** Commit.
```bash
git add src/domains/trips/services/__tests__/public-form.test.ts src/domains/trips/services/__tests__/form-fields.test.ts
git commit -m "test(trips): cover public-form and form-fields services"
```

### Task 1.4: Migrate `leads/actions.ts` public + bulk actions to `runAction`

**Files:**
- Modify: `src/domains/leads/actions.ts`

**Step 1:** Read `src/domains/_shared/action-result.ts` to understand the `runAction` API (`runAction(label, fn) => Promise<{ error: string } | undefined>`). Read current `submitPublicInterestAction`, `updateSubmissionStatusAction`, `bulkUpdateSubmissionStatusAction` — they currently hand-roll try/catch + `ERRORS.*` constants.

**Step 2:** Refactor each of the 3 actions to use `runAction`. Keep the existing static `ERRORS` string constants (move them to local-scope `const ERRORS = { ... }` if needed), and convert the catch block to a `runAction` call. Preserve the action's exact return type (look at the consumers' types).

**Step 3:** Update or extend `src/domains/leads/actions-manual.test.ts` to assert the new contract (still returns `{ error: string } | undefined`). Add a new `src/domains/leads/actions-public.test.ts` and `src/domains/leads/actions-bulk.test.ts` if not present, covering the happy path + the static error string assertions.

**Step 4:** Run `npm run test -- src/domains/leads 2>&1 | tail -20`. Expected: All pass. Run `npm run test:coverage -- src/domains/leads/actions.ts 2>&1 | tail -20`. Expected: lines ≥ 75%.

**Step 5:** Commit.
```bash
git add src/domains/leads/actions.ts src/domains/leads/__tests__/
git commit -m "refactor(leads): migrate public and bulk actions to runAction"
```

### Task 1.5: Adopt `invalidateSubmissionAffectedPaths` in `leads/actions.ts`

**Files:**
- Modify: `src/domains/leads/actions.ts`

**Step 1:** Read `src/domains/_shared/cache-tags.ts` to confirm the `invalidateSubmissionAffectedPaths(submissionId, agencyId)` signature. Identify the 4 raw `revalidatePath`/`revalidateTag` calls in the 3 migrated actions (Task 1.4) that should be replaced.

**Step 2:** Replace the 4 raw calls with `invalidateSubmissionAffectedPaths(...)` where the helper covers the same paths, and keep raw calls only for paths the helper does not yet cover (note them in code comments if kept).

**Step 3:** Run `npm run test -- src/domains/leads 2>&1 | tail -10`. Expected: All pass.

**Step 4:** Commit.
```bash
git add src/domains/leads/actions.ts
git commit -m "refactor(leads): consolidate cache invalidation via shared helper"
```

### Task 1.6: Refactor `payments/actions.ts` to use shared `ActionResult` + `isActionError`

**Files:**
- Modify: `src/domains/payments/actions.ts`

**Step 1:** Read current `payments/actions.ts` to find the local `ActionResult<T = void>` alias and `toActionError` helper. Confirm 4 distinct error classes (`PaymentUnauthenticatedError`, `PaymentForbiddenError`, `PaymentNotFoundError`, `PaymentValidationError`).

**Step 2:** Move the `ActionResult<T>` type alias (or re-export) into `src/domains/_shared/action-result.ts`. Update `payments/actions.ts` to import `ActionResult` and `isActionError` from the shared module. Delete the local alias. Keep the 4 error classes as service-layer boundary types (they map to 4 distinct localized strings; do NOT collapse to `runAction`'s generic error path).

**Step 3:** Run `npm run test -- src/domains/payments 2>&1 | tail -20`. Expected: All pass.

**Step 4:** Commit.
```bash
git add src/domains/_shared/action-result.ts src/domains/payments/actions.ts
git commit -m "refactor(payments): use shared ActionResult and isActionError from _shared"
```

### Task 1.7: Verify commit 1 is green

**Step 1:** Run `npm run lint 2>&1 | tail -5`. Expected: 0 errors.

**Step 2:** Run `npm run test:coverage 2>&1 | tail -25`. Expected: All thresholds pass (lines/statements/functions ≥ 75%, branches ≥ 70%). If not, identify the remaining cliff and add targeted tests.

**Step 3:** Run `npm run build 2>&1 | tail -15`. Expected: Build succeeds.

**Step 4:** Report `Commit 1 ready — coverage green, lint green, build green`.

---

## Commit 2 — `feat(clientes): customer 360 detail view`

### Task 2.1: Widen `PageHeader` props to `ReactNode`

**Files:**
- Modify: `src/components/layouts/page-header.tsx` (lines 5-9 area)

**Step 1:** Read the file. The current types are `title: string`, `description?: string`, `meta?: ReactNode`. Change to `title?: ReactNode`, `description?: ReactNode`. Backward-compatible — every existing call site passes a string, which is a valid `ReactNode`.

**Step 2:** Run `npm run lint 2>&1 | tail -5` and `npm run test 2>&1 | tail -5`. Expected: green. (No test changes needed since the type widening is backward-compatible.)

**Step 3:** Commit.
```bash
git add src/components/layouts/page-header.tsx
git commit -m "refactor(layouts): widen PageHeader title and description to ReactNode"
```

### Task 2.2: Add Zod schemas `SubmissionListItemSchema` and `InstallmentListItemSchema`

**Files:**
- Modify: `src/domains/leads/schemas/submission.ts` (append)
- Modify: `src/domains/payments/schemas/installment.ts` (append)

**Step 1:** Read both files to find the existing pattern (e.g., `TravelerSchema`, `InstallmentSchema`). Add the new schemas with `.max()` before `.regex()` per AGENTS.md:

```ts
// src/domains/leads/schemas/submission.ts
export const SubmissionListItemSchema = z.object({
  id: z.string().uuid().max(64),
  tripGroupId: z.string().uuid().max(64),
  tripName: z.string().max(200),
  tripSlug: z.string().max(120),
  status: z.enum(["new", "contacted", "negotiating", "won", "lost"]),
  partySize: z.number().int().min(1).max(50),
  submittedAt: z.string().datetime().max(40),
  source: z.string().max(40),
});
export type SubmissionListItem = z.infer<typeof SubmissionListItemSchema>;
```

```ts
// src/domains/payments/schemas/installment.ts
export const InstallmentListItemSchema = z.object({
  id: z.string().uuid().max(64),
  tripGroupId: z.string().uuid().max(64),
  tripName: z.string().max(200),
  paymentPlanId: z.string().uuid().max(64),
  position: z.number().int().min(1).max(360),
  dueDate: z.string().max(40),
  amountCents: z.number().int().min(0).max(1_000_000_000),
  effectiveStatus: z.enum(["pending", "paid", "overdue", "cancelled"]),
  currency: z.string().length(3).max(8),
  paidAmountCents: z.number().int().min(0).nullable(),
  paidAt: z.string().nullable(),
});
export type InstallmentListItem = z.infer<typeof InstallmentListItemSchema>;
```

(Adjust enum values to match the actual `submission` status type and `installment` `effective_status` values used in the codebase — read the existing types first.)

**Step 2:** Add `__tests__/submission.test.ts` and `__tests__/installment.test.ts` entries for the new schemas (at minimum: a happy path parse and a max-length rejection). Look at existing schema tests in those `__tests__` folders for the pattern.

**Step 3:** Run `npm run test -- src/domains/leads/schemas src/domains/payments/schemas 2>&1 | tail -10`. Expected: All pass.

**Step 4:** Commit.
```bash
git add src/domains/leads/schemas/submission.ts src/domains/payments/schemas/installment.ts \
        src/domains/leads/schemas/__tests__/submission.test.ts \
        src/domains/payments/schemas/__tests__/installment.test.ts
git commit -m "feat(schemas): add SubmissionListItem and InstallmentListItem schemas"
```

### Task 2.3: Add `selectSubmissionsForTraveler` to `leads/repositories/submissions.ts`

**Files:**
- Modify: `src/domains/leads/repositories/submissions.ts`
- Create: `src/domains/leads/repositories/__tests__/submissions-traveler.test.ts`

**Step 1:** Read the file to find the existing pattern (e.g., `selectSubmissionsByTraveler`). Add a new exported function:

```ts
export async function selectSubmissionsForTraveler(
  agencyId: string,
  travelerId: string,
  options: { limit?: number } = {},
): Promise<SubmissionWithTraveler[]> {
  const supabase = await createClient();
  const limit = options.limit ?? 50;
  const { data, error } = await supabase
    .from("trip_submissions")
    .select(`*, traveler:travelers!inner(*), trip_group:trip_groups!inner(id, name, slug, agency_id)`)
    .eq("traveler_id", travelerId)
    .eq("trip_group.agency_id", agencyId)
    .order("submitted_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []) as unknown as SubmissionWithTraveler[];
}
```

(Adjust the `select` shape and types to match the codebase's `SubmissionWithTraveler`. Read the existing `selectSubmissionsByTraveler` first to keep the shape consistent — the new function returns the full shape with `party_size`, `notes`, `source`, `custom_field_values`.)

**Step 2:** Write tests in `submissions-traveler.test.ts` covering: agency filter applied, traveler filter applied, `order("submitted_at", { ascending: false })`, `limit` defaults to 50, `limit` overridable, empty result on no rows, error propagation.

**Step 3:** Run `npm run test -- src/domains/leads/repositories/__tests__/submissions-traveler.test.ts 2>&1 | tail -10`. Expected: All pass.

**Step 4:** Commit.
```bash
git add src/domains/leads/repositories/submissions.ts src/domains/leads/repositories/__tests__/submissions-traveler.test.ts
git commit -m "feat(leads): add selectSubmissionsForTraveler repository function"
```

### Task 2.4: Add `selectInstallmentsForTraveler` to `payments/repositories/payment-installments.ts`

**Files:**
- Modify: `src/domains/payments/repositories/payment-installments.ts`
- Create: `src/domains/payments/repositories/__tests__/payment-installments-traveler.test.ts`

**Step 1:** Read the file. Add a new exported function mirroring the agency-scoped query, with hard `.limit(50)` default:

```ts
export async function selectInstallmentsForTraveler(
  agencyId: string,
  travelerId: string,
  options: { limit?: number } = {},
): Promise<ReceivableView[]> {
  const supabase = await createClient();
  const limit = options.limit ?? 50;
  const { data, error } = await supabase
    .from("payment_installments_with_status")
    .select(`*, payment_plan:payment_plans!inner(trip_group_id, trip_group:trip_groups!inner(id, name, agency_id))`)
    .eq("traveler_id", travelerId)
    .eq("payment_plan.trip_group.agency_id", agencyId)
    .order("due_date", { ascending: true })
    .limit(limit);
  if (error) throw error;
  return (data ?? []) as ReceivableView[];
}
```

(Adjust the `select` shape and types to match the codebase's `ReceivableView`. Read the existing `selectInstallmentsForAgency` first.)

**Step 2:** Write tests covering: agency filter, traveler filter, `order("due_date", { ascending: true })`, default limit 50, override, empty result, error propagation.

**Step 3:** Run targeted tests. Expected: All pass.

**Step 4:** Commit.
```bash
git add src/domains/payments/repositories/payment-installments.ts src/domains/payments/repositories/__tests__/payment-installments-traveler.test.ts
git commit -m "feat(payments): add selectInstallmentsForTraveler repository function"
```

### Task 2.5: Add `traveler:*` cache tags and `invalidateTravelerAffectedTags` helper

**Files:**
- Modify: `src/domains/_shared/cache-tags.ts`
- Modify or create: `src/domains/_shared/__tests__/cache-tags.test.ts`

**Step 1:** Read `cache-tags.ts` to find the existing `invalidateSubmissionAffectedPaths` and any `cacheTag` constants. Add:

```ts
export const travelerCacheTags = {
  submissions: (travelerId: string) => `traveler:${travelerId}:submissions`,
  installments: (travelerId: string) => `traveler:${travelerId}:installments`,
};

export function invalidateTravelerAffectedTags(travelerId: string): void {
  revalidateTag(travelerCacheTags.submissions(travelerId));
  revalidateTag(travelerCacheTags.installments(travelerId));
}
```

(If `revalidateTag` is from `next/cache`, the import is already present in the file.)

**Step 2:** Add tests in `cache-tags.test.ts` (create the file if absent, mirroring the existing `__tests__/` pattern) covering: the 2 tag functions return the expected strings, `invalidateTravelerAffectedTags` calls `revalidateTag` twice with the right tags.

**Step 3:** Run `npm run test -- src/domains/_shared 2>&1 | tail -10`. Expected: All pass.

**Step 4:** Commit.
```bash
git add src/domains/_shared/cache-tags.ts src/domains/_shared/__tests__/cache-tags.test.ts
git commit -m "feat(_shared): add traveler cache tags and invalidation helper"
```

### Task 2.6: Wire new repo functions to use `unstable_cache` with new tags

**Files:**
- Modify: `src/domains/leads/repositories/submissions.ts` (Task 2.3 function)
- Modify: `src/domains/payments/repositories/payment-installments.ts` (Task 2.4 function)

**Step 1:** Wrap each function body in `unstable_cache` keyed on `[agencyId, travelerId, options.limit ?? 50]` and tagged with `travelerCacheTags.submissions(travelerId)` and `travelerCacheTags.installments(travelerId)` respectively. Look at the existing `unstable_cache` usage elsewhere in the codebase (likely in `leads/services/dashboard.ts` or similar) for the canonical pattern.

**Step 2:** Run `npm run test -- src/domains/leads/repositories/__tests__/submissions-traveler.test.ts src/domains/payments/repositories/__tests__/payment-installments-traveler.test.ts 2>&1 | tail -10`. Expected: All pass (the cache wraps the existing mock; if tests break, ensure `vi.mock("next/cache", ...)` is in place in the test files).

**Step 3:** Commit.
```bash
git add src/domains/leads/repositories/submissions.ts src/domains/payments/repositories/payment-installments.ts
git commit -m "perf(repos): wrap traveler-scoped queries in unstable_cache"
```

### Task 2.7: Create `loadCustomerFullDetail` pure service

**Files:**
- Create: `src/domains/travelers/services/customer-detail.ts`
- Create: `src/domains/travelers/services/__tests__/customer-detail.test.ts`

**Step 1:** Read `src/domains/travelers/server.ts` and `src/domains/travelers/services/customers.ts` to find the existing pattern. The new service composes 3 queries (the existing traveler detail + the 2 new repo functions) and returns a typed `CustomerDetail360` object or `null` for cross-agency.

```ts
// src/domains/travelers/services/customer-detail.ts
import "server-only";
import { loadCustomerDetail } from "./customers";
import { selectSubmissionsForTraveler } from "@/domains/leads/repositories/submissions";
import { selectInstallmentsForTraveler } from "@/domains/payments/repositories/payment-installments";
import type { SubmissionListItem, InstallmentListItem } from "@/domains/_shared/types";

export interface CustomerDetail360 {
  customer: CustomerDetailView["customer"]; // narrow shape
  submissions: SubmissionWithTraveler[];
  installments: ReceivableView[];
  stats: {
    submissionsCount: number;
    wonCount: number;
    lifetimeRevenueCents: number;
    pendingInstallmentsCount: number;
    overdueInstallmentsCount: number;
    lastActivityAt: string | null;
  };
}

export async function loadCustomerFullDetail(
  agencyId: string,
  travelerId: string,
  today: Date = new Date(),
): Promise<CustomerDetail360 | null> {
  const detail = await loadCustomerDetail(travelerId, agencyId);
  if (!detail) return null;
  const [submissions, installments] = await Promise.all([
    selectSubmissionsForTraveler(agencyId, travelerId, { limit: 50 }),
    selectInstallmentsForTraveler(agencyId, travelerId, { limit: 50 }),
  ]);
  // compute stats
  return { customer: detail.customer, submissions, installments, stats };
}
```

(Adjust types and the `loadCustomerDetail` signature based on the actual codebase. The point: compose, compute stats, return `null` on cross-agency.)

**Step 2:** Add `loadCustomerFullDetail` to the `travelers/server.ts` surface (re-export). Confirm `travelers/index.ts` stays lean (do not re-export from there).

**Step 3:** Write tests in `customer-detail.test.ts` covering: returns `null` when `loadCustomerDetail` returns null (cross-agency), returns null when no submissions AND no installments (still happy), sorts submissions by `submitted_at` desc, sorts installments by `due_date` asc, computes stats correctly (count, won, overdue threshold = `due_date < today` AND `effectiveStatus === 'pending'`).

**Step 4:** Run `npm run test -- src/domains/travelers/services/__tests__/customer-detail.test.ts 2>&1 | tail -10`. Expected: All pass. Run coverage: `npm run test:coverage -- src/domains/travelers/services/customer-detail.ts 2>&1 | tail -20`. Expected: lines ≥ 75%.

**Step 5:** Commit.
```bash
git add src/domains/travelers/services/customer-detail.ts \
        src/domains/travelers/services/__tests__/customer-detail.test.ts \
        src/domains/travelers/server.ts
git commit -m "feat(travelers): add loadCustomerFullDetail service"
```

### Task 2.8: Invalidate traveler tags on writes

**Files:**
- Modify: `src/domains/payments/actions.ts` (in `payInstallment`)
- Modify: `src/domains/leads/actions.ts` (in `updateSubmissionStatusAction`, `bulkUpdateSubmissionStatusAction`, `submitPublicInterestAction`, `createManualLeadAction`)

**Step 1:** In each write, look up the traveler id (already available in scope or via the submission's `traveler_id`), then call `invalidateTravelerAffectedTags(travelerId)`. Confirm tests still pass.

**Step 2:** Run `npm run test -- src/domains/leads src/domains/payments 2>&1 | tail -10`. Expected: All pass.

**Step 3:** Commit.
```bash
git add src/domains/payments/actions.ts src/domains/leads/actions.ts
git commit -m "perf: invalidate traveler cache tags on submission + payment writes"
```

### Task 2.9: Add `toCustomerDetailViewModel` adapter + type

**Files:**
- Create: `src/components/customers/customer-detail-adapters.ts`
- Create: `src/components/customers/customer-detail-adapters.test.ts`

**Step 1:** Read `src/components/trips/trip-summary-adapters.ts` and `src/components/customers/customer-summary-adapters.ts` for the canonical pattern. Define the type and the pure function:

```ts
import { SubmissionListItemSchema, type SubmissionListItem } from "@/domains/leads/schemas/submission";
import { InstallmentListItemSchema, type InstallmentListItem } from "@/domains/payments/schemas/installment";

export interface CustomerDetail360ViewModel {
  customer: CustomerView;
  stats: { /* see spec §4.4 */ };
  recentSubmissions: SubmissionListItem[];   // top 5 by submitted_at DESC
  upcomingInstallments: InstallmentListItem[]; // unpaid, top 5 by due_date ASC
}

export function toCustomerDetailViewModel(args: {
  customer: CustomerView;
  submissions: SubmissionWithTraveler[];
  installments: ReceivableView[];
  today: Date;
}): CustomerDetail360ViewModel { /* ... */ }
```

The function: parses each submission and installment through its Zod schema (so the adapter is the schema boundary), trims to top 5 each, computes stats (or reuses the precomputed stats from the service). Re-export nothing from a domain barrel.

**Step 2:** Write tests in `customer-detail-adapters.test.ts` mirroring `trip-summary-adapters.test.ts`: happy path, top-5 trim with stable order, schema parse failure surfaces as `null` for that item (don't crash), date formatting for display.

**Step 3:** Run targeted tests. Expected: All pass.

**Step 4:** Commit.
```bash
git add src/components/customers/customer-detail-adapters.ts src/components/customers/customer-detail-adapters.test.ts
git commit -m "feat(customers): add toCustomerDetailViewModel adapter"
```

### Task 2.10: Refactor `CustomerIdentity` to use `Button`

**Files:**
- Modify: `src/components/customers/customer-identity.tsx`
- Modify or create: `src/components/customers/__tests__/customer-identity.test.tsx` (or `.a11y.test.tsx`)

**Step 1:** Read the current file (lines 1-72). Replace the hand-rolled `<Link>` with `inline-flex min-h-11 ... rounded-md border ...` classes with `<Button asChild variant="outline">` for Email + Call, and `<Button asChild variant="default">` for WhatsApp. Read `src/components/ui/button.tsx` to confirm the `asChild` pattern. Strip non-digits from `customer.phone` before composing the `wa.me` URL.

**Step 2:** Add or extend a test asserting: the rendered output uses the `Button` focus ring classes; the WhatsApp href strips non-digits; the phone button is hidden when `customer.phone` is null.

**Step 3:** Run targeted tests. Expected: All pass.

**Step 4:** Commit.
```bash
git add src/components/customers/customer-identity.tsx src/components/customers/__tests__/customer-identity.test.tsx
git commit -m "refactor(customers): migrate CustomerIdentity to Button + sanitize phone"
```

### Task 2.11: Add `SubmissionStatusBadge` component (or reuse existing)

**Files:**
- Create: `src/components/leads/submission-status-badge.tsx` (if not exists)
- Create: `src/components/leads/__tests__/submission-status-badge.test.tsx`

**Step 1:** Read `src/domains/leads/lead-pipeline.ts` for `LEAD_STAGES` and `statusLabel`. Read `src/components/customers/customer-status-badge.tsx` for the badge visual pattern. Build a `SubmissionStatusBadge` that maps the 5 statuses (Novo, Contactado, Em negociação, Fechado, Perdido) to the locked Badge primitive (look at `src/components/ui/badge.tsx` for variants).

**Step 2:** Write a render test for each of the 5 statuses.

**Step 3:** Commit.
```bash
git add src/components/leads/submission-status-badge.tsx src/components/leads/__tests__/submission-status-badge.test.tsx
git commit -m "feat(leads): add SubmissionStatusBadge component"
```

### Task 2.12: Add `CustomerTripsPanel`, `CustomerSubmissionsPanel`, `CustomerPaymentsPanel`

**Files:**
- Create: `src/components/customers/customer-trips-panel.tsx`
- Create: `src/components/customers/customer-submissions-panel.tsx`
- Create: `src/components/customers/customer-payments-panel.tsx`
- Create: `src/components/customers/__tests__/customer-trips-panel.test.tsx`
- Create: `src/components/customers/__tests__/customer-submissions-panel.test.tsx`
- Create: `src/components/customers/__tests__/customer-payments-panel.test.tsx`
- Create: `src/components/customers/__tests__/customer-trips-panel.a11y.test.tsx`
- Create: `src/components/customers/__tests__/customer-submissions-panel.a11y.test.tsx`
- Create: `src/components/customers/__tests__/customer-payments-panel.a11y.test.tsx`

**Step 1:** Read `src/components/ui/panel.tsx` and `src/components/ui/empty-state.tsx` for the Panel + EmptyState primitives. Read `src/components/trips/trip-summary.tsx` for the `TripSummary` component and `src/components/trips/trip-summary-adapters.ts` for the adapter pattern.

**Step 2:** For each panel, build a server-compatible component that:
- Renders `<Panel>` with `counter` (PT-BR singular/plural, `text-xs tabular-nums`).
- Renders the rows using the locked primitives (TripSummary with adapter, SubmissionStatusBadge, etc.).
- Renders `<EmptyState>` with the locked icon + microcopy (Plane / Send / Wallet) when the data array is empty.
- Renders a `<PanelActionLink>` to the relevant sub-screen (e.g., `/receivables?traveler=<id>` for the payments panel).

**Step 3:** For the payments panel, lead with the "Próxima parcela" card and render a destructive chip when `overdueCount > 0`. Use the locked Badge variant for the chip.

**Step 4:** Write render + a11y tests for each panel. A11y tests must assert: panel has a heading, deep links have accessible names, empty state icons have `aria-hidden="true"`, counter has `tabular-nums`.

**Step 5:** Run targeted tests. Expected: All pass.

**Step 6:** Commit.
```bash
git add src/components/customers/customer-trips-panel.tsx \
        src/components/customers/customer-submissions-panel.tsx \
        src/components/customers/customer-payments-panel.tsx \
        src/components/customers/__tests__/customer-trips-panel* \
        src/components/customers/__tests__/customer-submissions-panel* \
        src/components/customers/__tests__/customer-payments-panel*
git commit -m "feat(customers): add trips/submissions/payments panels for Customer 360"
```

### Task 2.13: Add `CustomerDetailView` visual component

**Files:**
- Create: `src/components/customers/customer-detail-view.tsx`
- Create: `src/components/customers/__tests__/customer-detail-view.test.tsx`
- Create: `src/components/customers/__tests__/customer-detail-view.a11y.test.tsx`

**Step 1:** Read `src/components/layouts/page-header.tsx` (post-widening from Task 2.1). Read `src/components/customers/customer-identity.tsx` (post-refactor from Task 2.10). Build a server-compatible component:

```tsx
export function CustomerDetailView({ model }: { model: CustomerDetail360ViewModel }) {
  const firstName = model.customer.fullName.split(" ")[0] ?? model.customer.fullName;
  const waText = encodeURIComponent(`Olá ${firstName}, aqui é da agência.`);
  const waHref = model.customer.phone
    ? `https://wa.me/${model.customer.phone.replace(/\D/g, "")}?text=${waText}`
    : null;

  return (
    <div className="space-y-6 pb-24 md:pb-0">
      <PageHeader
        title={
          <span className="flex items-baseline gap-2">
            <span>{model.customer.fullName}</span>
            <CustomerStatusBadge status={model.customer.status} />
          </span>
        }
        description="Histórico completo de viagens, contatos e pagamentos em um só lugar."
        primaryAction={
          waHref ? (
            <Button asChild variant="default">
              <a href={waHref} target="_blank" rel="noopener noreferrer">
                <MessageCircle /> WhatsApp
              </a>
            </Button>
          ) : undefined
        }
        secondaryAction={
          <>
            <Button asChild variant="outline">
              <a href={`mailto:${model.customer.email}`}>
                <Mail /> E-mail
              </a>
            </Button>
            {model.customer.phone && (
              <Button asChild variant="outline">
                <a href={`tel:${model.customer.phone.replace(/\s/g, "")}`}>
                  <Phone /> Ligar
                </a>
              </Button>
            )}
          </>
        }
      />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <CustomerIdentity customer={model.customer} />
        </div>
        <div className="space-y-6 lg:col-span-3">
          <CustomerTripsPanel model={model} />
          <CustomerSubmissionsPanel model={model} />
          <CustomerPaymentsPanel model={model} />
        </div>
      </div>
      {waHref && (
        <div className="fixed inset-x-0 bottom-16 z-30 border-t bg-background/95 p-3 backdrop-blur md:hidden">
          <Button asChild variant="default" className="w-full min-h-11">
            <a href={waHref} target="_blank" rel="noopener noreferrer">
              <MessageCircle /> WhatsApp
            </a>
          </Button>
        </div>
      )}
    </div>
  );
}
```

(Adjust to match the actual `Button` props and `PageHeader` props. Confirm the `z-30` for sticky CTA is below the `z-40` bottom nav per AGENTS.md's z-index scale.)

**Step 2:** Write render + a11y tests. Render: asserts the panels render in order, the mobile sticky CTA is in the DOM with `md:hidden` + a sticky class. A11y: page has one `<h1>`, links have `aria-label`s, sticky CTA is keyboard-reachable.

**Step 3:** Run targeted tests. Expected: All pass.

**Step 4:** Commit.
```bash
git add src/components/customers/customer-detail-view.tsx \
        src/components/customers/__tests__/customer-detail-view*
git commit -m "feat(customers): add CustomerDetailView composing panels + sticky CTA"
```

### Task 2.14: Add `loading.tsx` + `error.tsx` + `not-found.tsx` for the route

**Files:**
- Create: `src/components/customers/customer-detail-skeleton.tsx`
- Create: `src/components/customers/__tests__/customer-detail-skeleton.test.tsx`
- Create: `src/app/(app)/clientes/[id]/loading.tsx`
- Create: `src/app/(app)/clientes/[id]/error.tsx`
- Create: `src/app/(app)/clientes/[id]/not-found.tsx`

**Step 1:** Read `src/components/customers/customer-list-skeleton.tsx` and `src/app/(app)/trips/[tripId]/loading.tsx` for the canonical pattern. Build `CustomerDetailSkeleton` mirroring the real `CustomerDetailView` layout: PageHeader skeleton (`Skeleton h-7 w-48` + `Skeleton h-4 w-72`) → `lg:grid-cols-5` shell → identity card skeleton (avatar + 2 lines + 3 button-shaped blocks) → 3 stacked panel skeletons (header + 3 row bars) → mobile-only sticky CTA bar skeleton. Use the `Skeleton` primitive in `src/components/ui/`.

**Step 2:** Write a render test asserting the skeleton mirrors the real layout (page header skeleton + identity card skeleton + 3 panel skeletons + mobile sticky CTA skeleton). Per AGENTS.md, this test must verify shape parity.

**Step 3:** Build `loading.tsx` rendering `<CustomerDetailSkeleton />`.

**Step 4:** Build `error.tsx` (per-segment boundary — read `src/app/(app)/error.tsx` for the pattern; in production, only `error.digest` is logged).

**Step 5:** Build `not-found.tsx` rendering `<EmptyState>` (icon `UserX`, microcopy "Cliente não encontrado", back link via `Link` to `/clientes`).

**Step 6:** Run `npm run test -- src/components/customers/__tests__/customer-detail-skeleton.test.tsx 2>&1 | tail -10`. Expected: All pass.

**Step 7:** Commit.
```bash
git add src/components/customers/customer-detail-skeleton.tsx \
        src/components/customers/__tests__/customer-detail-skeleton.test.tsx \
        src/app/'(app)'/clientes/'[id]'/loading.tsx \
        src/app/'(app)'/clientes/'[id]'/error.tsx \
        src/app/'(app)'/clientes/'[id]'/not-found.tsx
git commit -m "feat(clientes): add loading/error/not-found boundaries for Customer 360"
```

### Task 2.15: Wire `page.tsx` to `loadCustomerFullDetail` + `CustomerDetailView`

**Files:**
- Modify: `src/app/(app)/clientes/[id]/page.tsx`

**Step 1:** Replace the `loadCustomerDetail` call with `loadCustomerFullDetail` (imported from `@/domains/travelers/server`). Update the rendered component to `<CustomerDetailView model={adapter(model)} />` where `adapter = (m) => m` for now (or call `toCustomerDetailViewModel` if you do the conversion at the route layer — match the existing adapter convention; the adapter function is the right place per the spec).

**Step 2:** Update `src/app/(app)/clientes/__tests__/page.test.tsx` to assert the new shape (or add a new test file if the existing one is for the old `loadCustomerDetail` call).

**Step 3:** Run `npm run test -- src/app/'(app)'/clientes/__tests__/ 2>&1 | tail -10`. Expected: All pass.

**Step 4:** Commit.
```bash
git add src/app/'(app)'/clientes/'[id]'/page.tsx \
        src/app/'(app)'/clientes/__tests__/page.test.tsx
git commit -m "feat(clientes): wire /clientes/[id] to loadCustomerFullDetail and CustomerDetailView"
```

### Task 2.16: Verify commit 2 is green

**Step 1:** Run `npm run lint 2>&1 | tail -5`. Expected: 0 errors.

**Step 2:** Run `npm run test:coverage 2>&1 | tail -25`. Expected: All thresholds pass (lines/statements/functions ≥ 75%, branches ≥ 70%). If not, identify the remaining cliff and add targeted tests.

**Step 3:** Run `npm run build 2>&1 | tail -20`. Expected: Build succeeds.

**Step 4:** Report `Commit 2 ready — coverage green, lint green, build green`.

### Task 2.17: Update CHANGELOG / spec if needed

**Step 1:** No new schema, no new env var, no new design token. Nothing to add to `docs/superpowers/specs/` (the design spec is already committed at `docs/superpowers/specs/2026-06-25-cycle-4-customer-360-design.md`).

**Step 2:** Final inspection: `git status`, `git log --oneline -5`, `git diff --stat origin/main..HEAD`. Confirm the PR shape matches the spec.

---

## Pre-PR checklist (before opening the PR)

1. `git fetch origin main && git rebase origin/main` (rebase on the latest main).
2. `npm run lint && npm run test:coverage && npm run build` — all green.
3. `git push -u origin feat/customer-360`.
4. `gh pr create --base main --head feat/customer-360 --title "feat(clientes): customer 360 detail view + coverage hardening" --body "<use the spec as the body, link to docs/superpowers/specs/2026-06-25-cycle-4-customer-360-design.md, list test steps, attach screenshots of the new view on mobile + desktop>"`.
