# Payment Collection Flow Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Make Receivables the explicit collection queue while reducing the
lead drawer to a safe, prioritized next-payment surface.

**Architecture:** A pure payments-domain selector determines the next pending
installment by a single priority rule. A reusable client confirmation trigger
owns payment mutation and is used by both Receivables and the lead drawer.
The drawer consumes the selector to show the balance and one actionable
installment, disclosing the remaining schedule only when requested. The
Receivables server page reads the URL period and labels the loaded queue so its
scope is explicit.

**Tech Stack:** Next.js App Router, React, TypeScript, Vitest, Testing
Library, Tailwind, shadcn/ui, Supabase server actions.

**Spec:** `docs/superpowers/specs/2026-07-11-payment-collection-flow-design.md`

---

### Task 1: Centralize payment collection priority

**Files:**
- Create: `src/domains/payments/services/payment-collection.ts`
- Create: `src/domains/payments/services/__tests__/payment-collection.test.ts`
- Modify: `src/domains/payments/index.ts`

**Step 1: Write the failing domain tests**

Cover only the locked priority contract with a deterministic `today`:

```ts
describe("selectNextCollectionInstallment", () => {
  it("selects the oldest overdue pending installment before any other one", () => {
    expect(selectNextCollectionInstallment(installments, "2026-07-10")?.id)
      .toBe("overdue-oldest")
  })

  it("selects an installment due today before a future pending one", () => {
    expect(selectNextCollectionInstallment(installments, "2026-07-10")?.id)
      .toBe("due-today")
  })

  it("selects the nearest future pending installment when none is due", () => {
    expect(selectNextCollectionInstallment(installments, "2026-07-10")?.id)
      .toBe("due-next")
  })

  it("returns null for settled or canceled schedules", () => {
    expect(selectNextCollectionInstallment(settled, "2026-07-10")).toBeNull()
  })
})
```

**Step 2: Run the test to verify it fails**

Run:

```bash
npm run test -- src/domains/payments/services/__tests__/payment-collection.test.ts
```

Expected: FAIL because `payment-collection` does not exist.

**Step 3: Implement the minimal pure selector**

- Export `selectNextCollectionInstallment` and `splitInstallmentsForSchedule`.
- Accept only the existing embedded installment shape from
  `PaymentPlanWithInstallments["payment_installments"]` and `today` as an ISO
  date string. Do not introduce a second status model.
- Ignore non-`pending` entries.
- Sort pending entries by a tuple: overdue (`due_date < today`), due today,
  future; then `due_date` ascending; then `position` ascending.
- `splitInstallmentsForSchedule` returns `pending` and `settled` arrays in
  due-date/position order. Treat `paid` and `canceled` as settled history.
- Re-export the two functions and their inferred types from the lean public
  payments barrel.

**Step 4: Run the test to verify it passes**

Run the Task 1 command again.

Expected: PASS.

**Step 5: Commit**

```bash
git add src/domains/payments/services/payment-collection.ts src/domains/payments/services/__tests__/payment-collection.test.ts src/domains/payments/index.ts
git commit -m "feat(payments): prioritize next collection installment"
```

### Task 2: Reuse one confirmation and mutation trigger

**Files:**
- Create: `src/components/payments/register-installment-payment.tsx`
- Create: `src/components/payments/__tests__/register-installment-payment.test.tsx`
- Modify: `src/app/(app)/receivables/_components/mark-as-paid-trigger.tsx`
- Modify: `src/app/(app)/receivables/_components/mark-as-paid-dialog.tsx`
- Modify: `src/app/(app)/receivables/_components/__tests__/mark-as-paid-trigger.test.tsx`

**Step 1: Write failing component tests**

Test the reusable surface, not its internal state implementation:

```tsx
it("requires confirmation before calling payInstallment", async () => {
  render(<RegisterInstallmentPayment {...props} />)
  await user.click(screen.getByRole("button", { name: "Registrar pagamento" }))
  expect(payInstallment).not.toHaveBeenCalled()
  await user.click(screen.getByRole("button", { name: "Confirmar pagamento" }))
  await waitFor(() => expect(payInstallment).toHaveBeenCalledWith({
    installmentId: "i-1",
    paidMethod: "pix",
  }))
})

it("shows traveler, installment, amount, due date, and plan method in confirmation", async () => {
  // Open the dialog and assert all fixed values.
})

it("calls onRegistered only after a successful payment", async () => {
  // Reject action-result errors and thrown errors; callback remains untouched.
})
```

**Step 2: Run the test to verify it fails**

Run:

```bash
npm run test -- src/components/payments/__tests__/register-installment-payment.test.tsx
```

Expected: FAIL because the reusable component does not exist.

**Step 3: Implement one reusable client surface**

- Move the `useTransition`, `payInstallment`, localized feedback, and
  `ResponsiveConfirm` composition into
  `RegisterInstallmentPayment`.
- Its required props are `installmentId`, `position`, `amountCents`, `dueDate`,
  `paidMethod`, `travelerName`, `tripName`, `trigger`, and `onRegistered`.
  `trigger` is a React node rendered as the dialog opener; this keeps the
  Receivables icon/button and drawer CTA visually appropriate without copying
  mutation logic.
- The dialog title stays `Registrar pagamento`. Its definition list includes
  `Viajante`, `Viagem`, `Parcela`, `Valor`, `Vencimento`, `Data (hoje · fixo)`,
  and `Método (fixo)`. The confirmation button text is `Confirmar pagamento`.
- Preserve current static localized errors and disable cancel/confirm while
  submitting. Do not add partial payments, editable dates, or method changes.
- Refactor `MarkAsPaidTrigger` into a thin adapter that constructs its compact
  or row trigger and calls `router.refresh` through `onRegistered`.
- Delete `MarkAsPaidDialog` only after every import is migrated; otherwise
  retain it as a temporary re-export shim.

**Step 4: Run focused tests**

Run:

```bash
npm run test -- src/components/payments/__tests__/register-installment-payment.test.tsx src/app/\(app\)/receivables/_components/__tests__/mark-as-paid-trigger.test.tsx
```

Expected: PASS, including the existing Receivables refresh behavior.

**Step 5: Commit**

```bash
git add src/components/payments src/app/\(app\)/receivables/_components/mark-as-paid-trigger.tsx src/app/\(app\)/receivables/_components/mark-as-paid-dialog.tsx src/app/\(app\)/receivables/_components/__tests__/mark-as-paid-trigger.test.tsx
git commit -m "refactor(payments): share payment registration confirmation"
```

### Task 3: Distill the active payment plan in the lead drawer

**Files:**
- Modify: `src/components/trips/lead-payment-plan-section.tsx`
- Modify: `src/components/trips/submissions-drawer.tsx`
- Modify: `src/components/trips/__tests__/lead-payment-plan-section.test.tsx`
- Create: `src/components/trips/__tests__/submissions-drawer.a11y.test.tsx`

**Step 1: Write failing drawer tests**

Add behavior-level tests for the locked states:

```tsx
it("shows balance and progress instead of three summary chips", () => {
  renderActivePlan({ paidPositions: [] })
  expect(screen.getByText("Saldo a receber")).toBeInTheDocument()
  expect(screen.getByText(/0 de 3 parcelas recebidas/i)).toBeInTheDocument()
  expect(screen.queryByText("Contratado")).not.toBeInTheDocument()
  expect(screen.queryByText("Recebido")).not.toBeInTheDocument()
})

it("exposes only the highest-priority installment before the schedule is opened", () => {
  renderActivePlan({ overdueAndFuture: true })
  expect(screen.getByText(/próxima cobrança/i)).toBeInTheDocument()
  expect(screen.getByText("R$ 1.500,00")).toBeInTheDocument()
  expect(screen.queryByText("R$ 2.000,00")).not.toBeInTheDocument()
})

it("reveals pending schedule rows and keeps paid history collapsed", async () => {
  // Click Ver cronograma; assert pending entries. Then expand history.
})

it("opens the shared confirmation instead of recording on the drawer CTA", async () => {
  // Assert payInstallment is untouched until Confirmar pagamento.
})
```

For accessibility, assert the `ResponsiveSurface` has a dialog name such as
`Lead de Ana Silva`, and that `Criar plano` contains the traveler name in its
accessible label.

**Step 2: Run the test to verify it fails**

Run:

```bash
npm run test -- src/components/trips/__tests__/lead-payment-plan-section.test.tsx src/components/trips/__tests__/submissions-drawer.a11y.test.tsx
```

Expected: FAIL because the panel still renders chips, every row, and direct
payment mutation.

**Step 3: Implement the minimal drawer composition**

- In `ActivePlanPanel`, calculate `received` and `balance` as today, then use
  `selectNextCollectionInstallment` and `splitInstallmentsForSchedule` from
  `@/domains/payments`.
- Replace `SummaryChip` with one `Saldo a receber` value plus a mono progress
  line. Do not turn it into another nested card.
- Render one `Próxima cobrança` section only when the selector returns an
  installment. Include amount, due date, human due-state copy, and a
  `RegisterInstallmentPayment` trigger. Pass the drawer `onRefresh` as
  `onRegistered`.
- Render a `details` disclosure labeled `Ver cronograma (N parcelas)`. Its
  pending rows use a single `ul` with `border-t border-border-hairline` rows,
  not per-row backgrounds or rounded borders. Render settled entries inside a
  nested `details` labeled `Histórico (N)`.
- Render `Plano quitado` and the history disclosure when no pending
  installment exists.
- Remove the old `InstallmentRow` local mutation handler and summary-chip
  component. Keep position, value, date, and status mono where numeric.
- Pass `title={`Lead de ${submission.travelers.full_name}`}` and a concise
  description to `ResponsiveSurface` in `SubmissionsDrawer`. Keep its current
  responsive side behavior and no duplicate header.
- Change no-plan CTA accessibility to `aria-label={`Criar plano para
  ${travelerName}`}` by passing the traveler name into
  `LeadPaymentPlanSection`; its visible text remains concise.

**Step 4: Run drawer tests**

Run the Task 3 command again.

Expected: PASS.

**Step 5: Commit**

```bash
git add src/components/trips/lead-payment-plan-section.tsx src/components/trips/submissions-drawer.tsx src/components/trips/__tests__/lead-payment-plan-section.test.tsx src/components/trips/__tests__/submissions-drawer.a11y.test.tsx
git commit -m "feat(leads): prioritize collection in payment plan drawer"
```

### Task 4: Make the Receivables queue scope explicit

**Files:**
- Modify: `src/app/(app)/receivables/page.tsx`
- Modify: `src/app/(app)/receivables/_components/receivables-list.tsx`
- Modify: `src/app/(app)/receivables/_components/receivables-period-selector.tsx`
- Modify: `src/app/(app)/receivables/_components/receivables-toolbar.tsx`
- Modify: `src/app/(app)/receivables/_components/receivable-row.tsx`
- Modify: `src/app/(app)/receivables/_components/won-without-plan-panel.tsx`
- Create: `src/app/(app)/receivables/_components/__tests__/receivables-list.a11y.test.tsx`
- Modify: `src/app/(app)/receivables/_components/__tests__/receivables-list.test.tsx`

**Step 1: Write failing list and accessibility tests**

```tsx
it("names the default collection queue with overdue and selected-period scope", () => {
  render(<ReceivablesList collection={rows} collectionLabel="Cobrar agora: atrasadas e vencimentos de julho" {...props} />)
  expect(screen.getByRole("heading", { name: /cobrar agora/i })).toBeInTheDocument()
  expect(screen.getByText(/atrasadas e vencimentos de julho/i)).toBeInTheDocument()
})

it("labels filter controls as a group", () => {
  render(<ReceivablesToolbar {...props} />)
  expect(screen.getByRole("group", { name: /filtros de recebíveis/i })).toBeInTheDocument()
})

it("gives every create-plan link its traveler context", () => {
  render(<WonWithoutPlanPanel pendingLeads={[lead]} />)
  expect(screen.getByRole("link", { name: /criar plano para ana silva/i })).toBeInTheDocument()
})
```

**Step 2: Run the test to verify it fails**

Run:

```bash
npm run test -- src/app/\(app\)/receivables/_components/__tests__/receivables-list.test.tsx src/app/\(app\)/receivables/_components/__tests__/receivables-list.a11y.test.tsx
```

Expected: FAIL because the current list has no named scope heading or grouped
filters.

**Step 3: Implement URL-owned period and queue labeling**

- Update the App Router page signature to accept
  `searchParams: Promise<{ period?: string | string[] }>`, await it, and
  validate against the existing `ReceivablesPeriod` union. Fall back to
  `month` for unknown or repeated values. This follows the installed Next.js
  page convention: `searchParams` is a promise and opts this page into
  request-time rendering.
- Reuse `receivablesPeriodRange` and `ReceivablesPeriodSelector`; do not add
  client-only filter state for the period. Keep overdue rows in the collection
  dataset regardless of selected future window.
- Pass the active period and a scope string to `ReceivablesList`, then render
  a compact heading/body before toolbar and rows: `Cobrar agora` plus
  `Parcelas em atraso e vencimentos de <período>.` Use a direct schedule
  label for `all` rather than implying all rows are urgent.
- Keep existing status chips as secondary filters. Add `role="group"` and
  `aria-label="Filtros de recebíveis"` to their container.
- Give each mobile truncated traveler/trip link a `title` and an accessible
  name containing its full text. Preserve visible truncation.
- Give repeated no-plan CTAs an `aria-label` with the traveler name.

**Step 4: Run focused tests**

Run the Task 4 command again, plus:

```bash
npm run test -- src/app/\(app\)/receivables/_components/__tests__/receivables-period-selector.test.tsx
```

Expected: PASS.

**Step 5: Commit**

```bash
git add src/app/\(app\)/receivables
git commit -m "feat(receivables): clarify collection queue scope"
```

### Task 5: Verify the complete flow

**Files:**
- Modify: `feature-work/payment-collection-flow/work.md`
- Create: `feature-work/payment-collection-flow/dogfood-YYYY-MM-DD.md`

**Step 1: Run all affected automated checks**

```bash
npm run test -- src/domains/payments src/components/payments src/components/trips src/app/\(app\)/receivables
npm run lint
npm run build
```

Expected: all commands exit successfully.

**Step 2: Dogfood with authenticated browser state**

Use the existing `.dogfood/` workflow, never commit its screenshots or auth
state. Verify at mobile and desktop widths:

1. A lead with overdue + future installments shows the overdue item as
   `Próxima cobrança`.
2. A lead with only future installments shows the nearest future item.
3. A settled plan shows no payment CTA and retains history.
4. Drawer and Receivables both require confirmation; cancel does not mutate;
   confirm refreshes the originating surface.
5. The URL period selector changes the Receivables scope label and dataset.
6. Keyboard focus names the drawer and all payment/create-plan actions.

Record pass/fail and any follow-up issues in the cycle dogfood report. Append
non-obvious implementation decisions to `work.md`.

**Step 3: Commit documentation only if it was modified**

```bash
git add feature-work/payment-collection-flow
git commit -m "docs: record payment collection flow verification"
```

## Definition of Done

- Drawer shows only one actionable payment before progressive disclosure.
- Every payment entry point requires the same confirmation and mutation path.
- Receivables names the scope of its active collection queue.
- Numeric data remains mono; no installment card wall returns.
- Keyboard and screen-reader labels identify drawers, travelers, and repeated
  actions.
- Targeted tests, lint, and production build pass, plus authenticated
  desktop/mobile dogfood evidence is recorded.
