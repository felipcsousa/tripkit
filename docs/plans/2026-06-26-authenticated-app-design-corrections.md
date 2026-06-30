# Authenticated App Design Corrections Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Raise the authenticated TripKit UI from a visually inconsistent, static dashboard to a calmer, more consistent, operationally useful product surface without adding unnecessary motion or architectural debt.

**Architecture:** This is a design-system and composition cleanup first. The first cycles should reuse locked primitives (`Panel`, `EmptyState`, `Button`, `Badge`, `TripSummary`) and avoid new dependencies. Motion remains a later, narrow enhancement after structure, contrast, terminology, and dashboard state composition are corrected.

**Tech Stack:** Next.js App Router, React 19, TypeScript, Tailwind v4, Base UI/shadcn primitives, lucide-react, Vitest/Testing Library. Do not install `motion` in the initial implementation.

---

## Source Documents

- Design system source of truth: `docs/design.md`
- Original audit: `docs/design-audit-correction-plan.md`
- Motion spec: `docs/design-motion-spec.md`
- Thermonuclear review decision: **NEEDS RESTRUCTURING**

## Design Read

TripKit is a B2B SaaS for Brazilian travel agents. The target feeling is **warm-minimal, confident, operational, and quietly polished**. It should feel closer to Linear/Stripe Dashboard/Attio restraint than consumer-app delight.

Recommended motion intensity remains **4/10**, but motion is not Sprint 1 work. First make the interface consistent, legible, and structurally clean.

## Non-Negotiables

- Do not add `motion` or `framer-motion` in Sprint 1-4.
- Do not rename routes, directories, domain types, APIs, or database concepts for the `Submissões` → `Interessados` copy change.
- Do not change `Panel` global surfaces unless `docs/design.md` is deliberately updated in the same task.
- Do not introduce dashboard `hasData` conditionals scattered across child components.
- Do not remove useful trip facts from the overview right rail; add status/progress above compact facts instead.
- Do not add product behavior like "Tipo de viagem" in this design-correction cycle.

## Verification Commands

Run these after each completed sprint:

```bash
npm run lint
npm run test
```

Run before declaring the full plan complete:

```bash
npm run test:coverage
npm run build
```

---

## Sprint 1: Systemic Correctness, No New Dependencies

### Task 1: Fix Contrast Tokens

**Files:**
- Modify: `src/app/globals.css`
- Test: existing visual/unit coverage only unless token tests exist

**Step 1: Inspect token definitions**

Open `src/app/globals.css` and locate `--text-muted`, `--muted-foreground`, and any duplicated light/dark token blocks.

**Step 2: Update light-mode muted text tokens**

Change light-mode values only unless dark mode has an obvious equivalent issue:

```css
--muted-foreground: #525252;
--text-muted: #666666;
```

Expected result:
- `--text-muted` reaches WCAG AA on `#FCFAF4`.
- `--muted-foreground` gains clearer contrast without making helper text feel primary.

**Step 3: Verify no hard-coded old values remain**

Search for `#737373` and `#5F5F5F`. If they only remain in dark-mode or unrelated contexts, leave them. If they duplicate light tokens, update consistently.

**Step 4: Run checks**

Run: `npm run lint`

Expected: PASS.

---

### Task 2: Normalize Badge Shape Scale

**Files:**
- Modify: `src/components/ui/badge.tsx`
- Reference: `docs/design.md:34-57`

**Step 1: Locate Badge base classes**

Find the `badgeVariants` base string.

**Step 2: Replace unsupported radius**

Change:

```tsx
"rounded-4xl ..."
```

to:

```tsx
"rounded-full ..."
```

**Step 3: Run targeted checks**

Run: `npm run lint`

Expected: PASS.

---

### Task 3: Copy-Only Terminology Change to “Interessados”

**Files:**
- Modify: `src/app/(app)/trips/[tripId]/layout.tsx`
- Modify: files under `src/views/trips/manage/submissions/`
- Do not rename: routes, folders, component names, domain functions, database fields

**Step 1: Find visible strings only**

Search for user-facing copy:

- `Submissões`
- `Leads`
- `lead`
- `Adicionar lead`
- `Nenhum lead`

**Step 2: Update visible labels**

Use these mappings:

```text
Submissões -> Interessados
Leads -> Interessados
Adicionar lead -> Adicionar interessado
Nenhum lead cadastrado. -> Nenhum interessado cadastrado.
Buscar por nome ou email... -> Buscar interessado por nome ou email...
```

Keep technical strings when they refer to form submissions internally.

**Step 3: Update tests that assert visible copy**

If tests fail because they expect old labels, update assertions only. Do not rename test files or implementation types.

**Step 4: Run checks**

Run: `npm run test -- --runInBand`

If the test runner does not support `--runInBand`, run `npm run test`.

Expected: PASS.

---

### Task 4: Normalize Obvious Shape Drift in Trip Manage Screens

**Files:**
- Modify: `src/views/trips/manage/overview/OverviewTab.tsx`
- Modify: `src/views/trips/manage/settings/*` if present
- Modify: `src/views/trips/manage/submissions/*`
- Reference: `docs/design.md`

**Step 1: Identify unsupported radii in product UI**

Search in the files above for:

```text
rounded-md
rounded-lg
rounded-3xl
rounded-4xl
```

Expected rules:
- Controls: `rounded-lg`
- Nested cards/list rows: `rounded-xl`
- Top-level shells/panels: `rounded-2xl`
- Pills/badges/avatars: `rounded-full`

**Step 2: Replace hand-rolled top-level surfaces with `Panel` where possible**

Prefer:

```tsx
<Panel title="Métricas">...</Panel>
```

over repeated:

```tsx
<section className="rounded-lg border bg-card ...">...</section>
```

Only keep hand-rolled surfaces when they are simple nested rows/cards and map them to `rounded-xl`.

**Step 3: Keep behavior unchanged**

Do not change data loading, route structure, actions, or product copy beyond Task 3.

**Step 4: Run checks**

Run: `npm run lint`

Expected: PASS.

---

## Sprint 2: Dashboard Structure Without Spaghetti

### Task 5: Extract Dashboard Composition Boundaries

**Files:**
- Modify: `src/app/(app)/dashboard/page.tsx`
- Create if needed: `src/app/(app)/dashboard/_components/dashboard-empty-state.tsx`
- Create if needed: `src/app/(app)/dashboard/_components/dashboard-active-content.tsx`

**Architecture:** The page should decide between two clear compositions. It should not sprinkle empty-state conditionals through every dashboard child.

**Step 1: Write a small classification helper inside the dashboard page or colocated component file**

Use a direct predicate, not a generic state machine:

```ts
function isFirstRunDashboard(data: Awaited<ReturnType<typeof loadDashboardData>>) {
  return (
    data.trips.length === 0 &&
    data.metrics.newInterestedCount === 0 &&
    data.metrics.monthlyRevenueCents === 0
  );
}
```

Adjust field names to the real `loadDashboardData()` return shape.

**Step 2: Extract `DashboardEmptyState`**

Use existing primitives:

```tsx
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
```

Expected composition:
- One primary guidance surface
- One CTA: `Criar viagem`
- No repeated `Perdas`, `Pipeline`, `Recebimentos` empty panels on first-run accounts

**Step 3: Extract `DashboardActiveContent` only if `page.tsx` becomes harder to scan**

Keep it boring:

```tsx
function DashboardActiveContent({ data }: { data: DashboardData }) {
  return (
    <>
      <MetricCards ... />
      <AdvancedMetrics ... />
      ...
    </>
  );
}
```

Do not add a new abstraction if the page remains short and readable.

**Step 4: Ensure PageHeader CTA ownership is correct**

If the empty state owns `Criar viagem`, render `PageHeader` with `hidePrimaryAction`.

**Step 5: Run checks**

Run: `npm run test`

Expected: PASS.

---

### Task 6: Align Dashboard KPI Typography

**Files:**
- Modify: dashboard metric components, likely under `src/components/dashboard/` or `src/app/(app)/dashboard/_components/`
- Reference: existing `MetricCard` if present

**Step 1: Find all dashboard metric card components**

Search for:

```text
Novos interessados
Follow-ups pendentes
Clientes fechados
Recebimentos no mês
```

**Step 2: Apply typography consistently**

Use:

```tsx
<p className="text-xs font-medium uppercase tracking-wider text-text-muted">...</p>
<p className="text-3xl font-semibold tracking-tight tabular-nums text-foreground">...</p>
```

For BRL values, preserve existing formatting helpers.

**Step 3: Avoid animated counters**

Do not add `AnimatedNumber` yet. Static improved hierarchy is the intended Sprint 2 fix.

**Step 4: Run checks**

Run: `npm run lint`

Expected: PASS.

---

### Task 7: Normalize Dashboard Grid Rhythm

**Files:**
- Modify: `src/app/(app)/dashboard/page.tsx`
- Modify: dashboard child components only if required

**Step 1: Keep top KPIs as responsive 2/4 grid**

Expected:

```tsx
className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
```

**Step 2: Normalize lower dashboard grids**

Prefer stable `lg:grid-cols-3` rhythm:

```tsx
<div className="grid gap-6 lg:grid-cols-3">
  <Panel className="lg:col-span-2" ... />
  <Panel ... />
</div>
```

**Step 3: Do not globally change spacing tokens yet**

Prefer local page spacing:

```tsx
<div className="space-y-6 md:space-y-8">
```

over changing `--space-section` and affecting unknown screens.

**Step 4: Run checks**

Run: `npm run lint`

Expected: PASS.

---

## Sprint 3: Trip Detail Clarity

### Task 8: Rename Tab Label “Configurações” to “Detalhes” Copy-Only

**Files:**
- Modify: `src/app/(app)/trips/[tripId]/layout.tsx`

**Step 1: Change visible tab label only**

Change:

```text
Configurações
```

to:

```text
Detalhes
```

Keep route segment `/settings` and file paths unchanged.

**Step 2: Run checks**

Run: `npm run test`

Expected: PASS.

---

### Task 9: Improve Trip Overview Right Rail Without Removing Facts

**Files:**
- Modify: `src/views/trips/manage/overview/OverviewTab.tsx`

**Step 1: Preserve compact trip facts**

Keep visible:
- Destino
- Ida
- Volta
- Vagas
- Valor por pessoa
- Slug/public link if currently shown

**Step 2: Add status/progress above facts**

Use existing components where possible:
- `TripStatusBadge`
- progress bar if existing `Progress` primitive fits
- copy link button if already available

Suggested structure:

```tsx
<Panel title="Status da viagem">
  <TripStatusBadge status={trip.status} />
  <Progress value={occupancyPercentage} />
  <p className="text-sm text-muted-foreground">{filled}/{total} vagas preenchidas</p>
</Panel>

<Panel title="Dados principais">
  ...compact facts...
</Panel>
```

If two panels make the rail visually heavy, use one `Panel` with two internal sections separated by `border-t border-border-subtle`.

**Step 3: Run checks**

Run: `npm run lint`

Expected: PASS.

---

### Task 10: Stabilize Trip Header Actions Without Fake Affordances

**Files:**
- Modify: likely `src/components/trips/trip-header.tsx` or component used by `src/app/(app)/trips/[tripId]/layout.tsx`

**Step 1: Inspect current status action branching**

Find how draft/capturing actions are rendered.

**Step 2: Only show `Copiar link` if the public link is valid for the current status**

Do not add "Copiar link" for drafts if copying a draft link creates a broken or misleading public experience.

**Step 3: Keep one primary action per context**

Draft:
- Primary: `Publicar`
- Secondary only if valid: `Ver formulário` or `Copiar link`

Capturing:
- Primary should remain the most business-relevant action
- Secondary actions should be `outline` or `ghost`

**Step 4: Run checks**

Run: `npm run lint`

Expected: PASS.

---

## Sprint 4: CSS-Only Interaction Polish

### Task 11: Add Tactile Button Press Feedback

**Files:**
- Modify: `src/components/ui/button.tsx`
- Reference: `docs/design-motion-spec.md`

**Step 1: Update Button base classes**

Add `active:scale-[0.98]` alongside the existing active translate.

Expected base interaction:

```tsx
"... transition-all active:not-aria-[haspopup]:translate-y-px active:not-aria-[haspopup]:scale-[0.98] ..."
```

**Step 2: Ensure menu/dropdown triggers are not visually broken**

The current class excludes `aria-haspopup` for translate. Apply the same exclusion to scale.

**Step 3: Run checks**

Run: `npm run lint`

Expected: PASS.

---

### Task 12: Improve Row Hover Token

**Files:**
- Modify: `src/app/globals.css`
- Modify only if needed: `src/components/trips/trip-summary.tsx`

**Step 1: Update row hover token**

Change light mode:

```css
--row-hover: #FFF8E1;
```

**Step 2: Ensure row components transition color**

If missing, add:

```tsx
transition-colors duration-150
```

to interactive trip rows only.

**Step 3: Run checks**

Run: `npm run lint`

Expected: PASS.

---

### Task 13: Improve Focus Ring Systemically Only If Needed

**Files:**
- Modify: `src/components/ui/button.tsx`
- Modify: `docs/design.md` only if the focus contract changes

**Step 1: Audit current focus visibility**

Keyboard-tab through:
- sidebar links
- dashboard CTA
- trip rows
- tabs
- form fields

**Step 2: If Button ring is too subtle, change Button only**

Prefer:

```tsx
focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background
```

Do not change all components unless audited.

**Step 3: Update `docs/design.md` if the Button focus contract changes**

Keep docs and implementation aligned.

**Step 4: Run checks**

Run: `npm run lint`

Expected: PASS.

---

## Sprint 5: Motion Reassessment Gate

### Task 14: Decide Whether `motion` Is Still Needed

**Files:**
- Read: `docs/design-motion-spec.md`
- Read: updated dashboard and trip detail files
- Do not modify code unless the decision is to proceed

**Step 1: Reassess after Sprints 1-4**

Ask:
- Is the dashboard still perceived as static after composition cleanup?
- Are users missing feedback for data changes?
- Does CSS-only polish satisfy the 4/10 motion target?

**Step 2: If yes, choose only one JS-motion pilot**

Allowed pilots:
- KPI number counters for top dashboard metrics
- active tab indicator with a client `TripTabs` component

Do not implement both in the same PR.

**Step 3: If no, document the decision**

Update `docs/design-motion-spec.md` with a short note that `motion` remains deferred.

---

## Explicitly Deferred Work

These are intentionally out of scope for this plan:

- Installing `motion` by default
- Animated number counters
- Stagger reveal wrappers around server-rendered dashboard content
- Spring sheets/drawers
- Page transitions
- New `Tipo de viagem` field
- Route/file/domain renames for “Interessados”
- Global `Panel` background changes
- Dark mode implementation

---

## Final Verification

After all included tasks are complete:

```bash
npm run lint
npm run test:coverage
npm run build
```

Expected:
- All commands pass.
- No new dependency added unless Sprint 5 explicitly approved it.
- `docs/design.md` matches any changed primitive contract.
- Authenticated UI uses locked primitives and shape scale consistently.
- Dashboard first-run state no longer renders a stack of empty panels.
- Terminology visible to users says “Interessados” without route/domain churn.

---

## Suggested Commit Grouping

1. `fix: improve authenticated design tokens`
2. `refactor: normalize authenticated surface shapes`
3. `refactor: simplify dashboard first-run state`
4. `chore: align trip terminology copy`
5. `refactor: clarify trip overview details`
6. `chore: polish authenticated interactions`
