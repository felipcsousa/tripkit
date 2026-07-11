# Post-Won Payment Plan Surface — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** After marking a lead Ganho, show a post-won beat (create plan now / later), then open a dedicated plan surface; remove dense inline plan form from the lead drawer body.

**Architecture:** Drawer owns `planSurfaceOpen` + `PlanCreationSurface`. Status controller gains phase `post_won` after successful won transition (when `offerPostWonPlan` is true). Post-won primary opens plan surface without status toast; “Depois” toasts status and completes. Callout CTA reuses the same plan surface. Reuse `PaymentPlanForm` and existing create action.

**Tech Stack:** React client components, Vitest + Testing Library, `ResponsiveConfirm`, `PaymentPlanForm`, `createPaymentPlanForSubmissionAction`, `fmtBRL` / `formatBRLFromCents`, `showSuccess` / `showError`.

**Spec:** `docs/superpowers/specs/2026-07-10-post-won-payment-plan-surface-design.md`  
**Branch:** continue on `felipcsousa/status-machine-surface` (or stacked branch)

**Locked v1 cuts:** payment method stays `<select>` (no chips); plan surface reuses form field order as-is.

---

## File map

| File | Role |
|------|------|
| `src/components/leads/post-won-beat.tsx` | **Create** — post-won UI (hero mono + CTAs) |
| `src/components/leads/__tests__/post-won-beat.test.tsx` | **Create** |
| `src/components/payments/plan-creation-surface.tsx` | **Create** — ResponsiveConfirm shell around PaymentPlanForm |
| `src/components/payments/__tests__/plan-creation-surface.test.tsx` | **Create** |
| `src/components/leads/lead-status-transition-controller.tsx` | **Modify** — `post_won` phase + toast policy + callbacks |
| `src/components/leads/__tests__/lead-status-transition-controller.test.tsx` | **Modify** |
| `src/components/trips/lead-payment-plan-section.tsx` | **Modify** — callout opens external surface; remove inline form expand |
| `src/components/trips/__tests__/lead-payment-plan-section.test.tsx` | **Modify** |
| `src/components/trips/submissions-drawer.tsx` | **Modify** — planOpen state; wire controller + section |
| `src/components/trips/__tests__/submissions-drawer.test.tsx` | **Modify** / add journey tests |

---

## Public APIs (locked names)

```ts
// post-won-beat.tsx
export type PostWonBeatProps = {
  open: boolean
  firstName: string
  closedCents: number
  fromStatus?: SubmissionStatus
  canCreatePlan: boolean
  busy?: boolean
  onCreatePlan: () => void
  onLater: () => void
}

// plan-creation-surface.tsx
export type PlanCreationSurfaceProps = {
  open: boolean
  firstName: string
  totalCents: number
  isSubmitting?: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (payload: PaymentPlanFormFieldsInput) => void | Promise<void>
}

// controller additions
export type LeadStatusTransitionControllerProps = {
  // ...existing...
  /** When true, successful won opens post_won instead of toast+idle */
  offerPostWonPlan?: boolean
  canCreatePlan?: boolean
  /** Fired when user chooses "Criar plano" on post_won (closedCents always > 0 if canCreatePlan) */
  onRequestCreatePlan?: (ctx: { closedCents: number }) => void
}
```

---

### Task 1: `PostWonBeat` component

**Files:**
- Create: `src/components/leads/post-won-beat.tsx`
- Create: `src/components/leads/__tests__/post-won-beat.test.tsx`

- [ ] **Step 1: Write failing tests**

```tsx
// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"
import { PostWonBeat } from "../post-won-beat"

afterEach(cleanup)

describe("PostWonBeat", () => {
  it("renders title, mono value, and both CTAs when closedCents > 0", () => {
    render(
      <PostWonBeat
        open
        firstName="Maria"
        closedCents={150000}
        canCreatePlan
        onCreatePlan={vi.fn()}
        onLater={vi.fn()}
      />,
    )
    expect(
      screen.getByRole("heading", { name: /maria marcado como ganho/i }),
    ).toBeInTheDocument()
    expect(screen.getByText(/R\$\s*1\.500,00/)).toBeInTheDocument()
    expect(screen.getByText(/valor fechado registrado/i)).toBeInTheDocument()
    expect(screen.getByText(/quer montar a cobrança agora/i)).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /^criar plano$/i })).not.toBeDisabled()
    expect(screen.getByRole("button", { name: /^depois$/i })).toBeInTheDocument()
  })

  it("disables Criar plano when closedCents is 0 or canCreatePlan is false", () => {
    const { rerender } = render(
      <PostWonBeat
        open
        firstName="Maria"
        closedCents={0}
        canCreatePlan
        onCreatePlan={vi.fn()}
        onLater={vi.fn()}
      />,
    )
    expect(screen.getByRole("button", { name: /^criar plano$/i })).toBeDisabled()
    rerender(
      <PostWonBeat
        open
        firstName="Maria"
        closedCents={150000}
        canCreatePlan={false}
        onCreatePlan={vi.fn()}
        onLater={vi.fn()}
      />,
    )
    expect(screen.getByRole("button", { name: /^criar plano$/i })).toBeDisabled()
  })

  it("calls onCreatePlan and onLater", async () => {
    const onCreatePlan = vi.fn()
    const onLater = vi.fn()
    const user = userEvent.setup()
    render(
      <PostWonBeat
        open
        firstName="Maria"
        closedCents={10000}
        canCreatePlan
        onCreatePlan={onCreatePlan}
        onLater={onLater}
      />,
    )
    await user.click(screen.getByRole("button", { name: /^criar plano$/i }))
    expect(onCreatePlan).toHaveBeenCalledTimes(1)
    await user.click(screen.getByRole("button", { name: /^depois$/i }))
    expect(onLater).toHaveBeenCalledTimes(1)
  })
})
```

- [ ] **Step 2: Run — expect FAIL**

```bash
npm run test -- src/components/leads/__tests__/post-won-beat.test.tsx
```

- [ ] **Step 3: Implement**

Use `ResponsiveConfirm` with `scrim="strong"`, `showCloseButton={false}`.

```tsx
"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import {
  ResponsiveConfirm,
  ResponsiveConfirmBody,
  ResponsiveConfirmFooter,
} from "@/components/ui/responsive-confirm"
import { statusLabel, type SubmissionStatus } from "@/domains/leads"
import { fmtBRL } from "@/lib/brl"
import { cn } from "@/lib/utils"

export type PostWonBeatProps = {
  open: boolean
  firstName: string
  closedCents: number
  fromStatus?: SubmissionStatus
  canCreatePlan: boolean
  busy?: boolean
  onCreatePlan: () => void
  onLater: () => void
}

export function PostWonBeat({
  open,
  firstName,
  closedCents,
  fromStatus,
  canCreatePlan,
  busy = false,
  onCreatePlan,
  onLater,
}: PostWonBeatProps) {
  const [showValue, setShowValue] = useState(false)
  const hasValue = closedCents > 0
  const createEnabled = hasValue && canCreatePlan && !busy

  useEffect(() => {
    if (!open) {
      setShowValue(false)
      return
    }
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    if (reduced || !hasValue) {
      setShowValue(true)
      return
    }
    const t = window.setTimeout(() => setShowValue(true), 40)
    return () => window.clearTimeout(t)
  }, [open, hasValue])

  return (
    <ResponsiveConfirm
      open={open}
      scrim="strong"
      showCloseButton={false}
      title={`${firstName} marcado como Ganho`}
      description="Quer montar a cobrança agora?"
      onOpenChange={(next) => {
        if (next) return
        if (busy) return
        onLater()
      }}
    >
      <ResponsiveConfirmBody className="flex flex-col gap-3">
        {fromStatus ? (
          <p className="font-mono text-xs tabular-nums text-muted-foreground">
            {statusLabel(fromStatus)}
            <span className="mx-1.5 text-muted-foreground" aria-hidden="true">
              →
            </span>
            <span className="font-sans text-xs font-semibold text-foreground">
              Ganho
            </span>
          </p>
        ) : null}

        {hasValue ? (
          <div
            className={cn(
              "transition-all duration-200 ease-out",
              showValue ? "translate-y-0 opacity-100" : "translate-y-1 opacity-0",
            )}
          >
            <p
              className="font-mono text-3xl font-semibold tracking-tight text-foreground tabular-nums"
              data-testid="post-won-closed-value"
            >
              R$ {fmtBRL(closedCents)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              valor fechado registrado
            </p>
          </div>
        ) : (
          <p className="text-sm text-destructive" role="alert">
            Não foi possível identificar o valor fechado. Ajuste o ganho e tente
            de novo.
          </p>
        )}

        <p className="font-display text-sm italic text-muted-foreground">
          Quer montar a cobrança agora?
        </p>
      </ResponsiveConfirmBody>

      <ResponsiveConfirmFooter className="flex-row gap-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <Button
          variant="ghost"
          className="flex-1"
          disabled={busy}
          onClick={onLater}
        >
          Depois
        </Button>
        <Button
          className="flex-1"
          disabled={!createEnabled}
          onClick={onCreatePlan}
        >
          Criar plano
        </Button>
      </ResponsiveConfirmFooter>
    </ResponsiveConfirm>
  )
}
```

Note: if `description` duplicates the italic line, drop the `description` prop and keep only italic body (prefer **one** context line in body, title-only header — set `description` undefined and keep italic only).

**Prefer:** title only + italic in body (no duplicate). Adjust implementation:

```tsx
// ResponsiveConfirm: title only, no description prop
// italic line stays in body
```

- [ ] **Step 4: Tests PASS**

- [ ] **Step 5: Commit**

```bash
git add src/components/leads/post-won-beat.tsx src/components/leads/__tests__/post-won-beat.test.tsx
git commit -m "feat(leads): PostWonBeat surface after marking Ganho"
```

---

### Task 2: `PlanCreationSurface`

**Files:**
- Create: `src/components/payments/plan-creation-surface.tsx`
- Create: `src/components/payments/__tests__/plan-creation-surface.test.tsx`

- [ ] **Step 1: Failing tests**

```tsx
// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"
import { PlanCreationSurface } from "../plan-creation-surface"

afterEach(cleanup)

vi.mock("@/components/payments/payment-plan-form", () => ({
  PaymentPlanForm: (props: {
    totalCents: number
    onSubmit: (p: unknown) => void
    onCancel?: () => void
    isSubmitting?: boolean
  }) => (
    <div>
      <span data-testid="form-total">{props.totalCents}</span>
      <button type="button" onClick={() => props.onCancel?.()}>
        Cancelar
      </button>
      <button
        type="button"
        onClick={() =>
          props.onSubmit({
            depositCents: 0,
            installmentCount: 1,
            firstDueDate: "2026-08-01",
            paymentMethod: "pix",
          })
        }
      >
        Criar plano
      </button>
    </div>
  ),
}))

describe("PlanCreationSurface", () => {
  it("renders title with first name and mounts form with totalCents", () => {
    render(
      <PlanCreationSurface
        open
        firstName="Maria"
        totalCents={150000}
        onOpenChange={vi.fn()}
        onSubmit={vi.fn()}
      />,
    )
    expect(
      screen.getByRole("heading", { name: /plano de cobrança · maria/i }),
    ).toBeInTheDocument()
    expect(screen.getByTestId("form-total")).toHaveTextContent("150000")
  })

  it("forwards submit and cancel via onOpenChange(false)", async () => {
    const onSubmit = vi.fn()
    const onOpenChange = vi.fn()
    const user = userEvent.setup()
    render(
      <PlanCreationSurface
        open
        firstName="Maria"
        totalCents={150000}
        onOpenChange={onOpenChange}
        onSubmit={onSubmit}
      />,
    )
    await user.click(screen.getByRole("button", { name: /^criar plano$/i }))
    expect(onSubmit).toHaveBeenCalled()
    await user.click(screen.getByRole("button", { name: /^cancelar$/i }))
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })
})
```

- [ ] **Step 2: Implement**

```tsx
"use client"

import {
  ResponsiveConfirm,
  ResponsiveConfirmBody,
} from "@/components/ui/responsive-confirm"
import { PaymentPlanForm } from "@/components/payments/payment-plan-form"
import type { PaymentPlanFormFieldsInput } from "@/domains/payments"

export type PlanCreationSurfaceProps = {
  open: boolean
  firstName: string
  totalCents: number
  isSubmitting?: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (payload: PaymentPlanFormFieldsInput) => void | Promise<void>
}

export function PlanCreationSurface({
  open,
  firstName,
  totalCents,
  isSubmitting = false,
  onOpenChange,
  onSubmit,
}: PlanCreationSurfaceProps) {
  return (
    <ResponsiveConfirm
      open={open}
      scrim="strong"
      showCloseButton={false}
      title={`Plano de cobrança · ${firstName}`}
      onOpenChange={(next) => {
        if (next) return
        if (isSubmitting) return
        onOpenChange(false)
      }}
    >
      <ResponsiveConfirmBody className="px-4 pb-4">
        <PaymentPlanForm
          totalCents={totalCents}
          onSubmit={onSubmit}
          onCancel={() => onOpenChange(false)}
          isSubmitting={isSubmitting}
          submitLabel="Criar plano"
        />
      </ResponsiveConfirmBody>
    </ResponsiveConfirm>
  )
}
```

- [ ] **Step 3: Green + commit**

```bash
git commit -m "feat(payments): PlanCreationSurface for dedicated plan form"
```

---

### Task 3: Controller — `post_won` phase + toast policy

**Files:**
- Modify: `src/components/leads/lead-status-transition-controller.tsx`
- Modify: `src/components/leads/__tests__/lead-status-transition-controller.test.tsx`

**Behavior lock:**

```ts
// After successful submit when target === "won" && offerPostWonPlan:
//   setPhase({ step: "post_won", closedCents: metadata.closed_value_cents as number, fromStatus: currentStatus })
//   do NOT showSuccess, do NOT onComplete yet
// When offerPostWonPlan false OR target !== won:
//   existing toast + idle + onComplete

// post_won UI: <PostWonBeat open ... />
// onCreatePlan: onRequestCreatePlan?.({ closedCents }); setPhase idle (plan surface is parent)
// onLater: showSuccess status toast; idle; onComplete()
```

Props defaults:

```ts
offerPostWonPlan = false  // list row stays silent; drawer passes true
canCreatePlan = false
```

- [ ] **Step 1: Tests**

```tsx
it("won with offerPostWonPlan opens post_won without status toast", async () => {
  // render with offerPostWonPlan canCreatePlan onRequestCreatePlan
  // pick ganho, type value, confirm
  // expect heading /marcado como ganho/
  // expect showSuccess not called yet
  // click Criar plano → onRequestCreatePlan({ closedCents: 150000 })
})

it("post_won Depois shows status toast and onComplete", async () => {
  // ... reach post_won
  // click Depois
  // expect showSuccess with Ganho
  // expect onComplete
})

it("won without offerPostWonPlan keeps toast+complete (list row)", async () => {
  // offerPostWonPlan false (default)
  // after won confirm: showSuccess called, no post_won heading
})
```

- [ ] **Step 2: Implement phase + PostWonBeat mount**

Phase type extension:

```ts
| {
    step: "post_won"
    closedCents: number
    fromStatus: SubmissionStatus
  }
```

In `submit`, after success:

```ts
if (
  target === "won" &&
  offerPostWonPlan &&
  typeof metadata.closed_value_cents === "number"
) {
  setPhase({
    step: "post_won",
    closedCents: metadata.closed_value_cents,
    fromStatus: currentStatus,
  })
  return
}
// else existing toast path
```

Render when `phase.step === "post_won"`:

```tsx
<PostWonBeat
  open
  firstName={travelerFirstName}
  closedCents={phase.closedCents}
  fromStatus={phase.fromStatus}
  canCreatePlan={canCreatePlan}
  busy={busy}
  onCreatePlan={() => {
    onRequestCreatePlan?.({ closedCents: phase.closedCents })
    setPhase({ step: "idle" })
  }}
  onLater={async () => {
    showSuccess(`${travelerFirstName} movido para ${statusLabel("won")}`)
    setPhase({ step: "idle" })
    await onComplete?.()
  }}
/>
```

- [ ] **Step 3: Green + commit**

```bash
git commit -m "feat(leads): post_won phase with create-plan handoff"
```

---

### Task 4: Drawer owns plan surface; callout reuses it

**Files:**
- Modify: `src/components/trips/submissions-drawer.tsx`
- Modify: `src/components/trips/lead-payment-plan-section.tsx`
- Modify tests

**Drawer changes:**

```tsx
const [planSurfaceOpen, setPlanSurfaceOpen] = useState(false)
const [planTotalOverride, setPlanTotalOverride] = useState<number | null>(null)

// total for surface:
const planTotalCents = planTotalOverride ?? totalCents

// Controller:
<LeadStatusTransitionController
  ...
  offerPostWonPlan
  canCreatePlan={canCreatePlan || true /* after won, plan not yet in bundle until refetch — use: */}
  // After won, status is still old until refetch. offerPostWonPlan uses closedCents from form.
  // canCreatePlan for post_won: pass true when operator is allowed; after won success local knowledge:
  canCreatePlan  // may be false before won — post_won uses closedCents from form so:
/>
```

**Important:** before won, `canCreatePlan` is false (status not won). Post-won must use:

```ts
canCreatePlan={true} // for post_won only, OR
// controller: canCreatePlan prop ignored for gate if closedCents > 0 && offerPostWonPlan
// Spec: canCreatePlan false → only Depois. Drawer should pass:
canCreatePlan={!paymentPlanBundle?.activePlan}
// so even before status flips, no active plan means create allowed after won.
```

Locked:

```ts
canCreatePlan={!paymentPlanBundle?.activePlan}
offerPostWonPlan
onRequestCreatePlan={({ closedCents }) => {
  setPlanTotalOverride(closedCents)
  setPlanSurfaceOpen(true)
  void refetch() // status updates under drawer
}}
onComplete={async () => {
  setPlanTotalOverride(null)
  await refetch()
}}
```

**Plan surface in drawer:**

```tsx
{submission && (
  <PlanCreationSurface
    open={planSurfaceOpen}
    firstName={firstName}
    totalCents={planTotalCents}
    isSubmitting={creatingPlan}
    onOpenChange={(o) => {
      if (!o) {
        setPlanSurfaceOpen(false)
        setPlanTotalOverride(null)
      }
    }}
    onSubmit={async (payload) => {
      await handleCreatePlan(payload) // existing; updates toast string:
      // showSuccess(`Plano de R$ ${fmtBRL(planTotalCents)} criado`)
      setPlanSurfaceOpen(false)
      setPlanTotalOverride(null)
    }}
  />
)}
```

Update `handleCreatePlan` toast to match spec when easy:

```ts
showSuccess(`Plano de R$ ${fmtBRL(totalCents)} criado.`)
// need fmtBRL import from @/lib/brl or formatBRLFromCents
```

**LeadPaymentPlanSection:**

Change `NoPlanPanel`:

```ts
// Remove showForm + PaymentPlanForm expand
// onCreatePlan prop becomes onRequestCreatePlan?: () => void
// Button: onClick={() => onRequestCreatePlan?.()}
```

Props rename for clarity (or keep `onCreatePlan` as void callback without payload):

```ts
onRequestCreatePlan?: () => void
// remove async payload path from section
```

Drawer:

```tsx
<LeadPaymentPlanSection
  ...
  canCreatePlan={canCreatePlan}
  totalCents={totalCents}
  onRequestCreatePlan={() => {
    setPlanTotalOverride(null) // use history total
    setPlanSurfaceOpen(true)
  }}
/>
```

- [ ] **Step 1: Update section tests** — expect button calls request, not mounts form in panel

- [ ] **Step 2: Drawer tests** — mock surfaces if needed; assert wire

- [ ] **Step 3: Commit**

```bash
git commit -m "feat(trips): drawer plan surface + post_won wiring"
```

---

### Task 5: Toast policy + create-plan success copy regression tests

**Files:** controller tests + drawer tests + `handleCreatePlan` toast

- [ ] Assert create-plan path never double-toasts status+plan in one sequence (controller unit already).
- [ ] Assert plan toast contains `R$` amount after format helper.

```bash
npm run test -- src/components/leads src/components/trips src/components/payments
```

- [ ] **Commit** if any fix:

```bash
git commit -m "test(leads): post-won toast and plan surface regressions"
```

---

### Task 6: Verification

```bash
npm run test -- src/components/leads src/components/trips src/components/payments
npx tsc --noEmit
```

Manual dogfood:

1. Lead not won → Mudar status → Ganho + valor → post_won with mono value  
2. Depois → callout no drawer; toast Ganho  
3. Callout Criar plano → plan surface (not inline form)  
4. Submit plano → active plan panel; toast amount  
5. Path Criar plano agora from post_won → no intermediate status toast  
6. Mobile width: single bottom sheet stack (drawer + machine scrim)

- [ ] Append `feature-work/status-change/work.md` with execution notes  
- [ ] Update PR #66 description or open follow-up PR if #66 already merged pieces  

---

## Spec coverage checklist

| Spec requirement | Task |
|------------------|------|
| Post-won beat UI | 1 |
| Plan dedicated surface | 2 |
| post_won phase + toast policy | 3 |
| Drawer ownership + callout reentry | 4 |
| Remove inline form primary path | 4 |
| Toast amount on plan create | 4–5 |
| Edge closedCents 0 | 1 + 3 |
| Delight stagger | 1 |
| No new RPCs | all |

## Placeholder scan

None intentional. Method chips deferred explicitly.

---

## Execution handoff

Plan complete and saved to:

**`docs/superpowers/plans/2026-07-10-post-won-payment-plan-surface.md`**

Also mirror pointer in cycle journal if needed.

**Two execution options:**

1. **Subagent-Driven (recommended)** — fresh subagent per task + review between tasks  
2. **Inline Execution** — this session with checkpoints  

Which approach?
