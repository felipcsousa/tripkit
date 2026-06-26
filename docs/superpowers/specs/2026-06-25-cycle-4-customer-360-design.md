# Cycle 4 — Customer 360 + Coverage Hardening

**Date:** 2026-06-25
**Status:** Locked (specialists converged)
**Branch:** `feat/cycle-4-pending` (worktree at `.worktrees/feat-pending-decision`)
**PR strategy:** Single PR, 2 atomic commits

---

## 1. Scope (single sentence)

Ship the read-only Customer 360 detail page at `/clientes/[id]` (Identidade, Viagens, Submissões, Pagamentos) and harden coverage on `trips/services/trip-groups.ts`, `payments/repositories/payment-installments.ts`, `trips/services/{public-form,form-fields}.ts`, plus the `runAction` migration in `leads/actions.ts`.

## 2. Out of scope (cycle 5+)

- Notes feature (schema migration + editor + RLS)
- Per-agency WhatsApp message templates
- Edit customer form
- Customer-level overdue/dunning workflow (consumes Customer 360 data)
- Payments MVP-2/3 (per-trip + per-lead payment breakdown)
- Mobile `useIsMobile` for v1 of this page (pure CSS grid suffices)

## 3. Hardening commit (commit 1)

**Test files:**
- `src/domains/trips/services/__tests__/trip-groups.test.ts` — extend existing `tripGroupStatusLabel` test; cover slug-collision retry (throw on first 23505, succeed on retry, throw `slug_collision` after 5 attempts), all 5 lifecycle transitions (`publishTripGroup`/`closeTripGroup`/`reopenTripGroup`/`unpublishTripGroup`/`softDeleteTrip`), `getTripGroupForAgency` 3 reasons (`not_found`, `cross_agency`, `closed`), `listTripGroups` cursor passthrough.
- `src/domains/payments/repositories/__tests__/payment-installments.test.ts` — cover `selectInstallmentsForAgency` filter shape (status→`effective_status`, `tripGroupId`→`payment_plans.trip_group_id`, dateFrom/dateTo→`due_date` gte/lte, agency scope) and `order("due_date")` contract; `updateInstallmentAsPaid` read+update path; cross-agency 404 path; missing-amount `PaymentNotFoundError`.
- `src/domains/trips/services/__tests__/public-form.test.ts` — `getPublicFormBundle` cache miss/hit reuse; null when trip missing.
- `src/domains/trips/services/__tests__/form-fields.test.ts` — add/edit/archive/reinstate/reorder services with `tripGroupId` revalidate.

**Refactors:**
- Migrate `submitPublicInterestAction`, `updateSubmissionStatusAction`, `bulkUpdateSubmissionStatusAction` in `src/domains/leads/actions.ts` to `runAction` (only `createManualLeadAction` already does).
- Keep `src/domains/payments/actions.ts` on its explicit try/catch (4 distinct error classes map to 4 distinct localized strings; `runAction`'s `AgencyRoleError`-only branch would collapse them); drop the local `ActionResult<T>` alias by re-exporting it from `@/domains/_shared/action-result` and re-importing `isActionError`. Keep `PaymentUnauthenticatedError`/`PaymentForbiddenError`/`PaymentNotFoundError`/`PaymentValidationError` as service-layer boundary types.
- Adopt `invalidateSubmissionAffectedPaths` in `updateSubmissionStatusAction` and `bulkUpdateSubmissionStatusAction`; replace the raw `revalidatePath` call in `payInstallment` (already half-done there).

**DoD (commit 1):**
- `npm run lint` ✅
- `npm run test:coverage` ✅ (lines/functions/statements ≥ 75%, branches ≥ 70%)
- `npm run build` ✅
- No schema, env var, generated type, RLS, microcopy, or design changes
- `trips/services/trip-groups.ts` exits at ≥75% lines (currently 1.61%)
- `payments/repositories/payment-installments.ts` exits at ≥75% lines

## 4. Customer 360 commit (commit 2)

### 4.1 Data layer

**New repository functions:**
- `src/domains/leads/repositories/submissions.ts`: `selectSubmissionsForTraveler(agencyId, travelerId, options?: { limit?: number })` — returns full `SubmissionWithTraveler` shape; hard `.limit(opts.limit ?? 50)`; agency-scope via `trip_groups!inner(agency_id)`.
- `src/domains/payments/repositories/payment-installments.ts`: `selectInstallmentsForTraveler(agencyId, travelerId, options?: { limit?: number })` — mirrors agency-scoped query, default limit 50.
- RLS is the backstop; `agencyId` is defense-in-depth.

**New pure service:** `src/domains/travelers/services/customer-detail.ts` exports `loadCustomerFullDetail(agencyId, travelerId, today: Date): Promise<CustomerDetail360 | null>`. Returns `null` when the traveler doesn't belong to the agency (so the route can call `notFound()`). Composes `selectTravelerById` (existing) + the two new repo functions.

### 4.2 Cache

- New tags in `src/domains/_shared/cache-tags.ts`: `traveler:${travelerId}:submissions`, `traveler:${travelerId}:installments`.
- New helper: `invalidateTravelerAffectedTags(travelerId)`.
- Wrap new repo functions with `unstable_cache` keyed on `[agencyId, travelerId]` + tag.
- Writes (`payInstallment`, `updateSubmissionStatusAction`, `bulkUpdateSubmissionStatusAction`, `submitPublicInterestAction`, `createManualLeadAction`) call `invalidateTravelerAffectedTags(travelerId)` in addition to existing path invalidations.

### 4.3 Schemas (Zod at adapter boundary, not domain hot paths)

- `src/domains/leads/schemas/submission.ts`: `SubmissionListItemSchema` (id, tripGroupId, tripName, tripSlug, status, partySize, submittedAt, source). Strings `.max()` chained before any `.regex()`.
- `src/domains/payments/schemas/installment.ts`: `InstallmentListItemSchema` (id, tripGroupId, tripName, paymentPlanId, position, dueDate, amountCents, effectiveStatus, currency, paidAmountCents nullable, paidAt nullable). Same `.max()` discipline.
- Repository functions keep current typed return (`ReceivableView[]` / `SubmissionWithTraveler[]`); schema parsing happens at the adapter boundary so the domain layer stays free of Zod in hot paths.

### 4.4 View-model

**File:** `src/components/customers/customer-detail-adapters.ts`
**Exports:** `toCustomerDetailViewModel(args)` and `CustomerDetail360ViewModel` type.
**Mirrors:** `src/components/trips/trip-summary-adapters.ts` pattern.
**Contract:**
```ts
type CustomerDetail360ViewModel = {
  customer: CustomerView;
  stats: {
    submissionsCount: number;
    wonCount: number;
    lifetimeRevenueCents: number;
    pendingInstallmentsCount: number;
    overdueInstallmentsCount: number;
    lastActivityAt: string | null;
  };
  recentSubmissions: SubmissionListItem[];   // top 5 by submitted_at DESC
  upcomingInstallments: InstallmentListItem[]; // unpaid, top 5 by due_date ASC
};
```

### 4.5 Route + page + boundaries

- `src/app/(app)/clientes/[id]/page.tsx` (server) — calls `loadCustomerFullDetail`; renders `<CustomerDetailView model={...} />`; calls `notFound()` when service returns null.
- `src/app/(app)/clientes/[id]/loading.tsx` — `<CustomerDetailSkeleton />`.
- `src/app/(app)/clientes/[id]/error.tsx` — per-segment boundary; logs only `error.digest` in production.
- `src/app/(app)/clientes/[id]/not-found.tsx` — `<EmptyState>` with "Cliente não encontrado" + back link to `/clientes`.

### 4.6 Visual component (locked primitives only)

**File:** `src/components/customers/customer-detail-view.tsx` (server-compatible)

**Layout:**
- Desktop: `lg:grid-cols-5` shell (mirrors `dashboard/page.tsx:78`).
  - Left column (`lg:col-span-2`): `<CustomerIdentity>` only.
  - Right column (`lg:col-span-3`): `<CustomerTripsPanel>` → `<CustomerSubmissionsPanel>` → `<CustomerPaymentsPanel>` stacked.
- Mobile: single column top-to-bottom Identidade → Viagens → Submissões → Pagamentos.
- No Notes card (out of scope).

**PageHeader changes (widening):**
- `src/components/layouts/page-header.tsx`: `title?: ReactNode` (was `string`), `description?: ReactNode` (was `string`). Backward-compatible — every existing call site still passes a string.
- Customer 360 `<h1>` = `customer.fullName`; `CustomerStatusBadge` renders inline with the h1 via `items-baseline gap-2` wrapper.

**Action cluster:**
- Primary: `Button` `default` variant, `MessageCircle` icon, WhatsApp deep link (hard-coded `"Olá {firstName}, aqui é da agência."`).
- Secondary: Email + Call as `outline` Buttons.

**Mobile sticky CTA (`< md`):**
- `sticky bottom-16 ... bg-background/95 ... backdrop-blur` WhatsApp `Button` (default) above `BottomNavigation`, mirroring `FormBuilderTab.tsx:241`.
- Main content reserves `pb-32` on mobile (bottom nav `h-16` + sticky CTA + safe-area inset).
- Desktop: inline WhatsApp button stays inside `<CustomerIdentity>`.

**Panels:**
- `<CustomerTripsPanel>` — `Panel` + counter `text-xs tabular-nums` ("1 viagem" / "3 viagens"); trip rows reuse `<TripSummary variant="list-row" />` on desktop, `variant="mobile-card"` on mobile, fed via a new adapter in `src/components/trips/trip-summary-adapters.ts` (or customer-scoped adapter next to the panel). Submission rows beneath each trip header use a `SubmissionStatusBadge` (NOT `CustomerStatusBadge` — different lifecycle model: Novo / Contactado / Em negociação / Fechado / Perdido from existing `lead-pipeline.ts`).
- `<CustomerSubmissionsPanel>` — `Panel` + counter; submissions grouped by trip (trip name + dates as section header; submissions as `CustomerSummary`-style rows beneath); deep link to `/trips/[tripId]/submissions?submission=<id>` (single source of truth for submission management).
- `<CustomerPaymentsPanel>` — `Panel` with `PanelActionLink` to `/receivables?traveler=<id>`. Header shows 3 KPI chips (A receber / Em atraso / Recebido, in cents). Lead with "Próxima parcela" card (date + amount + status chip). If any installment `overdue`, render destructive chip pinned to panel header. Desktop: last 3–5 installments expanded for context. Mobile: collapsed behind "Ver histórico" disclosure.

**Empty states (all use `<EmptyState>`, lucide icons, no emoji):**
- Viagens: `Plane` — "Nenhuma viagem ainda. Quando o cliente se inscrever em uma viagem, aparece aqui."
- Submissões: `Send` — "Esse cliente ainda não tem submissões."
- Pagamentos: `Wallet` — "Esse cliente ainda não tem pagamentos."

**Panel counters (PT-BR singular/plural):** "1 viagem" / "3 viagens", etc.

### 4.7 CustomerIdentity refactor (in this commit)

- Migrate hand-rolled bordered buttons (`inline-flex min-h-11 ... rounded-md border`) at `src/components/customers/customer-identity.tsx:1-72` to `<Button variant="outline">` and `<Button variant="default">` for WhatsApp. Same role, respects design tokens, gets focus-visible ring.
- Sanitize `customer.phone` (strip non-digits) before composing `wa.me` URL; pre-encode message template.
- Missing phone: hide Phone and WhatsApp CTAs; do not show "Sem telefone cadastrado" warning.

### 4.8 Skeleton

- New `src/components/customers/customer-detail-skeleton.tsx` colocated next to `customer-list-skeleton.tsx`.
- Layout parity: PageHeader skeleton → `lg:grid-cols-5` shell → identity card skeleton → 3 stacked panel skeletons → mobile-only sticky CTA bar skeleton.
- Same blocks/grid/radii as the real layout (per AGENTS.md).

### 4.9 WhatsApp URL hardening

- Strip non-digits from `customer.phone` at runtime before composing `wa.me/<phone>?text=<encoded>`.
- `encodeURIComponent` for the message template.
- AGENTS.md URL rule (`.url().refine()`) only applies to schema-stored URLs; runtime is fine.

### 4.10 Tests for Customer 360

- `src/components/customers/customer-detail-adapters.test.ts` (mirrors `trip-summary-adapters.test.ts`).
- `src/domains/travelers/services/__tests__/customer-detail.test.ts` — `loadCustomerFullDetail` service (cross-agency → null, happy path composes the three queries, sort + limit semantics).
- `src/components/customers/__tests__/customer-detail-skeleton.test.tsx` — skeleton shape matches real layout.
- `src/components/customers/__tests__/customer-detail.a11y.test.tsx` — ARIA + focus + screen reader labels for the interactive sections (deep links to trip + payments panel action link).
- `src/components/customers/__tests__/customer-identity.test.tsx` (or a11y.test.tsx) for the new `Button` migration.

### 4.11 DoD (commit 2)

- `npm run lint` ✅
- `npm run test:coverage` ✅ (lines/functions/statements ≥ 75%, branches ≥ 70%)
- `npm run build` ✅
- Customer 360 service exits at ≥75% lines
- New visual components have dedicated `.test.tsx` and `.a11y.test.tsx`
- No new domain barrel exports; new types stay in adapters/schemas files
- `travelers/index.ts` stays lean

## 5. Architectural notes (no change)

- `CustomerDetailView` (existing `{ customer }` shape) is untouched; the directory row adapter contract doesn't change.
- No new tables, no migrations, no RLS changes, no new env vars, no microcopy changes outside the new empty states, no new design tokens.

## 6. Open questions resolved at spec time

1. **Viagens — show lost leads?** Yes (all submissions; lost is critical for re-engagement).
2. **Notes in scope?** No (cycle 5).
3. **Payments overdue prominent?** Yes (destructive chip + "Próxima parcela" lead).
4. **Submissions grouped by trip?** Yes (preserves narrative).
5. **Route drift `/recebimentos` vs `/receivables`?** Out of scope for cycle 4; remains an open housekeeping item for a future cycle.
6. **Hardening scope (which actions, which tests)?** Locked in §3.
7. **PR split?** Single PR, 2 atomic commits, commit 1 must leave coverage green before commit 2.
8. **`useIsMobile` for v1?** No — pure CSS grid with `lg:order-*` suffices.
9. **`payments/actions.ts` to `runAction`?** No — keep explicit try/catch to preserve 4 distinct localized error strings.
