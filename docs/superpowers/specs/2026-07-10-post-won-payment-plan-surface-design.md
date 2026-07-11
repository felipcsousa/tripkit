# Post-won payment plan surface

**Status:** Locked (post-brainstorming + impeccable shape/delight)  
**Date:** 2026-07-10  
**Branch context:** follows status-machine option C (`LeadStatusTransitionController`)  
**Register:** product · editorial, warm, direct  
**Related:** option A journey (Ganho → create plan); `LeadPaymentPlanSection`; `PaymentPlanForm`; receivables won-without-plan

---

## Problem

After marking a lead **Ganho**, the emotional peak ends on a toast while “create payment plan” only appears as a lower drawer callout and a dense inline form inside the 360. That weakens peak–end, overloads the drawer (rejected earlier for status), and makes mobile plan creation painful. Dashboard/Recebíveis already treat “ganho sem plano” as a problem; the lead surface should offer a clear next step without stuffing the drawer.

## Goals

1. After successful **Ganho**, offer an explicit next step: create plan now or later.
2. Host the payment-plan form on a **dedicated surface** (same family as status machine), not inline in the drawer body.
3. Keep drawer as context + re-entry (callout / active plan).
4. Delight only at earned moments: post-won value reveal; plan-created toast. No confetti, emoji, or glassmorphism.
5. One Passport Yellow create CTA per surface; Success green never on CTAs.

## Non-goals

- Bundling full plan fields into the won terminal submit (backend `paymentPlan` path stays unused for this default UX).
- Forcing a plan (create-later remains first-class).
- Redesigning Recebíveis beyond existing CTAs.
- Sounds, celebration chrome, or motion above product 4/10.

---

## Journey

### Happy path — create plan now

```
status machine: pick → confirm won (closed value)
  → server success
  → phase post_won (machine stays open; no status toast on this path)
  → primary "Criar plano"
  → plan surface (ResponsiveConfirm + PaymentPlanForm)
  → submit success
  → toast "Plano de R$ {X} criado"
  → close all machines; drawer refetch → ActivePlanPanel
```

### Happy path — later

```
… → phase post_won → "Depois"
  → toast "{Nome} movido para Ganho" (status success only on this path)
  → close machine; drawer refetch → InsightCallout "Ganho sem plano"
```

### Re-entry

Drawer callout **Criar plano** opens the **same plan surface** (not inline expand).  
After plan exists: ActivePlanPanel as today (installments / registrar).

---

## Surfaces

### 1. Post-won beat (`PostWonBeat`)

| Slot | Spec |
|------|------|
| Container | `ResponsiveConfirm`, `scrim="strong"`, no destructive border |
| Title | `{firstName} marcado como Ganho` |
| Hero | Mono `R$ {fmtBRL(closedCents)}` (~text-3xl), label `valor fechado registrado` |
| Context | Fraunces italic, muted: `Quer montar a cobrança agora?` |
| Optional trail | `{fromStatusLabel} → Ganho` mono xs |
| Primary | Passport Yellow `Criar plano` (sole yellow on surface) |
| Secondary | Ghost `Depois` |
| Esc / dismiss | Same as Depois |
| Focus | Primary on open |
| Motion | Value fade+y 180ms after title; reduced-motion → instant |
| Missing value | No hero; primary disabled; short error copy to fix won value |

### 2. Plan surface (`PlanCreationSurface`)

| Slot | Spec |
|------|------|
| Container | `ResponsiveConfirm`, `scrim="strong"` |
| Title | `Plano de cobrança · {firstName}` |
| Sub | Mono total locked + existing helper if value wrong |
| Body | Existing `PaymentPlanForm` (fields unchanged for v1) |
| Preferred field order (polish if cheap) | method → deposit → count → first due → notes optional |
| Method UI (if cheap) | chips like loss reasons; else keep select |
| Footer | Ghost Cancelar · Yellow `Criar plano` |
| Cancel | Close surface; if still no plan, callout remains |
| Error | Keep form + toast; do not clear fields |
| Preview motion | Soft update 140ms; reduced-motion instant |

### 3. Drawer

| State | UI |
|-------|-----|
| Won, no plan | InsightCallout + CTA → opens plan surface |
| Won, plan | ActivePlanPanel |
| Form inline expand | **Removed** as primary path |

---

## Controller state machine

Extend `LeadStatusTransitionController` (or extract a thin coordinator):

```
idle
  → pick
  → confirm (won | lost | archive-only)
  → [if won success] post_won
       → create plan → plan surface (may be sibling state owned by drawer)
       → later → idle + onComplete
  → [if lost / intermediate success] idle + onComplete
```

**Toast policy (locked)**

- Path **Criar plano agora:** no status toast; only plan success toast at end.
- Path **Depois:** status toast `{Nome} movido para Ganho`.
- Lost / intermediate: unchanged status toasts.

**Ownership**

- Post-won lives in status controller after won submit.
- Plan surface may be owned by drawer (state `planSurfaceOpen`) so callout and post-won share one opener; or by controller with `onRequestCreatePlan`. Prefer **drawer-owned plan surface** + callbacks from controller (`onWonComplete({ closedCents, firstName })` vs `onLater`).

Recommended API sketch:

```ts
// Controller after won success:
onWonNeedsPlan?: (ctx: { closedCents: number }) => void  // open post_won internally
// Internal post_won:
onCreatePlanNow → parent opens PlanCreationSurface
onLater → onComplete() + status toast

// Drawer:
const [planOpen, setPlanOpen] = useState(false)
// callout and post_won both setPlanOpen(true)
```

Exact prop names are implementation details; behavior above is normative.

---

## Color / motion / a11y

- **Yellow:** only create CTAs on post-won and plan footer.
- **Terracota:** callout only.
- **Success green:** never on these CTAs; toast system only if already used for success moments.
- **Motion:** product 4/10; all animations respect `prefers-reduced-motion`.
- **Touch:** min 44px on mobile for CTAs and chips.
- **Contrast:** AA; trail arrows use `text-muted-foreground` (not border-subtle).

---

## Delight (product-appropriate)

| Moment | Delight |
|--------|---------|
| Post-won | Mono value as the truth; short stagger title → value |
| Plan created | Concrete toast with amount |
| Everywhere else | None |

No celebration chrome. Reliability carries the rest.

---

## Edge cases

| Case | Behavior |
|------|----------|
| `closedCents` missing / 0 | Post-won without metric; create disabled + guidance |
| `canCreatePlan` false | Post-won only Depois (or skip post-won → toast + close) |
| Plan create fails | Surface stays open; error toast |
| Double submit | Busy disable on primary |
| Archive / lost paths | No post_won |

---

## Testing

- Unit: post-won renders value + two CTAs; Depois triggers complete + status toast; Criar plano opens plan surface without status toast.
- Unit: plan surface submits payload; cancel restores callout path.
- Unit: callout CTA opens same surface (no inline form).
- Integration drawer: won → post_won → plan → active plan panel.
- a11y: dialog labels, focus order, reduced-motion smoke if present.

---

## Implementation notes

- Reuse `PaymentPlanForm`, `createPaymentPlanForSubmissionAction`, `findClosedValueFromHistory`.
- Do not expand `actions.ts` with new RPCs for this UX.
- Keep server-owned archive / status transition behavior from prior cycle.

---

## Open implementation choices (non-blocking)

1. Whether payment method becomes chips in v1 or stays select (prefer chips if timeboxed small).
2. Whether post-won is a phase inside the controller vs a tiny sibling component mounted by drawer — both OK if journey matches.

---

## Approval

- Journey option **A** confirmed by product owner.
- Impeccable shape/delight brief confirmed 2026-07-10.
- Spec locked for `writing-plans` → implementation.
