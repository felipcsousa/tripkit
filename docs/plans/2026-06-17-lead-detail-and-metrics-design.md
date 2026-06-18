# Lead Detail + Status Extras + Metrics — Design

**Date:** 2026-06-17
**Branch:** `feat/lead-detail-and-metrics` (new worktree, based on `main`)
**Author:** TripKit team
**Status:** Approved

---

## 1. Objective

Refine the lead detail surface and the per-status transition flow, then surface the resulting structured data as first-class metrics on the dashboard and trip overview.

The product currently captures structured submissions but loses context the moment a lead moves through the pipeline. This feature captures that context (how the lead was contacted, what was quoted, why it was lost, what it closed at) and turns it into a measurable business signal.

It also fixes a visible bug in the lead drawer where custom field responses render raw field UUIDs (`069ccf93…`) instead of the field's human label.

---

## 2. Scope

### In scope

1. New JSONB column on `submission_status_history` to carry per-transition context.
2. Per-status Zod schemas (hard-coded, opinionated) in the `leads` domain.
3. Action update: `updateSubmissionStatusAction` accepts `metadata` and persists it.
4. API update: `/api/submissions/[id]` returns `formFields` so the drawer can resolve labels.
5. **Submissions drawer** — refined IA, sections as Panels, inline status expansion, history with metadata chips, copy-to-clipboard on contact data, WhatsApp as primary CTA.
6. **Dashboard metrics** — 3 cards (Pipeline, Receita, Conversão) + Perdas breakdown.
7. **Trip overview metrics** — Funnel + 3 cards (Receita, Pipeline orçado, Ticket médio) + linha de saúde (Booking confirmada, Canal top, Perda nº 1).
8. SQL view `submission_current_state` to power metric queries without per-call window functions.
9. `revalidateTag` strategy for the new metric surfaces.

### Out of scope

- Bulk transition with metadata (the row-level dropdown stays 1-click).
- Per-status field configurability (hard-coded in v1; revisit after real data).
- Trend time series, monthly comparisons, channel × conversion cross-trip.
- Public form, form builder, settings, dashboard CTA changes.
- `submission-row.tsx` row-level dropdown UX changes.
- Time-in-stage metrics (requires stage transition timestamps aggregation; can be derived from history later).
- Search across notes.

---

## 3. Context

### Current state

- `trip_submissions` has `status` (text), `notes` (text), `custom_field_values` (jsonb).
- `submission_status_history` records transitions (`from_status`, `to_status`, `changed_by_user_id`, `changed_at`) but no metadata.
- The lead drawer (`src/components/trips/submissions-drawer.tsx`) renders custom field responses using `k.slice(0, 8) + "…"` on the field key, leaking the first 8 chars of the field UUID as the label.
- The submissions list row (`src/components/trips/submission-row.tsx`) shows a kebab dropdown with "Mover para [status]" entries that call the action without metadata.
- The dashboard (`/dashboard`) renders the GroupsTable directly under the `PageHeader`. There are no metric cards.
- The trip overview (`/trips/[id]`) renders `TripSummary` + the active tab. There is no metrics section.

### Bug being fixed

`submissions-drawer.tsx:119` renders the custom field key truncated as the label. The drawer needs the form's `form_fields` definitions to map `custom_field_values[id] → label`. The fix ships in this PR via the API change.

---

## 4. Data model

### 4.1 New column

`supabase/migrations/20260617000000_add_status_transition_metadata.sql`:

```sql
alter table public.submission_status_history
  add column if not exists metadata jsonb;
```

`jsonb` rather than typed columns: the metadata shape varies per status (Fechado ≠ Perdido), the table is append-only, and the application layer validates per status. Future per-status schemas (or configurability) won't require schema migrations.

### 4.2 New view

`supabase/migrations/20260617000001_add_submission_current_state_view.sql`:

```sql
create or replace view public.submission_current_state
  with (security_invoker = on) as
select distinct on (s.id)
  s.id as submission_id,
  s.trip_group_id,
  t.agency_id,
  s.status,
  h.metadata,
  h.changed_at as last_transition_at
from public.trip_submissions s
join public.trip_groups t on t.id = s.trip_group_id
left join public.submission_status_history h
  on h.submission_id = s.id
order by s.id, h.changed_at desc;
```

`security_invoker = on` makes the view inherit RLS from the underlying tables; no separate policies needed. The view gives a submission's current status plus the metadata from its most recent transition. Metric queries read this view directly.

RLS implication: `trip_groups` and `trip_submissions` already have agency-scoped RLS. The view inherits it; no additional policies required.

### 4.3 RLS

No changes. The view inherits existing policies.

---

## 5. Domain layer

### 5.1 Per-status schemas

In `src/domains/leads/services/lead-pipeline.ts`, export a single source of truth:

```ts
import { z } from "zod"

export const STATUS_EXTRAS = {
  new:         z.object({}).strict(),
  contacted:   z.object({
    contact_method: z.enum(["whatsapp", "phone", "email", "in_person"]).optional(),
    notes: z.string().max(2000).optional(),
  }).strict(),
  negotiating: z.object({
    quoted_value_cents: z.number().int().nonnegative().optional(),
    notes: z.string().max(2000).optional(),
  }).strict(),
  won: z.object({
    closed_value_cents: z.number().int().nonnegative().optional(),
    booking_confirmed: z.boolean().optional(),
    notes: z.string().max(2000).optional(),
  }).strict(),
  lost: z.object({
    loss_reason: z.enum(["price", "date", "competitor", "no_response", "other"]).optional(),
    notes: z.string().max(2000).optional(),
  }).strict(),
} as const
```

Per-status rule (UI-level, not enforced by schema):

| Status | Recommended fields (marked visually) |
|---|---|
| `new` | — (no extras; 1-click transition) |
| `contacted` | — (both optional) |
| `negotiating` | — (both optional) |
| `won` | `closed_value_cents`, `booking_confirmed` |
| `lost` | `loss_reason` |

"Recommended" is a UI hint (helper text "Recomendado"); it does not block save. Empty values are accepted but excluded from averages (e.g., a `won` lead with no `closed_value_cents` is counted in counts but not in ticket médio).

Strings are bounded with `.max(2000)` before any other constraints. Zod `.strict()` rejects unknown keys — protects against client tampering.

Re-exported from `src/domains/leads/index.ts` as `STATUS_EXTRAS`.

### 5.2 Action update

`src/domains/leads/actions.ts`:

- `updateSubmissionStatusAction(submissionId, formData)` now reads `metadata` (JSON string) from `formData`, parses with `STATUS_EXTRAS[toStatus]`, and inserts the parsed object into `submission_status_history.metadata`.
- On Zod failure, throws a static localized error (e.g., `"Dados inválidos para a transição."`). Raw error is logged server-side only.
- After the history insert, calls `revalidateTag(\`metrics:agency:\${agencyId}\`)` and `revalidateTag(\`metrics:trip:\${tripId}\`)` before the existing `revalidatePath`.
- `bulkUpdateSubmissionStatusAction` does the same for the trip + agency once per batch.

`agencyId` is read from the joined `trip_groups.agency_id` (the action already reads `trip_group_id`).

### 5.3 New service: `src/domains/leads/services/metrics.ts`

Two pure services, server-only:

```ts
export interface AgencyMetrics {
  pipelineValueCents: number | null  // sum(quoted_value_cents) over status=negotiating
  revenueLast30dCents: number        // sum(closed_value_cents) over status=won AND last_transition_at > now-30d
  conversionRate: number | null      // won count / total in last 30d, null if total=0
  lossBreakdown: Array<{ reason: LossReason; count: number }>
  totalLeadsLast7d: number
}

export interface TripMetrics {
  funnel: Record<LeadStage, number>
  closedRevenueCents: number
  averageTicketCents: number | null
  pipelineQuotedCents: number
  bookingConfirmedRatio: { confirmed: number; total: number } | null
  topContactMethod: { method: ContactMethod; count: number } | null
  topLossReason: { reason: LossReason; count: number } | null
}
```

Implementation uses the `submission_current_state` view for current-status and last-transition data. `topContactMethod` requires a sub-query against the full history (first `to_status='contacted'` transition per submission); implemented as a separate small query or a second view `submission_first_contacted_method` if the query becomes expensive.

Wrapped with `unstable_cache` keyed by agency/trip id and tagged `metrics:agency:{id}` / `metrics:trip:{id}`. TTL 5 min as a safety net; primary invalidation is the `revalidateTag` calls in the action.

### 5.4 Field type labels

To render `contact_method` and `loss_reason` enums in PT-BR, export a `lossReasonLabel(reason: LossReason)` and `contactMethodLabel(method: ContactMethod)` from `lead-pipeline.ts` (alongside the existing `statusLabel`). Microcopy:

- `contact_method`: `whatsapp` → "WhatsApp", `phone` → "Telefone", `email` → "E-mail", `in_person` → "Pessoalmente"
- `loss_reason`: `price` → "Preço", `date` → "Data", `competitor` → "Concorrente", `no_response` → "Sem resposta", `other` → "Outro"

---

## 6. API

`src/app/api/submissions/[id]/route.ts` response shape becomes:

```ts
{
  submission: SubmissionWithTraveler,
  others: OtherSubmission[],
  history: StatusHistoryRow[],         // already includes metadata via the view
  formFields: Array<{                  // NEW
    id: string
    label: string
    type: FormFieldType
    options?: Array<{ value: string; label: string }>  // for single/multi choice
  }>
}
```

The drawer uses `formFields` to:

- Render `custom_field_values` with proper labels (fixes the UUID bug).
- For `single_choice` / `multi_choice` types, resolve the option `value` to its `label`.

`formFields` is fetched once per request via `selectFormFieldsByTripGroup(tripGroupId)` (already exists in `src/domains/trips/repositories/form-fields.ts`).

---

## 7. UI — Submissions drawer

### 7.1 Layout

Sections, top to bottom. Each section uses the `Panel` shape (`rounded-xl border border-border-subtle bg-card p-4`).

1. **Hero** — lead name (h1), current status pill, "manifestou em 17 de jun, 19:14". WhatsApp button as `default` (yellow) — primary action.
2. **Contato** — name, email, phone. Each row has a `ghost` icon button "copiar" on the right. Copy success → `showQuickSuccess("Copiado")`.
3. **Viagem** — mini card: trip name, status badge, "1 pessoa" (party_size), traveler notes if any.
4. **Respostas do formulário** (only if `custom_field_values` non-empty) — `<dl>` with `dt` in `text-muted-foreground` (label), `dd` in `text-foreground` (value). For `single_choice`/`multi_choice`, the value is the option's label, not the stored key. Empty values render "—".
5. **Mudar status** — horizontal row of pills (existing pattern, refined). Current pill is `border-primary bg-primary/10 font-medium` and `aria-pressed="true"` + `disabled`. Other pills are `outline` with full focus-visible ring.
6. **Histórico** (only if `history.length > 0`) — vertical timeline with a left rail. Each entry: dot, `from → to` (using `statusLabel`), date. If `metadata` exists, append chips:
   - `contacted`: `[WhatsApp]`, plus a 1-line snippet of `notes` (truncated to 80 chars).
   - `negotiating`: `[R$ 1.200]`, notes snippet.
   - `won`: `[R$ 1.200 · reserva confirmada]` (or `sem reserva`), notes snippet.
   - `lost`: `[Perdido · preço]`, notes snippet.
   - First entry (no `from_status`) shows the `submitted_at` and a creation label.
7. **Outras viagens** (only if `others.length > 0`) — list of links with trip name, status, submitted_at.

### 7.2 Section headers

`text-xs font-semibold uppercase tracking-wide text-muted-foreground` (existing pattern, with added `tracking-wide` for refinement).

### 7.3 Inline status expansion

Clicking a status pill:

- If the status is `new` (no extras) → call action immediately with `metadata = {}`, drawer stays open, status in hero updates, history entry appears.
- If the status has extras → the section expands a card **below the pill row** (pushed into the section, not a separate modal). The card animates in with `animate-in slide-in-from-top-2 fade-in` and contains:
  - Status heading: "Mudando para: {label}"
  - Fields, ordered: enums first, value fields next, notes last. Each field shows a helper `text-xs text-muted-foreground` line below the input. Recommended fields get a small "Recomendado" tag next to the label.
  - Footer: `Salvar` (`default` variant, full primary color) and `Cancelar` (`ghost`, left-aligned).
- `Salvar` calls `updateSubmissionStatusAction` with the parsed metadata. Loading state: button shows spinner, disables. Success: card collapses, status in hero + history update, drawer remains open, toast `showSuccess("Status atualizado")`. Error: toast `showError("Não foi possível atualizar o status")`, card stays open.
- `Cancelar` collapses the card without calling the action. No optimistic update.

The current status pill is always rendered as disabled (so users see what's set). Clicking it does nothing.

### 7.4 Copy buttons

Use a single `<CopyButton>` primitive (a `Button variant="ghost" size="icon"` wrapping `Copy` from `lucide-react`). On click: `navigator.clipboard.writeText(value)`, then `showQuickSuccess("Copiado")`. Falls back to a `document.execCommand` no-op if clipboard API is unavailable (browsers only).

### 7.5 Accessibility

- Drawer keeps its existing `Sheet` shell (uses `ResponsiveSurface` if available; otherwise `Sheet` mobile + `Sheet side="right"` desktop).
- Inline expansion uses an `aria-live="polite"` region to announce the new context to screen readers.
- Each field has an associated `<label>` (not just placeholder).
- Color is never the only signal: status pills carry text labels, and the recommended tag has a textual "Recomendado" suffix.

---

## 8. UI — Dashboard metrics

Position: a new section between `PageHeader` and `GroupsTable`. Section uses the `Panel` primitive.

### 8.1 Header

`<h2 className="text-[15px] font-semibold tracking-tight">Métricas</h2>` with helper `<p className="text-xs text-muted-foreground">Últimos 30 dias</p>`. Right-aligned: a (disabled for v1) `<Button variant="ghost" size="sm">Ver todas</Button>` — per the design system, no `href="#"`.

### 8.2 Metric cards

`src/components/metrics/MetricCard.tsx`:

- Wrapper: `rounded-xl border border-border bg-card p-5`.
- Label: `text-xs font-semibold uppercase tracking-wide text-muted-foreground`.
- Value: `text-2xl font-semibold tabular-nums text-foreground`. Numeric formatting via `@/lib/format` (already used for currency).
- Helper: `text-xs text-muted-foreground`, optional.

Three cards in a `grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4` row:

1. **Pipeline** — `R$ 18.400` (format with `formatCurrency` from `@/lib/format`). Helper: `"{N} em negociação"`. If 0, value shows `R$ 0` and helper shows `Nenhuma negociação aberta`.
2. **Receita** — `R$ 12.300`. Helper: `"este mês"`. If 0, helper shows `"Nenhuma venda confirmada"`.
3. **Conversão** — `31%` (integer). Helper: `"won / total"`. If `total=0`, value shows `—` and helper shows `"Sem leads no período"`.

### 8.3 Loss breakdown

`src/components/metrics/LossBreakdown.tsx`, placed in its own `Panel` below the cards:

- Each row: `Preço` · `8` · `42%` · horizontal bar with `width: percentage%`, `bg-destructive/30` fill on `bg-muted` track.
- Rows sorted by count desc.
- Empty state: `EmptyState` (no emoji) with title "Sem perdas registradas" and copy explaining that loss reasons appear here as the agency moves leads to "Perdido".

---

## 9. UI — Trip overview metrics

Position: between `TripSummary` and the active tab content on `/trips/[id]` (specifically on the Resumo tab).

### 9.1 Funnel

`src/components/metrics/FunnelChart.tsx`:

- Horizontal row of 5 stages, each a column: `12px gap`, label on top, count below, bar at the bottom with `width: (count / max_count) * 100%`, `bg-primary` fill on `bg-muted` track.
- Connecting lines between stages (using `border-t border-dashed`).
- Desktop: all 5 in a row. Mobile (`<md`): stack vertically, full-width bars.
- Empty state: `EmptyState` with title "Sem submissões nesta viagem" and primary CTA "Compartilhar formulário público" (link to the trip's public page).

### 9.2 Summary cards

Three cards in `grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4`:

1. **Receita** — `R$ 9.800`. Helper: `"{N} vendas"`.
2. **Pipeline orçado** — `R$ 8.400`. Helper: `"{N} em negociação"`.
3. **Ticket médio** — `R$ 1.960`. Helper: `"em vendas ganhas"`. Null if no won-with-value: shows `—`.

### 9.3 Health row

A `Panel` with three inline indicators, separated by vertical dividers:

- **Booking confirmada:** `4/5` (or `—` if no won).
- **Canal top:** `WhatsApp` with count (or `—`).
- **Perda nº 1:** `Preço` with count (or `—`).

Each indicator: `text-xs text-muted-foreground` label, `text-sm font-medium` value, inline.

---

## 10. Performance and caching

- `getAgencyMetrics` and `getTripMetrics` are server-only, called in server components.
- Wrapped with `unstable_cache`:
  - Tags: `metrics:agency:{agencyId}`, `metrics:trip:{tripId}`.
  - `revalidate: 300` (5 min) as a safety net.
- `updateSubmissionStatusAction` calls `revalidateTag(...)` for both relevant tags.
- `bulkUpdateSubmissionStatusAction` calls `revalidateTag(...)` once per batch.
- No SQL materialized view needed at v1 volumes; the `submission_current_state` view is simple enough.
- RLS inheritance via `security_invoker = on` means no policy work for the view.
- If `topContactMethod`'s sub-query becomes expensive (it does a per-submission `min(changed_at where to_status='contacted')`), promote it to a second view `submission_first_contacted_method` in a follow-up migration. Not in v1.

---

## 11. Testing strategy

### Unit tests (pure)

- `STATUS_EXTRAS` schemas: accepts valid payloads, rejects unknown keys (`strict`), enforces `.max(2000)` on notes, enforces nonneg ints on values.
- `lossReasonLabel` and `contactMethodLabel` cover all enum values.

### Service tests (mocked Supabase)

- `getAgencyMetrics`: aggregates correctly across the view; handles empty agency; handles `null` totals.
- `getTripMetrics`: funnel counts, average excludes nulls, top reason/method returns the mode.

### Action tests (mocked Supabase + auth)

- `updateSubmissionStatusAction` accepts valid metadata and inserts into history with metadata; rejects unknown keys with a static error; revalidates the right tags.
- `bulkUpdateSubmissionStatusAction` skips already-on-target rows and revalidates tags once.

### Component tests

- `SubmissionsDrawer` rendering with all 7 sections, history chips with metadata, copy buttons fire toast, status expansion opens card and Salvar calls the action.
- `MetricCard` renders label, value, helper; empty state paths (null values).
- `LossBreakdown` sorts and renders bars correctly; empty state.
- `FunnelChart` horizontal layout desktop, vertical mobile, empty state.

### A11y tests

- `SubmissionsDrawer`: focus traps, escape closes, `aria-live` on expansion.
- `MetricCard`, `LossBreakdown`, `FunnelChart`: each has appropriate roles/labels.

### API integration test

- `/api/submissions/[id]` returns `formFields` shape; drawer can resolve a custom field UUID to its label.

Coverage thresholds per `AGENTS.md`: `lines/statements/functions ≥ 75%`, `branches ≥ 70%`. The new domain services and components must not drop overall coverage.

---

## 12. Risks and open questions

1. **Existing data has no metadata.** Submissions with status transitions before this PR have `metadata = null` in history. The history renderer must handle null gracefully (no chip, just `from → to` + date). No backfill migration needed.
2. **`topContactMethod` query cost.** Single subquery with `min(changed_at)` is fine for v1; revisit if a trip has thousands of submissions.
3. **Drawer close on success.** The current action calls `onClose()` after a 1-click transition. We're changing this to keep the drawer open. Make sure the regression test catches it (the row dropdown still closes-via-redirect because it does `router.refresh()`, but the drawer needs to stay).
4. **"Recomendado" UX.** If too many leads skip recommended fields, the metrics are skewed downward. We document this in the metric helper text ("Receita este mês — exclui vendas sem valor registrado"). Not blocking.
5. **Currency formatting.** All money is in cents; UI uses `formatCurrency` from `@/lib/format`. The view returns cents, the service passes through, the card formats. No float anywhere.
6. **Re-validation of `GroupsTable`.** When the action runs, the trip overview page revalidates the layout, which already triggers `GroupsTable` to refresh. The new `revalidateTag` for metrics is additive.

---

## 13. Rollout

Single PR, branch `feat/lead-detail-and-metrics` → `main`. Migration runs before the deploy (the migration is forward-compatible: existing rows get `metadata = null`, which the renderer handles).

Order of changes in commits (atomic per AGENTS.md convention):

1. **chore: add status_transition_metadata column + submission_current_state view** — migration files only, plus repository helper for the view.
2. **feat(leads): STATUS_EXTRAS schemas + label maps** — pure domain code with unit tests.
3. **feat(leads): updateSubmissionStatusAction accepts metadata + revalidates metric tags** — service + action tests.
4. **feat(api): /api/submissions/[id] returns formFields** — fixes the UUID bug, integration test.
5. **feat(leads): metrics service** — `getAgencyMetrics` + `getTripMetrics` with service tests.
6. **feat(ui): MetricCard, LossBreakdown, FunnelChart primitives** — components + tests.
7. **feat(ui): dashboard metric section** — wire to `getAgencyMetrics`, render above `GroupsTable`.
8. **feat(ui): trip overview metric section** — wire to `getTripMetrics`, render in Resumo tab.
9. **feat(ui): submissions drawer refinement + inline status expansion** — biggest single commit. Includes the drawer IA, the expansion, the copy buttons, the history chips. All component tests.
10. **chore: AGENTS.md update if new patterns emerge** — only if needed.

After CI green: rebase, push, open PR against `main`. The `feat/agency-public-form-personalization` and `feat/form-builder-public-refinement` branches are out of scope and remain independent.
