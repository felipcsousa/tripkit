# Receivables high-impact gaps — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make `/receivables` an operational collection desk: honest overdue/received KPIs, collection queue vs paid chip, empty that never hides won-without-plan work, correct panel query, and safe mark-as-paid with list refresh.

**Architecture:** Page loads three installment slices in parallel (global overdue, pending due this month, paid with `paid_at` this month) plus L1 won-without-plan. KPIs aggregate those slices; default list is collection only. Composition follows E1. Pay update is gated on DB `status = pending`; client calls `router.refresh()` after success.

**Tech Stack:** Next.js App Router RSC, Supabase/PostgREST, Vitest, existing payments domain.

**Spec:** `docs/superpowers/specs/2026-07-10-receivables-high-impact-gaps-design.md`  
**TZ:** `APP_TIME_ZONE` / `formatLocalDate` (`America/Sao_Paulo`)

---

## File map

| File | Responsibility |
| --- | --- |
| `src/domains/payments/repositories/payment-installments.ts` | Collection + paid-this-month loaders; pay update with status guard |
| `src/domains/payments/repositories/payment-plans.ts` | L1 won-without-plan (filter active plans, then limit) |
| `src/domains/payments/services/payments.ts` | Keep/adjust `computeKpis` for multi-slice input (union works if slices are correct) |
| `src/domains/payments/errors.ts` + `actions.ts` | Optional conflict error → static pay message |
| `src/app/(app)/receivables/page.tsx` | Parallel load, E1 composition, pass props |
| `src/app/(app)/receivables/_components/receivables-list.tsx` | A1-cobrança chips/datasets |
| `src/app/(app)/receivables/_components/receivables-toolbar.tsx` | Label **A cobrar**; counts |
| `src/app/(app)/receivables/_components/receivables-empty.tsx` | `no-work` / list-empty kinds if needed |
| `src/app/(app)/receivables/_components/mark-as-paid-trigger.tsx` | `router.refresh()` on success |
| Tests colocated with each unit | TDD per task |

**Out of scope in this plan:** period selector, partial pay, accent search, UI polish already uncommitted from prior session (dialog/links/copy) unless a task touches the same file — commit those separately or leave for a chore commit before Task 1.

---

### Task 1: E1 composition — panel survives empty collection

**Files:**
- Modify: `src/app/(app)/receivables/page.tsx`
- Modify: `src/app/(app)/receivables/_components/receivables-empty.tsx`
- Create: `src/app/(app)/receivables/__tests__/page-composition.test.tsx` (or thin pure helper + test if page is hard to unit-test)

Prefer extracting a pure presentational decision helper so RSC page stays thin:

- Create: `src/app/(app)/receivables/_components/receivables-page-body.tsx` (client or server component that only receives props)
- Or pure: `src/app/(app)/receivables/_components/receivables-work-state.ts`

**Recommended pure helper:**

```ts
// receivables-work-state.ts
export type ReceivablesWorkState =
  | { kind: "no-work" }
  | { kind: "panel-only" }
  | { kind: "list"; showPanel: boolean }

export function resolveReceivablesWorkState(input: {
  collectionCount: number
  paidThisMonthCount: number
  pendingWonCount: number
}): ReceivablesWorkState {
  const hasCollection = input.collectionCount > 0
  const hasPanel = input.pendingWonCount > 0
  const hasPaid = input.paidThisMonthCount > 0
  if (!hasCollection && !hasPanel && !hasPaid) return { kind: "no-work" }
  if (!hasCollection && hasPanel) return { kind: "panel-only" }
  return { kind: "list", showPanel: hasPanel }
}
```

- [ ] **Step 1: Write failing tests for `resolveReceivablesWorkState`**

Create `src/app/(app)/receivables/_components/__tests__/receivables-work-state.test.ts`:

```ts
// @vitest-environment node
import { describe, it, expect } from "vitest"
import { resolveReceivablesWorkState } from "../receivables-work-state"

describe("resolveReceivablesWorkState", () => {
  it("no-work when empty collection, no panel, no paid", () => {
    expect(
      resolveReceivablesWorkState({
        collectionCount: 0,
        paidThisMonthCount: 0,
        pendingWonCount: 0,
      }),
    ).toEqual({ kind: "no-work" })
  })

  it("panel-only when won-without-plan and no collection", () => {
    expect(
      resolveReceivablesWorkState({
        collectionCount: 0,
        paidThisMonthCount: 0,
        pendingWonCount: 2,
      }),
    ).toEqual({ kind: "panel-only" })
  })

  it("list with panel when collection and leads exist", () => {
    expect(
      resolveReceivablesWorkState({
        collectionCount: 3,
        paidThisMonthCount: 0,
        pendingWonCount: 1,
      }),
    ).toEqual({ kind: "list", showPanel: true })
  })

  it("list without panel when only collection", () => {
    expect(
      resolveReceivablesWorkState({
        collectionCount: 1,
        paidThisMonthCount: 5,
        pendingWonCount: 0,
      }),
    ).toEqual({ kind: "list", showPanel: false })
  })
})
```

- [ ] **Step 2: Run tests — expect FAIL**

```bash
npm run test -- src/app/\(app\)/receivables/_components/__tests__/receivables-work-state.test.ts
```

Expected: cannot find module / FAIL

- [ ] **Step 3: Implement helper + empty copy**

Implement `receivables-work-state.ts` as above.

Extend `ReceivablesEmpty`:

```ts
type ReceivablesEmptyKind = "no-data" | "no-results" | "no-work" | "queue-empty-with-panel"

// no-work:
//   title: "Nada a cobrar no momento."
//   description: "Quando houver parcelas em aberto ou clientes sem plano, eles aparecem aqui."
// queue-empty-with-panel:
//   title: "Nenhuma parcela a cobrar agora."
//   description: "Há clientes confirmados sem cronograma — use Criar plano no alerta acima."
```

- [ ] **Step 4: Wire page composition (temporary data shape OK)**

Until Task 3, page may still load month-only installments. **Minimum for Task 1:** stop swallowing panel:

```tsx
// After hero:
const collection = receivables // temporary: treat month load as collection
const state = resolveReceivablesWorkState({
  collectionCount: collection.length,
  paidThisMonthCount: 0, // Task 3 fills this
  pendingWonCount: pendingWonLeads.length,
})

{state.kind === "no-work" && <ReceivablesEmpty kind="no-work" />}
{state.kind === "panel-only" && (
  <>
    <WonWithoutPlanPanel pendingLeads={pendingWonLeads} />
    <ReceivablesEmpty kind="queue-empty-with-panel" />
  </>
)}
{state.kind === "list" && (
  <ReceivablesList
    receivables={collection}
    pendingWonLeads={state.showPanel ? pendingWonLeads : []}
  />
)}
```

Note: `WonWithoutPlanPanel` is client; either import it in page (client boundary via list) or mount panel inside a small server-friendly wrapper. Prefer **always** passing `pendingWonLeads` into a body component that renders panel + list.

Refactor option: `ReceivablesList` always receives `pendingWonLeads` and page never early-returns empty without panel — list renders panel first, then empty queue UI.

**Simpler wiring (prefer):** change only `page.tsx` branch:

```tsx
{receivables.length === 0 && pendingWonLeads.length === 0 ? (
  <ReceivablesEmpty kind="no-work" />
) : receivables.length === 0 ? (
  <>
    {/* Panel lives in list today — extract panel above list */}
    <ReceivablesList receivables={[]} pendingWonLeads={pendingWonLeads} />
  </>
) : (
  <ReceivablesList receivables={receivables} pendingWonLeads={pendingWonLeads} />
)}
```

And change `ReceivablesList` early return:

```tsx
// REMOVE: if (receivables.length === 0) return null
// Always render panel + toolbar; empty queue message when filtered/collection empty
```

- [ ] **Step 5: Adjust list to allow empty receivables array**

In `receivables-list.tsx`:

- Delete `if (receivables.length === 0) return null`
- When `receivables.length === 0` and `pendingWonLeads.length > 0`, still show panel; skip toolbar or show disabled chips with zeros; show queue-empty copy (reuse dashed empty or `ReceivablesEmpty kind="queue-empty-with-panel"`)

- [ ] **Step 6: Run tests**

```bash
npm run test -- src/app/\(app\)/receivables/_components/__tests__/
```

Expected: PASS (update list tests if they assumed null mount)

- [ ] **Step 7: Commit**

```bash
git add src/app/\(app\)/receivables/
git commit -m "fix(receivables): show won-without-plan panel when collection is empty"
```

---

### Task 2: L1 won-without-plan query (anti-join then limit)

**Files:**
- Modify: `src/domains/payments/repositories/payment-plans.ts` (`selectWonSubmissionsWithoutActivePlan`)
- Modify: `src/domains/payments/repositories/__tests__/payment-plans.test.ts`

**Algorithm:**

1. Load active plan `submission_id`s for agency (`archived_at IS NULL`) — unbounded or high cap OK (ids only).
2. Query won submissions for agency ordered by `submitted_at` desc:
   - If active set non-empty: `.not("id", "in", `(${ids joined})`)` (PostgREST filter)
   - Else: no id filter
3. `.limit(limit)` **after** the exclusion filter.

Update file comment: remove “cap first then subtract.”

- [ ] **Step 1: Write failing test — older unplanned survives**

Add to `payment-plans.test.ts` (extend mock chain with `not` if missing):

```ts
it("L1: excludes active plans before limit so older unplanned won still appear", async () => {
  // Arrange: active plans for sub-new-1..sub-new-50; unplanned sub-old
  // Mock: submissions query must receive .not('id','in',...) OR equivalent
  // and return [sub-old] when filter applied
  // Assert result includes sub-old
})
```

Also assert call order intent:

```ts
it("applies limit after excluding active plan submission ids", async () => {
  // When active ids = ['a','b'], submissions chain records not/in filter
  // and limit(50)
})
```

Extend `createRecorder` to support:

```ts
chain.not = (col: string, op: string, val: unknown) => {
  calls.push({ method: "not", col, val: { op, val } })
  return chain
}
```

- [ ] **Step 2: Run test — FAIL** (current impl limits before filter)

```bash
npm run test -- src/domains/payments/repositories/__tests__/payment-plans.test.ts
```

- [ ] **Step 3: Implement L1**

```ts
export async function selectWonSubmissionsWithoutActivePlan(
  agencyId: string,
  options?: { limit?: number }
): Promise<WonSubmissionWithoutPlan[]> {
  const limit = options?.limit ?? 50
  const supabase = await createClient()

  const plansResp = await supabase
    .from("payment_plans")
    .select("submission_id")
    .eq("agency_id", agencyId)
    .is("archived_at", null)
  if (plansResp.error) throw plansResp.error

  const activeIds = ((plansResp.data as ActivePlanRow[] | null) ?? []).map(
    (p) => p.submission_id,
  )

  let submissionsQuery = supabase
    .from("trip_submissions")
    .select(
      "id, trip_group_id, traveler_id, status, submitted_at, travelers(id, full_name), trip_groups!inner(name)",
    )
    .eq("status", "won")
    .eq("trip_groups.agency_id", agencyId)
    .order("submitted_at", { ascending: false })

  if (activeIds.length > 0) {
    // PostgREST: not (id in (...))
    submissionsQuery = submissionsQuery.not(
      "id",
      "in",
      `(${activeIds.join(",")})`,
    )
  }

  const submissionsResp = await submissionsQuery.limit(limit)
  if (submissionsResp.error) throw submissionsResp.error

  // same unwrap map as today...
  return rawRows
}
```

**Note:** If `activeIds` is extremely large, URL length can break; document as known limit; YAGNI RPC unless dogfood hits it.

- [ ] **Step 4: Run tests — PASS**

```bash
npm run test -- src/domains/payments/repositories/__tests__/payment-plans.test.ts
```

- [ ] **Step 5: Commit**

```bash
git add src/domains/payments/repositories/payment-plans.ts src/domains/payments/repositories/__tests__/payment-plans.test.ts
git commit -m "fix(payments): exclude active plans before limiting won-without-plan"
```

---

### Task 3: Collection + paid-this-month loaders and page KPIs (A1-cobrança data)

**Files:**
- Modify: `src/domains/payments/repositories/payment-installments.ts`
- Modify: `src/domains/payments/repositories/__tests__/payment-installments.test.ts`
- Modify: `src/domains/payments/services/payments.ts` (only if needed)
- Modify: `src/domains/payments/services/__tests__/payments.test.ts`
- Modify: `src/app/(app)/receivables/page.tsx`

**Load contract:**

```ts
// monthStart, monthEnd as existing page helpers (YYYY-MM-DD, SP)

// Parallel:
const [overdue, pendingMonth, paidMonth, pendingWonLeads] = await Promise.all([
  selectInstallmentsForAgency(agencyId, { status: "overdue" }),
  selectInstallmentsForAgency(agencyId, {
    status: "pending",
    dateFrom: monthStart,
    dateTo: monthEnd,
  }),
  selectPaidInstallmentsForAgencyInMonth(agencyId, { monthStart, monthEnd }),
  selectWonSubmissionsWithoutActivePlan(agencyId),
])
```

`selectPaidInstallmentsForAgencyInMonth` — new function (PostgREST cannot easily filter `paid_at` by local month without range):

```ts
export async function selectPaidInstallmentsForAgencyInMonth(
  agencyId: string,
  range: { monthStart: string; monthEnd: string },
): Promise<ReceivableView[]> {
  // paid_at is timestamptz. Use inclusive UTC bounds for SP month:
  // monthStart 00:00:00 America/Sao_Paulo → ISO
  // monthEnd 23:59:59.999 America/Sao_Paulo → ISO
  // Practical MVP: 
  //   .eq("effective_status", "paid")
  //   .gte("paid_at", `${monthStart}T00:00:00-03:00`)
  //   .lte("paid_at", `${monthEnd}T23:59:59.999-03:00`)
  // Document TZ offset; prefer helper if one exists in format.ts
}
```

If offset helper is messy, filter in JS after fetching paid with `paid_at` gte monthStart and lte day after monthEnd UTC — still OK if volume small. Prefer DB filter with explicit `-03:00` for Brazil year-round (no DST since 2019).

Merge collection:

```ts
function mergeById(rows: ReceivableView[]): ReceivableView[] {
  const map = new Map<string, ReceivableView>()
  for (const r of rows) map.set(r.id, r)
  return [...map.values()]
}

const collection = mergeById([...overdue, ...pendingMonth]).sort((a, b) => {
  // overdue first, then due_date ASC
  const rank = (s: string) => (s === "overdue" ? 0 : 1)
  const d = rank(a.effective_status) - rank(b.effective_status)
  if (d !== 0) return d
  return a.due_date.localeCompare(b.due_date)
})
```

KPIs:

```ts
const kpis = computeKpis(
  mergeById([...collection, ...paidMonth]),
  today,
)
// Existing computeKpis already:
// - pending only if due_date month matches
// - all overdue in array
// - paid if paid_at local month matches
```

Add unit test in `payments.test.ts`:

```ts
it("counts May overdue when July pending also present", () => {
  const kpis = computeKpis([
    mk({ effective_status: "overdue", due_date: "2026-05-02", amount_cents: 100 }),
    mk({ effective_status: "pending", due_date: "2026-07-15", amount_cents: 50 }),
  ], new Date("2026-07-09T15:00:00-03:00"))
  expect(kpis.overdueCents).toBe(100)
  expect(kpis.toReceiveThisMonthCents).toBe(50)
})

it("counts paid_at in month even when due_date is prior month", () => {
  const kpis = computeKpis([
    mk({
      effective_status: "paid",
      due_date: "2026-05-10",
      paid_at: "2026-07-03T18:00:00.000Z",
      paid_amount_cents: 200,
      amount_cents: 200,
    }),
  ], new Date("2026-07-09T15:00:00-03:00"))
  expect(kpis.receivedThisMonthCents).toBe(200)
})
```

- [ ] **Step 1: Failing KPI tests (above)**

- [ ] **Step 2: Run — may already PASS for computeKpis pure logic; if so, keep as regression and move to repo tests**

- [ ] **Step 3: Repo tests for paid-this-month filter + overdue without dateFrom**

- [ ] **Step 4: Implement `selectPaidInstallmentsForAgencyInMonth` + page parallel load**

- [ ] **Step 5: Page passes `collection` and `paidThisMonth` into list**

```tsx
<ReceivablesList
  collection={collection}
  paidThisMonth={paidMonth}
  pendingWonLeads={pendingWonLeads}
/>
```

- [ ] **Step 6: Commit**

```bash
git commit -m "feat(receivables): load global overdue, month pending, and paid-this-month slices"
```

---

### Task 4: List A1-cobrança UX (chips + datasets)

**Files:**
- Modify: `src/app/(app)/receivables/_components/receivables-list.tsx`
- Modify: `src/app/(app)/receivables/_components/receivables-toolbar.tsx`
- Modify: `src/app/(app)/receivables/_components/__tests__/receivables-list.test.tsx`

**Props:**

```ts
interface ReceivablesListProps {
  collection: ReceivableView[]      // overdue ∪ pending month
  paidThisMonth: ReceivableView[]
  pendingWonLeads: WonWithoutPlanLead[]
}
```

**Filter type:**

```ts
export type ReceivableStatusFilter = "collection" | "pending" | "overdue" | "paid"
// labels:
// collection: "A cobrar"
// pending: "Pendentes"
// overdue: "Vencidos"
// paid: "Pagos"
```

Default state: `"collection"`.

**Counts:**

```ts
{
  collection: collection.length,
  pending: collection.filter(r => r.effective_status === "pending").length,
  overdue: collection.filter(r => r.effective_status === "overdue").length,
  paid: paidThisMonth.length,
}
```

**Rows to show:**

```ts
const base =
  statusFilter === "paid"
    ? paidThisMonth
    : statusFilter === "collection"
      ? collection
      : collection.filter((r) => r.effective_status === statusFilter)
// then apply search on base
```

- [ ] **Step 1: Failing tests**

```ts
it("default A cobrar excludes paid-this-month rows", () => {
  render(
    <ReceivablesList
      collection={[mkPending()]}
      paidThisMonth={[mkPaid({ travelers: { full_name: "Pago Silva" } })]}
      pendingWonLeads={[]}
    />,
  )
  expect(screen.queryByText("Pago Silva")).not.toBeInTheDocument()
})

it("chip Pagos shows only paid-this-month", () => {
  // click Pagos
  // expect Pago Silva, not pending name
})
```

Update existing tests: prop rename `receivables` → `collection` + `paidThisMonth: []`.

- [ ] **Step 2: Implement toolbar labels + list logic**

- [ ] **Step 3: Run list tests — PASS**

- [ ] **Step 4: Commit**

```bash
git commit -m "feat(receivables): A1-cobrança chips — A cobrar default, Pagos separate"
```

---

### Task 5: Pay guard (status = pending) + action error

**Files:**
- Modify: `src/domains/payments/repositories/payment-installments.ts` (`updateInstallmentAsPaid`)
- Modify: `src/domains/payments/repositories/__tests__/payment-installments.test.ts`
- Modify: `src/domains/payments/errors.ts` (add `PaymentConflictError` optional)
- Modify: `src/domains/payments/actions.ts` (`toActionError` + static string)
- Modify: `src/domains/payments/__tests__/actions.test.ts`

**Repo change after agency read succeeds:**

```ts
const { data: updated, error } = await supabase
  .from("payment_installments")
  .update({ ... })
  .eq("id", input.installmentId)
  .eq("status", "pending")
  .select("id")
  .maybeSingle()

if (error) throw error
if (!updated) {
  throw new PaymentConflictError("Installment not pending")
}
```

Add:

```ts
export class PaymentConflictError extends Error {
  constructor(message = "Conflict") {
    super(message)
    this.name = "PaymentConflictError"
  }
}
```

In `normalizePaymentError`, pass through `PaymentConflictError`.

In `actions.ts`:

```ts
const STATIC_ERRORS = {
  // ...
  conflict:
    "Não foi possível registrar. A parcela pode já ter sido paga ou cancelada.",
}

// toActionError:
if (normalized instanceof PaymentConflictError) return STATIC_ERRORS.conflict
```

- [ ] **Step 1: Failing tests** — update when status already paid returns conflict; action maps message

- [ ] **Step 2: Implement**

- [ ] **Step 3: Run domain tests — PASS**

- [ ] **Step 4: Commit**

```bash
git commit -m "fix(payments): only mark pending installments as paid"
```

---

### Task 6: Client `router.refresh()` after pay success

**Files:**
- Modify: `src/app/(app)/receivables/_components/mark-as-paid-trigger.tsx`
- Modify: `src/app/(app)/receivables/_components/__tests__/mark-as-paid-trigger.test.tsx`

```ts
import { useRouter } from "next/navigation"

const router = useRouter()
// on success:
showSuccess("Pagamento registrado.")
setOpen(false)
router.refresh()
```

- [ ] **Step 1: Failing test** — mock `useRouter`, mock `payInstallment` resolves ok, click confirm path (may need to unmock dialog or test handle via integration)

If dialog is mocked null, test refresh by exporting nothing — instead **stop mocking dialog** for one test or call success via:

```ts
vi.mock("@/domains/payments/actions", () => ({
  payInstallment: vi.fn().mockResolvedValue({ ok: true, data: { installmentId: "i-1" } }),
}))
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: refreshMock }),
}))
// full MarkAsPaidDialog not mocked — open and confirm
```

- [ ] **Step 2: Implement refresh**

- [ ] **Step 3: Tests PASS**

- [ ] **Step 4: Commit**

```bash
git commit -m "fix(receivables): refresh RSC list after mark-as-paid"
```

---

### Task 7: Verification pass

- [ ] **Step 1: Full targeted suite**

```bash
npm run test -- src/domains/payments src/app/\(app\)/receivables
npm run typecheck
```

Expected: all green.

- [ ] **Step 2: Manual dogfood checklist** (dev server)

1. May overdue visible in July under A cobrar + Em atraso hero  
2. Paid in July / due May → Recebido hero + chip Pagos only  
3. Won without plan + no collection rows → panel + queue empty copy  
4. Mark paid → row leaves A cobrar without full navigation  
5. Second mark paid → conflict toast  

- [ ] **Step 3: Final commit only if verification fixes needed**

---

## Spec coverage checklist

| Spec item | Task |
| --- | --- |
| E1 empty / panel composition | 1 |
| L1 query | 2 |
| Global overdue + pending month + paid_at month | 3 |
| A1-cobrança chips | 4 |
| Pay status guard | 5 |
| router.refresh | 6 |
| KPI honesty via correct slices | 3 (+ existing computeKpis) |
| Non-goals respected | — |

## Placeholder / consistency self-review

- No TBD steps; PostgREST `.not("id","in",...)` is the chosen L1 mechanism  
- Prop rename `receivables` → `collection` + `paidThisMonth` consistent across Tasks 3–4  
- `PaymentConflictError` named once in Task 5  
- Task 1 temporary month-only data replaced in Task 3 — do not ship Task 1 alone to production without Task 3 if cross-month overdue is required (Task 1 alone still fixes panel-hidden bug)

---

## Execution handoff

Plan saved to `feature-work/improve-receivables/plan.md`.

**Two execution options:**

1. **Subagent-Driven (recommended)** — fresh subagent per task, review between tasks  
2. **Inline Execution** — this session, `executing-plans`, checkpoints between tasks  

Which approach?
