# Lead Won Payment Plan — Design

**Status:** Locked (post-brainstorming, pre-plan)
**Date:** 2026-07-02

## Context

TripKit already has the payments foundation: `payment_plans`,
`payment_installments`, `payment_installments_with_status`, the `/receivables`
route, installment KPIs, and `payInstallment`. It also has the database RPC
`transition_to_won_with_payment_plan`, which atomically changes a submission to
`won` and creates a payment plan with installments.

The active lead UI does not call that RPC. It calls `transition_submission_status`
or `bulk_transition_submission_status`, which only update lead status and status
history. As a result, marking a lead as `Ganho` does not create receivables.

This spec closes that gap without expanding the financial system beyond the
current MVP.

## Goals

- Let a user mark a lead as `Ganho` with or without creating a payment plan.
- Make leads won without an active payment plan visible and actionable.
- Let users create a payment plan later from the lead drawer or `/receivables`.
- Show active and archived payment-plan context in the lead drawer.
- Keep `/receivables` operationally focused on active receivables.
- Preserve financial auditability when leads move out of a revenue stage.
- Prepare minimally for future custom lead stages through semantic helpers.

## Non-Goals

- No partial payments.
- No editing existing payment plans.
- No automatic new backfill for won leads without plans.
- No bulk payment-plan creation.
- No payment gateway, Pix automation, reconciliation, export, or notifications.
- No full custom-stage model in this cycle.
- No dashboard redesign beyond data invalidation needed by this feature.

## Locked Decisions

| Topic | Decision |
| --- | --- |
| Payment plan on `Ganho` | Optional, not mandatory. |
| `Reserva confirmada` | Remove from the `Ganho` form. `Ganho` already implies confirmation. |
| Pending won leads | Lead `won` without an active payment plan. |
| Where pending leads appear | Lead drawer and `/receivables`. |
| Create plan later | Same shared form from lead drawer and `/receivables`. |
| Create plan while marking won | Optional expanded block in the `Ganho` form. |
| Atomicity | Atomic only when the user chooses `Ganho + create plan now`. |
| Existing won leads without plan | Manual resolution, no new automatic backfill. |
| Leaving `Ganho` with active plan | Confirm, archive plan, cancel pending installments, keep paid installments. |
| Returning to `Ganho` | Create a new plan; keep archived plan history. |
| Archived plans in `/receivables` | Hidden from main list; visible in lead drawer history. |
| Partial payments | Out of scope; full installment payment only. |
| Editing plans | Out of scope; archive and recreate instead. |
| Bulk to `Ganho` | Does not create plans. |
| Bulk out of `Ganho` | Block if any selected lead has an active plan. |
| Plan total | Locked to `closed_value_cents`. |
| Missing `closed_value_cents` | Block plan creation with guidance. |
| Permissions | Any agency member can create plans and register payments. |
| Nomenclature | Page: `Recebíveis`; drawer: `Plano de pagamento`; pending state: `Ganho sem plano`. |

## Product Flow

### Mark As `Ganho`

The `Ganho` status form asks for:

- `Valor fechado` (required)
- `Notas` (optional)

It no longer asks for `Reserva confirmada`.

The form starts in the simple state. The primary button is `Marcar como ganho`.
An explicit secondary action, `Criar plano agora`, expands the payment-plan
block.

When the payment-plan block is expanded, the primary button becomes
`Marcar como ganho e criar plano`, and a secondary action allows saving the won
status without a plan.

If the user creates the plan now, the action calls the atomic
`transition_to_won_with_payment_plan` RPC. If it fails, neither the status change
nor the payment plan should be persisted.

If the user saves without a plan, the lead becomes `Ganho` and immediately shows
the pending state:

- toast: `Lead marcado como ganho. Crie um plano de pagamento para acompanhar recebíveis.`
- drawer section: `Ganho sem plano`
- `/receivables` pending panel after refresh/revalidation

### Create Plan Later

Users can create a plan later from:

- the lead drawer's `Plano de pagamento` section;
- the `/receivables` panel `Ganhos sem plano`.

Both entry points use the same form component and server action semantics.

### Leaving A Revenue Stage

If a lead in a revenue stage has an active payment plan and the user moves it to
a non-revenue status, the UI must show a confirmation before saving:

`Ao sair de Ganho, parcelas pendentes serão canceladas e o plano será arquivado. Pagamentos já registrados serão mantidos.`

On confirmation:

- active `payment_plans.archived_at` is set;
- pending installments become `canceled`;
- paid installments remain `paid`;
- the plan disappears from active `/receivables`;
- archived plan history remains visible in the lead drawer.

Bulk status changes out of a revenue stage are blocked when any selected lead has
an active plan. The user must update those leads individually.

## Semantic Lead Status Layer

Add a minimal semantic layer in the `leads` domain and export it from
`@/domains/leads`:

```ts
isRevenueStatus(status)
isLostStatus(status)
requiresClosedValue(status)
canHavePaymentPlan(status)
```

Today, these helpers map to the fixed status model. `won` is the revenue status
and requires `closed_value_cents`. The purpose is not to implement custom stages
now, but to prevent new code from scattering `status === "won"` checks across
payments and UI surfaces.

Future custom stages can map labels such as `Fechado`, `Contrato assinado`, or
`Reserva feita` to the same internal revenue semantics.

## Data Model

The current `payment_plans.submission_id` uniqueness prevents multiple
historical plans per submission. This cycle should change the invariant from
`one plan ever per submission` to `one active plan per submission`.

Required migration behavior:

- drop the existing unique constraint on `payment_plans.submission_id`;
- add a partial unique index enforcing one active plan per submission;
- define active as `archived_at is null`;
- preserve existing plans and installments;
- ensure `/receivables` queries exclude archived plans.

Exact SQL names should follow existing migration naming conventions and remain
idempotent where practical.

## Payments Domain Additions

Add server-only repository functions/actions for:

- transition a submission to revenue status with a payment plan;
- create a payment plan for an already-won submission;
- select the active payment plan for a submission;
- select archived payment plans for a submission;
- select won submissions without an active payment plan;
- archive an active plan and cancel its pending installments.

Server actions return static localized errors and never expose raw technical
messages.

Recommended action boundaries:

- keep generic `updateSubmissionStatusAction` for simple transitions;
- add `transitionToWonWithPaymentPlanAction` for atomic `Ganho + plan`;
- add `createPaymentPlanForWonSubmissionAction` for later plan creation;
- add `archiveActivePaymentPlanForSubmissionAction` or an internal service used
  by status transitions out of revenue stages.

## Shared Payment Plan Form

Create a reusable UI component in `src/components/payments/`:

`payment-plan-form.tsx`

Responsibilities:

- receive `totalCents` as a locked value;
- collect `depositCents`, `installmentCount`, `firstDueDate`, `paymentMethod`,
  and `notes`;
- default `firstDueDate` to today;
- default `paymentMethod` to `pix`;
- default `depositCents` to `0`;
- default `installmentCount` to `1`;
- show a deterministic installment preview using `generateInstallments`;
- submit a clean payload to the parent;
- avoid knowing whether it is used in the lead drawer or `/receivables`.

The server recalculates installments before persistence. The client preview is
for review only.

Copy for the locked value:

`Valor fechado registrado`

Helper text:

`Para alterar este valor, volte o lead para negociação e marque como ganho novamente com o valor correto.`

If no `closed_value_cents` exists:

`Este ganho não tem valor fechado registrado. Para criar um plano, volte o lead para uma etapa de negociação e marque como ganho novamente com o valor correto.`

## Lead Drawer UI

Add a `Plano de pagamento` section immediately after the status controls/status
expansion form and before the contact/details/timeline sections, following the
existing `Panel` anatomy.

States:

1. **Revenue status with active plan**
   - show contracted, received, and balance summary chips;
   - list installments with status;
   - allow marking pending installments as paid;
   - provide an archive action, with confirmation if destructive.

2. **Revenue status without active plan**
   - show a warm alert labeled `Ganho sem plano`;
   - explain that the user must create a plan to track due dates and payments;
   - CTA: `Criar plano`;
   - show guidance if the closed value is missing.

3. **Archived plan history**
   - show collapsed/simple history;
   - no editing;
   - no paid-installment mutation inside archived plans in this MVP.

Visual direction:

- compact and operational, not tutorial-heavy;
- use light visual hints: badges, summary chips, status pills, dashed/warm alert;
- use yellow only for the next important action;
- keep Manrope, warm tokens, `Panel`, `Button`, `Badge`, and existing shape scale;
- no new decorative shadows;
- respect 44x44 mobile touch targets.

The companion explored during brainstorming favored this compact direction over a
larger guided stepper.

## `/receivables` UI

Add a panel above the receivables list:

`Ganhos sem plano`

Behavior:

- visible whenever there are pending won submissions without an active plan;
- display up to five items initially;
- each row shows traveler, trip, closed value, won date, and CTA `Criar plano`;
- if more than five exist, expose a `Ver todos` affordance that expands the
  remaining pending leads inline;
- search text filters both receivables and pending won submissions by traveler
  or trip;
- installment filters such as status and period do not hide the pending panel.

The main receivables list continues to show only installments from active plans.

## Error Handling

Use static, localized, actionable messages:

| Case | Message |
| --- | --- |
| Lead not found | `Lead não encontrado.` |
| Forbidden | `Você não tem permissão para alterar este lead.` |
| Missing closed value | `Este ganho não tem valor fechado registrado.` |
| Active plan exists | `Este lead já tem um plano de pagamento ativo.` |
| Invalid plan input | `Revise os dados do plano e tente novamente.` |
| Bulk out of revenue blocked | `Alguns leads têm planos ativos. Atualize esses leads individualmente.` |
| Generic failure | `Não foi possível salvar o plano. Tente novamente.` |

Raw database or exception messages must be logged server-side only.

## Validation And Security

- All server inputs use Zod.
- String schemas chain `.max()` before `.regex()` or `.url()` refinements.
- Payment method uses the existing enum values.
- URLs, if accepted, must allow only `http:` and `https:`.
- Server actions must not return `error.message`.
- Repositories scope reads/writes by agency as defense-in-depth; RLS remains the
  database backstop.
- The migration must be committed before applying it to any database.

## Testing Strategy

Use TDD for implementation.

Coverage targets:

- semantic helpers in `leads`;
- payment-plan form preview, validation, locked total, and submit payload;
- action/repository wrappers around `transition_to_won_with_payment_plan`;
- creating a plan for an already-won submission;
- blocking plan creation without `closed_value_cents`;
- rejecting duplicate active plans;
- archiving a plan and canceling pending installments while preserving paid
  installments;
- `/receivables` pending panel and search behavior;
- lead drawer active-plan, no-plan, and archived-history states;
- confirmation when leaving revenue status with an active plan;
- bulk transition blocked when selected revenue leads have active plans.

Verification before completion:

```bash
npm run lint
npm run test:coverage
npm run build
```

## Open Implementation Notes

- The exact UI composition in the lead drawer should reuse existing drawer and
  `Panel` structure instead of introducing a new surface family.
- If existing API payloads for `/api/submissions/[id]` do not include payment
  plan data, extend that endpoint or introduce a focused server/data seam. Avoid
  client-side direct Supabase queries in components.
- If creating the partial unique index requires first dropping a constraint with
  a generated name, inspect the current migration-generated constraint name and
  make the migration robust.
- Keep archived plans out of active receivables repository results by default.

## Definition Of Done

- `Ganho` can be saved with or without a payment plan.
- `Ganho + payment plan now` is atomic.
- Won leads without active plans are visible in the drawer and `/receivables`.
- Payment plans can be created later from both surfaces.
- Active plans are visible in the lead drawer with installment state.
- Archived plans remain visible as history in the lead drawer.
- Leaving revenue status archives the active plan after confirmation.
- Bulk transitions out of revenue status are blocked when active plans exist.
- `/receivables` excludes archived plans from the active list.
- Tests, lint, coverage, and build pass.
