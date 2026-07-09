# Design Critique Audit — Correction Plan

> **Cycle:** `design-critique-audit`  
> **Branch:** `felipcsousa/design-critique-audit`  
> **Date:** 2026-07-09  
> **Source of truth:** `docs/design.md` + AGENTS.md Authenticated App Composition  
> **Critique method:** Impeccable dual-agent (Assessment A design review + Assessment B detector/grep)  
> **Prior cycle:** `design-alignment-audit` (PR #51) shipped primitives, loading, NavTabs, ResponsiveSurface — residual drift remains on mid-surface routes.

## Goal

Close remaining design.md drift on the authenticated surface after PR #51: yellow scarcity leaks, mono rule gaps, lead-drawer AI-grammar eyebrows, directory cardwall, and Customer 360 cardwall — without touching domain logic, schema, env, public marketing, or Form Builder IA structure.

## Critique summary

| Route | Alignment 0–4 | Priority residual |
|-------|--------------:|-------------------|
| Shared chrome | 3.0 | Sidebar `bg-card` vs cream; brand yellow tiles |
| `/dashboard` | 3.5 | Checklist yellow wash; extra supporting eyebrows |
| `/trips` | 2.5 | Non-editorial header; bordered list card |
| `/trips/new` | 2.5 | No PageHeader; loading card mismatch |
| `/trips/[tripId]` resumo | 3.5 | Dual Publish yellow CTAs |
| `/trips/[tripId]/form` | 2.5 | No dotted canvas; expanded card vs hairline |
| `/trips/[tripId]/submissions` | 2.5 | Drawer eyebrow stack; Manrope hero |
| `/trips/[tripId]/settings` | 3.5 | Clean |
| `/travelers` | 2.0 | Mono fail; card table |
| `/travelers/[id]` | **1.5** | **Largest debt:** cardwall, yellow WA, non-mono |
| `/receivables` | 3.5 | Extra supporting eyebrows |
| `/settings/agency` | 2.5 | Loading double padding; non-editorial |
| redirects (`/grupos`, `/recebimentos`, `/configuracoes`) | N/A | No UI |

**Nielsen total (A):** ~28/40 (Good) — weakest on Consistency (2) and Aesthetic minimalism (2.5).

**Detector (B + parent CLI):** almost no classic AI slop rules; residual is design.md rule violations (yellow fills, mono gaps, eyebrows), not gradient/glass/side-stripe spam. One CLI hit: `border-accent-on-rounded` false-positive on `nav-tabs` underline.

**Already fixed by PR #51 (do not re-do):** MetricCard/TripHeader/TripTabs retired; ResponsiveSurface for form-builder + submissions drawer + template-picker; bulk bar `z-10`; loading.tsx on main pages; NavTabs ink active; flat product surfaces (no card shadows).

---

## Global fixes (shared primitives / cross-route)

These must land **before** route-specific polish that depends on them. File sets are **non-overlapping** so Wave 1 can parallelize.

### G1 — Yellow scarcity sweep (Passport Yellow = create only)

**Why:** design.md “Passport Yellow Rule” / “One Voice Rule”. Yellow on bars, washes, WhatsApp, and link text dilutes create CTAs.

| File | Change |
|------|--------|
| `src/components/metrics/funnel-chart.tsx` | Bar fill: ink/foreground or muted structural, **not** `bg-primary`. Counts: `font-mono`. |
| `src/components/ui/occupancy-bar.tsx` | Fill: non-yellow (ink or success-neutral structural). Values + `%`: `font-mono`. |
| `src/components/ui/progress.tsx` | Indicator: non-yellow default (or document as structural ink). |
| `src/components/ui/button.tsx` | `link` variant: ink/`text-foreground`, not `text-primary`. |
| `src/components/customers/whatsapp-button.tsx` (or equivalent) | Primary contact action → `variant="dark"` / outline, **not** yellow default. |
| `src/app/(app)/dashboard/_components/dashboard-checklist.tsx` | Active row: `bg-muted` / warm-muted, **not** `bg-primary/10`. |
| `src/components/leads/manual-lead-drawer.tsx` | Icon circle: warm-muted / foreground, not `bg-primary/10 text-primary`. |
| `src/app/(app)/receivables/_components/receivables-period-selector.tsx` | If still dead code: leave unused **or** active chip → ink active (FilterPill pattern), never yellow. |

**Out of scope for G1:** Brand mark tiles in sidebar/mobile (known exception — document only unless easy to demote). Capturing status badge policy (product decision; optional follow-up).

**Tests:** unit/a11y for occupancy/funnel colors; whatsapp button variant; checklist active class; no `bg-primary` on those non-CTA nodes.

### G2 — Mono rule outside heroes

**Why:** design.md “Mono Rule” — currency, counts, dates, phones are Geist Mono.

| File | Change |
|------|--------|
| `src/components/trips/trip-summary.tsx` | List/dashboard dates mono; any remaining non-mono counts. |
| `src/components/leads/lead-payment-plan-section.tsx` | All BRL + counts `font-mono`. |
| `src/components/payments/*` / `payment-plan-form.tsx` | Preview totals mono. |
| `src/app/(app)/receivables/_components/mark-as-paid-dialog.tsx` | Amount mono. |
| `src/components/leads/terminal-transition-confirmation-sheet.tsx` | Closed amount mono. |

**Customer mono** is owned by **R1** (same files as 360 layout).

**Tests:** assert `font-mono` on currency nodes in affected components.

### G3 — Lead drawer section language (eyebrow → section titles)

**Why:** design.md “one tracked eyebrow per logical section”; drawer currently stacks Contato / Respostas / Atividade as AI-grammar eyebrows.

| File | Change |
|------|--------|
| `src/components/trips/contact-section.tsx` | Replace tracked uppercase eyebrow with Manrope group label (`text-sm font-medium text-muted-foreground`) or Fraunces headline role if section earns voice. |
| `src/components/trips/submissions-drawer.tsx` | Same for “Respostas” heading. |
| `src/components/trips/activity-timeline.tsx` | Same for “Atividade”. |
| Lead drawer hero component | Person name → Fraunces headline; phone/relative times → mono where numeric. |

**Tests:** no `tracking-[0.2em]` uppercase in these section headers; hero name uses display font class.

### G4 — Chrome + directory list shell

**Why:** design.md hairline-not-cardwall; sidebar cream; lists currently `rounded-lg border bg-card`.

| File | Change |
|------|--------|
| `src/components/layouts/sidebar.tsx` | `bg-background` (cream), hairline border only if needed; keep yellow active indicator. |
| `src/views/trips/list/TripsList.tsx` | Drop outer card shell → flat/hairline table or list on cream. |
| `src/views/travelers/list/TravelersList.tsx` | Same pattern as trips. |
| `src/app/(app)/trips/page.tsx` | Prefer `PageHeader` `editorial` if product copy supports one weight (optional; at least consistent description mono count). |
| `src/app/(app)/travelers/page.tsx` | Same. |

**Tests:** list containers lack decorative card border wrapper; sidebar class regression.

---

## Route-specific fixes

### R1 — `/travelers/[id]` Customer 360 (depends G1 + G2)

**Score 1.5 — highest route debt.**

| Change | Files |
|--------|-------|
| Hairline sections instead of stacked Panel cardwall | `customer-detail-view.tsx`, identity, trips/submissions/payments panels |
| Mono on revenue, phone, KPIs | `customer-identity.tsx`, `customer-payments-panel.tsx`, `customer-summary.tsx` |
| WhatsApp already dark via G1 | verify sticky + header |
| Overdue insight → `InsightCallout` when problem | `customer-insight-banner.tsx` |
| Nested empty: real-voice, not dashed-card-in-panel | trip/submission empties |
| Optional one editorial weight (lifetime revenue or name) | header |

**Tests:** mono on identity/payments; no nested dashed empty inside panel where hairline section replaces; InsightCallout when overdue.

### R2 — Trip resumo dual yellow + dashboard residual (depends G1)

| Change | Files |
|--------|-------|
| Single Publish CTA on draft (header **or** body, not both yellow) | `trip-editorial-header.tsx`, `trip-summary-tab.tsx` |
| Share public link: outline/dark, not second yellow create | `trip-summary-tab.tsx` |
| Supporting-stat eyebrows on dashboard/receivables: demote extra labels to Manrope group (keep **one** hero eyebrow via HeroMetric) | `dashboard-hero-metric.tsx`, `receivables-hero.tsx` |

### R3 — `/trips/new` + form builder surface polish

| Change | Files |
|--------|-------|
| Use `PageHeader` (or editorial H1) | `trips/new/page.tsx` |
| Loading mirrors flat form (no card shell) | `trips/new/loading.tsx` |
| Form canvas: warm dotted bg per Form Builder IA | `FormBuilderCanvas.tsx` |
| Expanded field card vs collapsed hairline: tighten (keep editable affordance, reduce cardwall feel) | `form-builder-field-card.tsx` |
| Optional: SSR skeleton shape-accurate | `FormBuilderTab.tsx` |

**Do not** regress Form Builder locked IA (rail, fixed fields, single expanded, drag, debounced save).

### R4 — Loading / settings fidelity (low risk)

| Change | Files |
|--------|-------|
| Editorial title skeletons ≈ `text-5xl` height | `dashboard/loading.tsx`, `receivables/loading.tsx` |
| Agency loading: no double page padding | `settings/agency/loading.tsx` |
| Trips loading: mobile card stack if product shows mobile cards | `trips/loading.tsx` |

### Explicit non-goals

- Domain/schema/actions/RLS/env.
- Public form / marketing / blog.
- Full redesign of capturing yellow status badge (product policy).
- Migrating every confirm Sheet to ResponsiveSurface (optional later; not blocking design rules).
- Dead code delete of `OverviewTab` / period selector unless touched in same file set (safe delete OK).

---

## Execution order (DAG)

```
Wave 1 (parallel, same workspace, disjoint files):
  G1 yellow scarcity
  G2 mono (non-customer)
  G3 lead drawer titles
  G4 sidebar + directory lists

Wave 2 (after Wave 1):
  R1 Customer 360          deps: [G1, G2]
  R2 trip dual-CTA + heroes deps: [G1]
  R3 trips/new + form polish (independent of R1/R2; can parallel with them)
  R4 loading fidelity       (independent; can parallel)

Wave 3:
  Verify: lint + targeted tests + optional full test:coverage
```

**Same-workspace rule:** one agent per task; no two agents edit the same file. Wave 2 tasks use disjoint file sets (R1 customers*, R2 trip header/summary/heroes, R3 form-builder + trips/new, R4 loading files only).

## Commit policy

- Conventional prefixes; one logical change per commit preferred per task.
- Atomic: do not mix G1 yellow with R1 layout in one commit.
- Tests first where behavior contracts are clear (TDD for mono/yellow class contracts).

## Verification

Per task: focused Vitest for touched modules.  
After Wave 2: `npm run lint` + `npm run test` (or `test:coverage` if time).  
No `console.log`; no domain changes.
