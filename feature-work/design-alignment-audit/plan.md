# Design Alignment Audit Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

## Goal

Bring the entire authenticated surface into compliance with `docs/design.md`
(yellow scarcity, mono rule, Panel usage, hairline sections, one eyebrow per
screen, flat surfaces), consolidate the input/tab/metric/header primitives,
introduce `ResponsiveSurface` as a deep module, fix the bulk-action-bar
z-index, and tighten `loading.tsx` fidelity on the five audited pages — all
in one PR with six atomic commits and TDD discipline, with zero blast radius
outside the authenticated surface (no domain logic, no schema, no env, no
public marketing, no Form Builder IA).

## Architecture

- **Slice 1** enforces the four core visual rules on primitives that ship
  with locked contracts (`TripSummary`, `Panel`, `HeroMetric`) and writes
  the regression tests that lock those contracts in place. `MetricCard`
  is **not** touched here — it would be throwaway work because the
  component is retired in Slice 3 (see the "MetricCard plan" callout at
  the top of the slice). The mono/value/surface assertions that would
  have lived on `MetricCard` move to the merged `OverviewTab` test in
  Task 3.2.
- **Slice 2** brings `loading.tsx` fidelity up to par by mirroring each
  page's `page.tsx` content block-by-block on `dashboard`, `trips`,
  `trips/new`, `trips/[tripId]`, and `receivables`, then locks each
  skeleton via a `data-skeleton="block"` attribute and a sibling
  `.test.tsx`. **`loading.tsx` wraps only `page.tsx`** (per Next.js
  Suspense boundary semantics — see `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/loading.md`),
  so a skeleton must mirror the content that `page.tsx` renders, not the
  layout's chrome (`TripEditorialHeader`, `NavTabs`) that lives outside
  the Suspense boundary. The page-level tests do **not** assert
  `data-skeleton` parity — only the `loading.tsx` tests do.
- **Slice 3** retires the dead/duplicate code paths
  (`OverviewSections`/`OverviewNextSteps`/`OverviewMetrics`, `MetricCard`,
  `TripHeader`, `TripTabs`) and migrates the call sites in
  `OverviewTab.tsx` plus the single call site in `trips/[tripId]/layout.tsx`
  onto the canonical primitives (`Panel`, `HeroMetric`,
  `TripEditorialHeader`, `NavTabs`). The `NavTabs` migration is
  preceded by Task 3.4 (a pre-existing drift fix that realigns
  `NavTabs` to `docs/design.md` §5 Navigation > Tabs — see that task
  for the rationale).
- **Slice 4** promotes `ResponsiveSurface` to a deep module under
  `src/components/ui/responsive-surface.tsx`, routes the form-builder's
  `FieldAddDrawer`/`FormBuilderEditSheet` and the messaging
  `template-picker` through it, fixes the bulk-action-bar z-index from
  `z-30` → `z-10`, and verifies (does not change) 44×44 touch
  targets on filter pills and bulk-bar buttons — the surfaces are
  already compliant at planning time (see Task 4.7), so the
  substantive work is the regression tests that lock that
  compliance.
- **Slice 5** reduces repeated uppercase tracked eyebrows to the documented
  maximum (one per logical section, or none), converts the dropped ones to
  Fraunces Headline role, preserves the four locked Fraunces roles (page
  H1, section H2 in editorial tabs, hero-metric context lines,
  `InsightCallout` headlines), and adds a small docs tweak to make the
  one-eyebrow rule executable as a lint rule later.
- **Slice 6** is the final guardrail: `npm run lint`,
  `npm run test:coverage`, `npm run build`, optional dogfood report, and
  the cycle journal.

## Tech Stack

- Next.js App Router (loading.tsx / layout.tsx / page.tsx conventions per
  `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/loading.md`,
  `…/layout.md`, `…/page.md`).
- shadcn/ui base, Tailwind utility classes, design tokens in
  `src/index.css` (no new tokens, no new typography roles, no new
  shape tokens).
- Vitest + Testing Library (per `AGENTS.md` "Testing Guidelines") with
  `data-testid` / `data-skeleton` contracts.
- TanStack Query (no domain changes — only verified to keep passing).
- Existing primitives: `Panel`, `HeroMetric`, `PageHeader`, `Input`,
  `Sheet`, `Button`, `FilterPill`, `Skeleton`, `NavTabs`,
  `TripEditorialHeader`, `TripSummary`, `EmptyState`, `InsightCallout`.
- Existing hooks: `useIsMobile` (`src/hooks/use-is-mobile.ts`), used only
  by `ResponsiveSurface` for surface routing.
- No new dependencies.

## Worktree, branch, baseline

- Worktree path: `/Users/felipesousa/Projetos/tripkit/.worktrees/design-alignment-audit`
- Branch: `feat/design-alignment-audit`
- Baseline: `npm run test` ⇒ **227 test files / 1776 tests passed** on
  the cycle branch.
- Local docs to consult before each task: `docs/design.md`,
  `docs/design-motion-spec.md`, `AGENTS.md` "Authenticated App
  Composition" + "Mobile UX" + "Skeletons and Loading States" +
  "Documentation Lifecycle".

## Subagent execution notes

- **One implementer per task.** Tasks are scoped so that the file set,
  expected outcome, and TDD red→green steps are unambiguous. A separate
  reviewer subagent runs `code-review` after each task group
  (slices 1+2, then slices 3+4, then slices 5+6).
- **No parallel subagents inside a task.** Each task is a linear
  red→green→refactor cycle to avoid test-pollution from shared module
  state.
- **A reviewer subagent may dispatch slice 3's three deletions in parallel
  (MetricCard, TripHeader, TripTabs are independent file sets) once the
  migration call sites are committed.** Each deletion commit must carry
  its own `rg` safety check recorded in `work.md`.

## Slice 1 — Core visual rules + primitive tests

> **`MetricCard` plan.** The earlier draft of Slice 1 proposed a
> `MetricCard` migration (adding a `surface: "default" | "recede"`
> prop, applying `font-mono tabular-nums` to the value, and
> recede-tone classes). That task was **removed before execution**
> because `MetricCard` is retired in Slice 3
> (`src/components/metrics/metric-card.tsx` deleted in Task 3.2).
> Adding the migration here would be throwaway work — every
> consumer is moved to inline tiles (Task 3.1) or removed before
> the same cycle ends. Instead, `MetricCard` keeps its current
> shape (no `accent`, no `surface`, no yellow — the component
> never used any of those tokens; the audit's references to an
> `accent: "primary"` prop are drift that pre-dates the current
> implementation), and the regression assertions that would have
> lived on `MetricCard` (value in mono + tabular-nums; no
> `bg-primary` on surfaces) move to the merged `OverviewTab` test
> in Task 3.2.

### Task 1.1 — Mono rule on `TripSummary`

**Files to modify:**

- `src/components/trips/trip-summary.tsx` — currency, count, percentage,
  date, ID, and phone must render in Geist Mono. Concretely:
  - `DashboardRow` (lines 23–70): the interested count (line 48–51),
    filled/total (line 54–60), and revenue (line 62–66) currently use
    `font-semibold tabular-nums` (not `font-mono`). Wrap the value spans
    in `font-mono`; keep the labels in Manrope.
  - `ListRow` (lines 72–108): the total spots cell (line 96–98) and the
    price cell (line 99–105) use `tabular-nums` only; add `font-mono` to
    the value spans.
  - `MobileCard` (lines 110–135): date span (line 127–129) — wrap the
    formatted date in `<span className="font-mono">`.

**Files to modify (test):**

- `src/components/trips/__tests__/trip-summary.test.tsx` — extend the
  existing tests (already covers `dashboard-row` and `list-row`, 218
  lines total) with assertions that each numeric/date value sits inside
  an element with both `font-mono` and `tabular-nums`. Use
  `screen.getByText("R$ 2.000,00")` and walk up to the closest
  `font-mono` ancestor, or query by `data-testid="trip-summary-value"`
  on the wrapper. Decide the `data-testid` strategy in this task and
  use the same approach in Task 1.2.

**TDD steps:**

1. Add the mono assertion to the `dashboard-row` describe first; run
   `npm run test -- trip-summary` — expect red.
2. Update `DashboardRow` to wrap each value in a `<span className="font-mono tabular-nums">`.
   Repeat for `ListRow` and `MobileCard`.
3. Run full `trip-summary.test.tsx` — expect green.

**Verification commands and expected outcomes:**

- `npm run test -- src/components/trips/__tests__/trip-summary.test.tsx`
  ⇒ all green.
- `rg -n 'tabular-nums' src/components/trips/trip-summary.tsx` returns
  exactly the value wrappers (no naked occurrences on labels).

**Intended commit:**

`feat(ui): enforce mono rule on TripSummary`

### Task 1.2 — Lock `Panel` and `HeroMetric` visual contracts

**Files to create (test):**

- `src/components/ui/__tests__/panel.test.tsx` — assert:
  - Panel does not render any `shadow-*` class on its outer wrapper
    (`shadow-sm`, `shadow-md`, `shadow-lg`, etc.) — the Flat-By-Default
    rule (`docs/design.md` §4).
  - the contained-surface header separator is `border-b
    border-border-subtle`. **`border-border-hairline` is reserved for
    editorial content sections** (per `docs/design.md` §6 Do's
    "reserve `border-t border-border-hairline` for content sections
    only"). `Panel`'s header must not drift to `-hairline`.
  - `Panel` with no `title`/`counter`/`action`/`description` renders no
    `<header>`. (The `flush` behavior assertion that was in earlier
    drafts is **removed** — the current `flush` semantics in
    `panel.tsx` remove `md:px-6` from the wrapper **and** `md:px-0`
    from the header and body, which is non-trivial to assert
    precisely; tracking the precise padding in a test couples the
    test to the implementation. If the auditor later wants a flush
    assertion, it goes in a follow-up cycle.)

- `src/components/ui/__tests__/hero-metric.test.tsx` — assert:
  - the value renders inside an element with both `font-mono` and
    `tabular-nums` (mono rule per `docs/design.md` §3);
  - the eyebrow uses the locked label class
    (`text-[10px] font-semibold uppercase tracking-[0.2em]
    text-muted-foreground`);
  - the muted state applies `text-muted-foreground` on the value
    container when `muted === true`.

**Files to modify (primitive — one-line patch folded into the test
commit):**

- `src/components/ui/hero-metric.tsx` — the value spans at lines
  37–39 currently carry `font-mono` only. Add `tabular-nums` to the
  value span class so the mono rule is complete
  (`HeroMetric`'s design.md §5 "Hero Metric" entry: "fluid
  `text-7xl md:text-8xl`, `tracking-[-0.04em]`" — the mono+tracking
  combo is what makes the digit columns stable when two metrics
  appear on the same row). This is a one-line, single-character
  addition per span; folded into the test commit so the regression
  is colocated with the assertion that catches drift.

**Files to create (primitives):**

None required.

**TDD steps:**

1. Write `panel.test.tsx`. Run `npm run test -- panel.test.tsx` —
   expect **green** on first run (the primitive already conforms).
2. Write `hero-metric.test.tsx`. Run `npm run test -- hero-metric.test.tsx` —
   expect **red** on the `tabular-nums` assertion (the value spans
   today carry `font-mono` only).
3. Patch `hero-metric.tsx`: add `tabular-nums` to the value span
   classes. Re-run — expect green.
4. Run the full test suite — expect green.

**Verification commands and expected outcomes:**

- `npm run test -- src/components/ui/__tests__/panel.test.tsx src/components/ui/__tests__/hero-metric.test.tsx`
  ⇒ all green.
- `git show --stat HEAD` on the `HeroMetric` commit shows exactly one
  source-file edit (`src/components/ui/hero-metric.tsx`) plus the
  new test file. No opportunistic cleanups.

**Intended commits:**

- `test(ui): lock Panel visual-rule contract`
- `test(ui): lock HeroMetric contract + tabular-nums alignment`

### Definition of done for slice 1

- `npm run lint` clean.
- `npm run test` clean (227+ files / 1776+ tests, all green).
- Visual scan on `/dashboard`, `/trips`, `/trips/[id]` shows no second
  yellow element and no Manrope currency.
- `MetricCard` is unchanged (the audit's references to an `accent` prop
  are pre-implementation drift; the cycle retires `MetricCard` in
  Slice 3 without ever shipping a `surface` prop).

## Slice 2 — Loading.tsx fidelity

### Task 2.1 — `Skeleton` `data-skeleton` attribute

**Files to modify:**

- `src/components/ui/skeleton.tsx` — keep the existing component
  interface, but accept an optional `data-skeleton` prop that
  defaults to `"block"`. The attribute is consumed by the slice-2
  skeleton tests (Tasks 2.2–2.6) to count blocks inside a
  `loading.tsx` tree. **The attribute is NOT added to live
  `page.tsx` files** — loading-time parity (and any future parity
  lint rule) is implemented later, not in this cycle.

**Files to create (test):**

- `src/components/ui/__tests__/skeleton.test.tsx` — assert the
  `Skeleton` defaults `data-skeleton` to `"block"` and that callers
  can override it (e.g., pass `data-skeleton="callout"` to a
  wrapper inside `dashboard/loading.tsx`).

**TDD steps:**

1. Write the test (defaults to `"block"`). Run — expect red.
2. Add the prop to `Skeleton`. Run — expect green.

**Intended commit:** `feat(ui): add data-skeleton contract to Skeleton`

### Task 2.2 — Align `dashboard/loading.tsx` to real layout

**Files to modify:**

- `src/app/(app)/dashboard/loading.tsx` — currently 40 lines, renders a
  flat shimmer that does not mirror `dashboard/page.tsx` +
  `_components/dashboard-active-content.tsx`. Replace with a block
  layout matching the real page:
  - PageHeader block (line 7–16 already approximates this).
  - Hero metric block (eyebrow + large mono number skeleton + Fraunces
    italic line skeleton).
  - Four-up `grid-cols-1 sm:grid-cols-2 lg:grid-cols-4` of metric tiles
    (currently lines 19–30).
  - `InsightCallout` skeleton when `wonWithoutPlanCount > 0` (the
    page renders it conditionally — the skeleton always renders the
    block; the test tolerates ±1).
  - Two `Panel` blocks: `Próximos passos` and `Distribuição de leads`,
    then a receivables preview (currently lines 33–37).
  - Use `data-skeleton="block"` on every Skeleton via the prop in
    Task 2.1.

**Files to create (test):**

- `src/app/(app)/dashboard/__tests__/loading.test.tsx` — render
  `DashboardLoading` and assert the block counts match the real page
  within ±1 block per logical section (header, hero, metric tiles,
  callout optional, panels). Also assert every Skeleton has
  `data-skeleton="block"`.

**Verification commands and expected outcomes:**

- `npm run test -- src/app/\(app\)/dashboard/__tests__/loading.test.tsx`
  ⇒ green.
- `npm run build` — clean.

**Intended commit:** `feat(app): align dashboard loading skeleton to real layout`

### Task 2.3 — Align `trips/loading.tsx` to real layout

**Files to modify:**

- `src/app/(app)/trips/loading.tsx` — already 35 lines. Replace the
  single bordered card with three real-layout blocks: PageHeader
  block, search/filter row skeleton (one row of input chips), and three
  `TripSummary list-row` skeletons in a container matching
  `list-row` (avatar + name + dates + status + totals + price).

**Files to create (test):**

- `src/app/(app)/trips/__tests__/loading.test.tsx` — assert three row
  skeletons in the list block.

**Intended commit:** `feat(app): align trips list loading skeleton`

### Task 2.4 — Align `trips/new/loading.tsx` to real layout

**Files to modify:**

- `src/app/(app)/trips/new/loading.tsx` — already 33 lines. Mirror the
  `CreateTripForm`: back link, header block (H1 + description), form
  container with 6 field rows (label + control skeleton), and the
  two-button footer.

**Files to create (test):**

- `src/app/(app)/trips/new/__tests__/loading.test.tsx` — assert 6 field
  rows in the form block and a 2-button footer.

**Intended commit:** `feat(app): align trips/new loading skeleton`

### Task 2.5 — Align `trips/[tripId]/loading.tsx` to page.tsx content

> **Critical Note (caught by the plan review).** `loading.tsx` is
> rendered inside a `<Suspense>` boundary that wraps **`page.tsx`
> only**, not the segment's `layout.tsx`
> (`node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/loading.md`).
> In `trips/[tripId]`, `layout.tsx` renders `TripEditorialHeader`
> + `NavTabs` + `{children}`. Those live **outside** the Suspense
> boundary, so they render immediately and are **not** part of what
> `loading.tsx` mirrors. `loading.tsx` mirrors only what `page.tsx`
> renders, which on the Overview route is the `<TripSummaryTab>`
> component (a series of `<section>` blocks: hero/ocupação,
> distribution rows, actions + Status Panel). Mirroring
> `TripEditorialHeader` / `NavTabs` here is wrong — they do not
> appear in `loading.tsx`, and asserting their presence in the
> test would couple the test to the wrong layout. The earlier
> draft of this task listed them; that was a categorization error
> caught during plan review and is reverted here.

**Files to modify:**

- `src/app/(app)/trips/[tripId]/loading.tsx` — currently 13 lines
  with two flat Skeletons. Replace with block-shaped skeletons that
  mirror the three `<section>` blocks of `TripSummaryTab`
  (see `src/app/(app)/trips/[tripId]/_components/trip-summary-tab.tsx`):
  1. **Hero/ocupação block** (`border-t border-border-hairline py-8
     md:grid-cols-[1.3fr_1fr]`):
     - eyebrow skeleton (`h-3 w-20`),
     - value skeleton (`h-20 w-56`) — represents the
       `text-8xl` mono `slotsFilled/totalSpots` row,
     - context/InsightCallout skeletons on the side column
       (single `h-32 w-full rounded-md` when callouts would render;
       the real page renders the `InsightCallout` only when
       `perdidosCount > 0`, so the skeleton always emits the block
       and the test uses `±1` tolerance — same compromise as
       Task 2.2).
  2. **Distribution block** (`border-t border-border-hairline py-8`):
     - section title skeleton (`h-6 w-56`),
     - five row skeletons matching the `distribution` rows
       (5 = `LEAD_STAGES.length`; render each as `h-9 w-full`).
  3. **Actions + Status block** (`grid-cols-1 ... md:grid-cols-[1fr_320px]`):
     - left column: action button row skeletons (two `h-11 w-44
       rounded-lg` skeletons — only one button renders when the
       trip is draft; the skeleton always renders two and the test
       tolerates `1..2`),
     - right column: `Panel` skeleton (`h-48 rounded-2xl`,
       approximating the Sticky Status panel).

  Use `data-skeleton="block"` on every `Skeleton` via the Task 2.1
  prop. **No `TripEditorialHeader` skeleton and no tab-row skeleton
  appear in this file.** Those live in `layout.tsx`; they are
  visible to the user without waiting for `loading.tsx`.

**Files to create (test):**

- `src/app/(app)/trips/[tripId]/__tests__/loading.test.tsx` —
  render `TripsDetailLoading` and assert:
  - the `data-skeleton="block"` attribute is present on every
    rendered `Skeleton`,
  - the distribution block renders **5** row skeletons,
  - the right-rail `Panel` skeleton is present once,
  - **the test does NOT assert the presence of any
    `TripEditorialHeader` skeleton or any tab-row
    skeleton** (asserting on them would couple the test to the
    wrong layer of the route and would fail the moment a header
    field is added).
  - no shadow classes (`shadow-*`) appear on any rendered
    skeleton — keeps the Flat-By-Default invariant at skeleton
    time too.

**Verification commands and expected outcomes:**

- `npm run test -- src/app/\(app\)/trips/\[tripId\]/__tests__/loading.test.tsx`
  ⇒ green.
- `rg -n 'TripEditorialHeader|trip-tabs|NavTabs' src/app/\(app\)/trips/\[tripId\]/loading.tsx`
  ⇒ zero hits.
- `npm run build` — clean (the `loading.tsx` types still align with
  `page.tsx`'s render graph).

**Intended commit:** `feat(app): align trips/[tripId] loading skeleton to page.tsx`

### Task 2.6 — Align `receivables/loading.tsx` to `page.tsx`

**Files to modify:**

- `src/app/(app)/receivables/loading.tsx` — currently 13 lines and
  delegates to `ReceivablesSkeleton`
  (`src/app/(app)/receivables/_components/receivables-skeleton.tsx`).
  Replace the bare `h-7 w-40` and `h-4 w-72` with a proper PageHeader
  block matching `receivables/page.tsx` (title + description), then
  render `ReceivablesSkeleton` unchanged — it already shapes three
  hero metric tiles, four mobile card placeholders, and five desktop
  row blocks, which mirrors the existing
  `src/app/(app)/receivables/page.tsx` composition. Confirm
  `ReceivablesSkeleton` uses `data-skeleton="block"` (the prop from
  Task 2.1) on every `Skeleton`.

**Files to create (test):**

- `src/app/(app)/receivables/__tests__/loading.test.tsx` — assert the
  PageHeader block, three hero tiles, four mobile placeholders, and
  five desktop row skeletons are present. Every `Skeleton` has
  `data-skeleton="block"`.

**Intended commit:** `feat(app): align receivables loading skeleton`

### Definition of done for slice 2

- `npm run test` clean.
- Skeleton block count matches the `page.tsx` content of each route
  within ±1 block at every breakpoint (md and lg) on all five routes.
  The skeleton test locks the **loading structure** itself
  (block counts, `data-skeleton="block"` attribute on every
  `Skeleton`); real `page.tsx` files are **not** modified to assert
  parity — any "real layout ↔ loading parity" claim is satisfied by
  visually verifying on a slow-network throttle during dogfood, not
  by adding `data-skeleton` attributes to the live pages.
- `npm run build` clean (loading.tsx compiles against the same types
  as the page it mirrors).

## Slice 3 — Cleanup and consolidation

> **Mandatory pre-flight before each deletion** in this slice. The agent
> runs the ripgrep command shown below. If any consumer is found that is
> not in the planned call-site list, the agent **stops the deletion**,
> leaves the file in place, and records the consumer in
> `feature-work/design-alignment-audit/work.md` as a "dead-code candidate
> deferred" note. The PR description references this note.

```bash
rg -l "MetricCard|OverviewNextSteps|OverviewMetrics|TripHeader\b|TripTabs\b" \
  src app
```

### Task 3.1 — Merge `OverviewTab` and `OverviewSections`

**Files to delete:**

- `src/views/trips/manage/overview/OverviewSections.tsx` (88 lines).
- `src/views/trips/manage/overview/__tests__/overview-sections.test.tsx`
  if it exists (verify with `ls src/views/trips/manage/overview/__tests__`).

**Files to modify:**

- `src/views/trips/manage/overview/OverviewTab.tsx` — absorb
  `OverviewNextSteps` and `OverviewMetrics` inline. The new file:
  - keeps the `Panel flush bodyClassName="px-5 py-4 md:px-0"` for the
    distribution `Panel`;
  - replaces the 3 `MetricCard` usages in `OverviewMetrics` with a row
    of three inline tiles that match the locked visual contract: each
    tile is a `Panel`-free container with an eyebrow (`text-[10px]
    font-semibold uppercase tracking-[0.2em] text-muted-foreground`),
    a mono value (`font-mono tabular-nums`), and a helper line. The
    tile's surface tone is `bg-muted/30 border border-border-hairline`
    (the recede tone — surfaces that recede from `bg-card`, per
    `docs/design.md` §2 "Warm Muted" + §4 "Tonal layering"). The
    implementation defines one local `MetricTile` component inside
    `OverviewTab.tsx` and renders it for all five metric-tile
    occurrences; it must not duplicate the same tile markup five
    times. The pattern is reused for the two "Canal top" / "Perda nº
    1" tiles that already live inside the inner `Panel`;
  - keeps the right rail (`<Panel title="Status da viagem">`) unchanged.

**Files to modify (test):**

- `src/views/trips/manage/overview/__tests__/overview-tab.test.tsx` —
  re-target the existing tests (if any) onto the merged file. Confirm
  any previous `OverviewNextSteps`/`OverviewMetrics` test references are
  removed in the same commit.

**Verification commands and expected outcomes:**

- `rg -w "OverviewNextSteps|OverviewMetrics" src/ app/` returns zero
  matches.
- `npm run test -- src/views/trips/manage/overview/` clean.
- `npm run lint` clean.

**Intended commit:** `refactor(overview): merge OverviewTab and OverviewSections into one file`

### Task 3.2 — Retire `MetricCard`

**Files to delete:**

- `src/components/metrics/metric-card.tsx`.
- `src/components/metrics/__tests__/metric-card.test.tsx`.

> **`src/components/metrics/` is NOT emptied.** The directory
> contains three component files at planning time:
> `metric-card.tsx`, `funnel-chart.tsx`, and `loss-breakdown.tsx`
> (each with its own test). Only `metric-card.tsx` and its test are
> retired here. `funnel-chart.tsx` and `loss-breakdown.tsx` are
> **out of scope** for this cycle — they have no canonical
> superseder and the cycle's scope is locked to "yellow scarcity,
> mono rule, Panel usage, hairline sections, one eyebrow per
> screen, flat surfaces" plus the listed retirements. If they
> have drift to fix (e.g., yellow scarcity on bar fills,
> `bg-primary` on the funnel chart's progress bar at line 39),
> that goes in a follow-up cycle with its own plan. The PR body
> must not claim that the directory was emptied.

**Files to modify:**

- All `MetricCard` call sites, after Task 3.1, are zero (OverviewTab
  no longer imports it). Verify with ripgrep before deletion:
  `rg -l "MetricCard" src/ app/` ⇒ zero hits.

**Files to create (regression coverage):**

- The new local `MetricTile` pattern used in Task 3.1 is the new
  canonical pattern. Add a colocated regression assertion in
  `src/views/trips/manage/overview/__tests__/overview-tab.test.tsx` that
  the rendered tiles include `font-mono tabular-nums` on values and
  no `bg-primary` on surfaces. (These are the assertions that would
  have lived on `MetricCard` in Slice 1 — they move here to live on
  the surviving pattern in `OverviewTab`.)

**Safety check:** run `rg -l "MetricCard" src/ app/` and confirm zero
hits before deleting.

**Intended commit:** `refactor(metrics): retire MetricCard in favor of inline tiles`

### Task 3.3 — Retire `TripHeader`

**Files to delete:**

- `src/components/trips/trip-header.tsx`.
- `src/components/trips/__tests__/trip-header.test.tsx`.

**Files to verify (no edits expected):**

- `rg -w "TripHeader" src/ app/` must return only the test file and
  the component itself (which are deleted together). No other
  consumer exists. Verified at planning time on 2026-07-08.

**Safety check:** ripgrep, then delete.

**Verification commands and expected outcomes:**

- `rg -w "TripHeader" src/ app/` returns zero after the commit.
- `npm run test -- src/components/trips/__tests__/trip-summary.test.tsx src/app/\(app\)/trips/\[tripId\]/__tests__/`
  clean — confirms `TripEditorialHeader` still satisfies the layout
  contract that the old test used to lock.

**Intended commit:** `refactor(trips): retire TripHeader in favor of TripEditorialHeader`

### Task 3.4 — Realign `NavTabs` active state to `docs/design.md`

> **Pre-existing drift fix (caught by plan review).** The shared
> `NavTabs` primitive at `src/components/ui/nav-tabs.tsx` paints
> the active tab's border with `border-primary` and the sliding
> indicator with `bg-primary` (lines 58, 66, 70). The locked design
> in `docs/design.md` §5 Navigation > Tabs specifies
> "underline-style active state (`border-b-2 border-foreground
> font-semibold`)". The active *filter pills* in §5 Chips
> (`border-border bg-card` at rest, `bg-foreground text-background`
> when active) use the **ink/foreground** token pair, not the
> primary/yellow token pair, precisely because tabs and chips are
> navigation chrome (not creation CTAs), and yellow is reserved for
> "the single primary CTA on any screen" (§2). The same drift exists
> in `docs/design-motion-spec.md` under Trip Detail implementation
> hints, where the Tabs row still says the active underline uses
> `bg-primary`; Task 3.4 reconciles that canonical motion spec to
> the foreground underline (`bg-foreground`) as well. Before
> `trips/[tripId]/layout.tsx` migrates from `TripTabs` (which uses
> `border-foreground`) onto `NavTabs`, the primitive must be
> realigned — otherwise the merge would *worsen* the surface by
> introducing yellow on chrome that was previously ink. The earliest
> draft of this task was to delete `TripTabs`; that superseder is
> fine, but it depends on this drift fix happening first so the
> migration does not push `border-primary` into `layout.tsx`.

**Files to modify:**

- `docs/design-motion-spec.md` — update the Trip Detail "Tabs"
  implementation hint from active underline `bg-primary` to a
  foreground underline (`bg-foreground`), matching `docs/design.md`
  §5 Navigation > Tabs (`border-b-2 border-foreground
  font-semibold`).

- `src/components/ui/nav-tabs.tsx` — three class-string changes:
  1. active tab border: `border-primary` → `border-foreground`
     (line 58).
  2. reduced-motion indicator: `bg-primary` → `bg-foreground` on
     the inline `<span>` (line 66).
  3. motion indicator: `bg-primary` → `bg-foreground` on the
     `<motion.span>` (line 70).

  All three changes are unconditional — there is no design reason
  to ever paint the active-tab indicator with the yellow token.
  The `text-foreground` class on the active tab (line 58) is
  unchanged.

**Files to modify (test):**

- `src/components/ui/__tests__/nav-tabs.test.tsx` — extend the
  existing 49-line test file (already covers anchor count,
  `aria-current="page"`, the `aria-label` propagation, and the
  `exact` semantics) with two assertions:
  1. the active tab's class string includes `border-foreground`
     and does **not** include `border-primary`;
  2. the active indicator's class string includes
     `bg-foreground` and does **not** include `bg-primary`
     (asserted on the rendered motion span or, when
     `prefers-reduced-motion` is on, on the bare `<span>`).

  Use `screen.getByRole("link", { name: "Segundo" })` (already the
  test's "active item" idiom) for the border check; locate the
  sibling indicator via a `data-testid="nav-tabs-indicator"` data
  attribute added to the active indicator in `nav-tabs.tsx` for
  the purpose of this test.

**TDD steps:**

1. Read `nav-tabs.test.tsx` and `nav-tabs.tsx`.
2. Add the two assertions. Run `npm run test --
   src/components/ui/__tests__/nav-tabs.test.tsx` — expect red on
   both: `border-primary` and `bg-primary` are still present.
3. Patch `nav-tabs.tsx` (three class-string swaps + add
   `data-testid="nav-tabs-indicator"` to the indicator) and
   `docs/design-motion-spec.md` (Tabs hint `bg-primary` →
   `bg-foreground`). Run — expect green.
4. Run full suite — confirm no other consumer expects the old
   classes. (Ripgrep for `nav-tabs` consumers in
   `src/app/ src/views/` returns the expected single call site at
   `trips/[tripId]/layout.tsx` and any other consumers; the
   migration in Task 3.5 consumes this fixed primitive.)

**Verification commands and expected outcomes:**

- `npm run test -- src/components/ui/__tests__/nav-tabs.test.tsx`
  ⇒ all green.
- `rg -n 'border-primary|bg-primary' src/components/ui/nav-tabs.tsx`
  ⇒ zero hits.
- `rg -n '^\| Tabs \|.*bg-primary' docs/design-motion-spec.md`
  ⇒ zero hits, and `rg -n '^\| Tabs \|.*bg-foreground' docs/design-motion-spec.md`
  ⇒ one hit.

**Intended commit:** `fix(ui): realign NavTabs active state to docs/design.md (border-foreground + bg-foreground)`

### Task 3.5 — Retire `TripTabs`, use `NavTabs`

> **Depends on Task 3.4.** The migration ships on the realigned
> primitive from Task 3.4, not on the drifted one. If Task 3.4 is
> not yet merged on this branch, do not start this task — start
> Task 3.4 first.

**Files to delete:**

- `src/app/(app)/trips/[tripId]/_components/trip-tabs.tsx` (68 lines).

**Files to modify:**

- `src/app/(app)/trips/[tripId]/layout.tsx` line 5 — replace
  `import { TripTabs } from "./_components/trip-tabs"` with
  `import { NavTabs, type NavTabItem } from "@/components/ui/nav-tabs"`.
  Replace the `<TripTabs tripId={tripId} interessadosCount={stats.total} />`
  call site (line 25) with a `<NavTabs>` instance whose `items` array
  preserves the same labels, hrefs, and counts.

  The new call site is:

  ```tsx
  const items: NavTabItem[] = [
    { href: `/trips/${tripId}`, label: "Resumo", exact: true },
    { href: `/trips/${tripId}/settings`, label: "Editar" },
    { href: `/trips/${tripId}/form`, label: "Formulário público" },
    {
      href: `/trips/${tripId}/submissions`,
      label: "Interessados",
      ...(stats.total > 0 ? { count: stats.total } : {}),
    },
  ]
  // ...
  <NavTabs items={items} ariaLabel="Seções da viagem" layoutId="trip-tabs-active" />
  ```

  Note: `NavTabs` does not currently render a mono count next to the
  label. Confirm with the active reviewer whether to (a) drop the count
  for visual consistency, (b) extend `NavTabs` with an optional `count`
  field that renders `<span class="font-mono text-xs text-muted-foreground">· N</span>`,
  or (c) keep `TripTabs` as a count-preserving wrapper. **Default path:**
  option (b) — `NavTabItem.count?: number` is added to the interface,
  rendered only when `count > 0`. This is a small, well-scoped addition
  that keeps the layout identical to the existing `TripTabs`. Record
  the change in `work.md`.

**Safety check:** ripgrep, then delete.

**Intended commit:** `refactor(trips): retire TripTabs in favor of NavTabs`

### Definition of done for slice 3

- `npm run test` clean.
- `npm run lint` clean.
- `rg -w "MetricCard|OverviewNextSteps|OverviewMetrics"` ⇒ zero matches
  in `src/` and `app/`.
- `rg -w "TripHeader|TripTabs"` ⇒ zero matches in
  `src/components/trips/` and `src/app/(app)/trips/`.
- `src/components/metrics/metric-card.tsx` and its test file are
  deleted. `funnel-chart.tsx` and `loss-breakdown.tsx` (and their
  tests) **remain** — they are not retired in this cycle (their
  drift, if any, is out of scope; see Task 3.2's "out of scope"
  note).

## Slice 4 — Mobile / interaction chrome

### Task 4.1 — Introduce `ResponsiveSurface` primitive

**Files to create:**

- `src/components/ui/responsive-surface.tsx` — exports a deep module:
  - `<ResponsiveSurface open onOpenChange title?>{children}</ResponsiveSurface>`
    — uses `useIsMobile()` from `src/hooks/use-is-mobile.ts`. On mobile
    (or while `useIsMobile()` is `undefined` during SSR), renders a
    `Drawer` (bottom sheet, via `Sheet` with `side="bottom"` —
    there is no separate `Drawer` primitive in the tree; we use the
    existing `Sheet` primitive as the base per the audit's intent).
    On desktop, renders the same `Sheet` with `side="right"` (matching
    `manual-lead-drawer.tsx`).
  - `<ResponsiveSurfaceHeader>` and `<ResponsiveSurfaceBody>` — simple
    layout primitives that mirror the `SheetHeader` / body pattern. The
    header uses `border-b border-border-hairline` per the locked
    Pattern.
  - `<ResponsiveSurfaceFooter>` — for sticky CTA footers; uses
    `mt-auto border-t border-border bg-card/50` with safe-area-inset
    bottom padding.
  - The component is `"use client"`; the file is `.tsx`.

**Files to create (test):**

- `src/components/ui/__tests__/responsive-surface.test.tsx` — mock
  `useIsMobile` to return `false` and assert that `Sheet` mounts with
  `data-side="right"` (or equivalent class on `SheetContent`); flip the
  mock to `true` and assert `data-side="bottom"`.
- `src/components/ui/__tests__/responsive-surface.a11y.test.tsx` —
  render the surface with `aria-label="Editar campo"` and assert the
  inner `SheetTitle` exposes that label to AT.

**TDD steps:**

1. Write the test. Run — expect red.
2. Implement `ResponsiveSurface`. Run — expect green.
3. Add `NavTabItem.count?: number` from Task 3.5 only if the reviewer
   agrees in the slice 3 review. Otherwise leave `NavTabs` unchanged
   and the count disappears (acceptable — counts are optional per the
   locked `NavTabItem` interface).

**Intended commit:** `feat(ui): introduce ResponsiveSurface primitive`

### Task 4.2 — Migrate `FieldAddDrawer` onto `ResponsiveSurface`

**Files to modify:**

- `src/views/trips/manage/form-builder/FieldAddDrawer.tsx` — replace
  the `Sheet` / `SheetContent` / `SheetHeader` / `SheetTitle` import
  block (line 3) with `ResponsiveSurface`,
  `ResponsiveSurfaceHeader`, `ResponsiveSurfaceBody`. The component
  becomes a thin wrapper that renders `<ResponsiveSurface>` with the
  palette as the body. The Sheet-side (`side="bottom"`) prop is
  removed — `ResponsiveSurface` owns the side choice.

**Files to verify (test):**

- `src/views/trips/manage/form-builder/__tests__/FieldAddDrawer.test.tsx`
  exists. The existing test must continue to pass without change. If
  it asserts on the Sheet DOM structure (e.g., `data-side`), update
  the assertion to assert on the wrapper `data-slot="responsive-surface"`.

**Intended commit:** `refactor(form-builder): use ResponsiveSurface for FieldAddDrawer`

### Task 4.3 — Migrate `FormBuilderEditSheet` onto `ResponsiveSurface`

Same shape as Task 4.2.

**Files to modify:**

- `src/views/trips/manage/form-builder/FormBuilderEditSheet.tsx` —
  replace `Sheet` / `SheetContent` / `SheetHeader` / `SheetTitle`
  imports (line 3) with `ResponsiveSurface`,
  `ResponsiveSurfaceHeader`, `ResponsiveSurfaceBody`. The
  `FormBuilderFieldEditor` body stays as-is.

**Files to verify (test):**

- `src/views/trips/manage/form-builder/__tests__/FormBuilderEditSheet.test.tsx`
  passes unchanged.

**Intended commit:** `refactor(form-builder): use ResponsiveSurface for FormBuilderEditSheet`

### Task 4.4 — Route `template-picker` through `ResponsiveSurface`

**Files to modify:**

- `src/components/messaging/template-picker.tsx` — currently uses
  `useIsMobile()` (line 71) to decide a layout-level branch (which
  variant of the editor mounts). Per the spec, that decision stays in
  `template-picker.tsx`. **The surface (drawer vs sheet) routing** is
  not currently owned by `template-picker` — its surface is the
  `Sheet` opened by the parent (`lead-template-picker-button`). If
  `template-picker` owns any Sheet mounting, route that through
  `ResponsiveSurface`. If the parent owns it, leave the parent
  unchanged and record the finding in `work.md` ("template-picker
  has no Sheet mount; surface choice is at the parent and is out of
  scope for this cycle").

**Safety check:** read `template-picker.tsx` end-to-end before
deciding. The spec note "route template-picker through
ResponsiveSurface" is interpreted as: any Sheet mounting inside
`template-picker.tsx` migrates; if none exists, no edit.

**Verification commands and expected outcomes:**

- If migration: `npm run test -- template-picker` clean.
- If no migration: record the finding in `work.md` and skip the
  commit. The PR description notes the absence.

**Intended commit (conditional):** `refactor(messaging): route template-picker through ResponsiveSurface` — only if the file owns a `Sheet` mount.

### Task 4.5 — Fix bulk-action-bar z-index

**Files to modify:**

- `src/views/trips/manage/submissions/SubmissionsTab.tsx` line 303 —
  `className="sticky bottom-[calc(env(safe-area-inset-bottom)+0.5rem)] z-30 mt-4 md:bottom-3"`
  becomes `className="sticky bottom-[calc(env(safe-area-inset-bottom)+0.5rem)] z-10 mt-4 md:bottom-3"`.
  The `z-10` matches the documented scale for sticky CTAs
  (`AGENTS.md` "Mobile UX" → "Z-index scale"). The bar's own component
  (`submissions-bulk-action-bar.tsx`) does not declare its own z-index
  class on its outer `<div>` (line 78), so no change there.

**Files to verify (test):**

- `src/components/trips/__tests__/submissions-bulk-action-bar.test.tsx`
  — does not currently assert z-index. Add an assertion that the
  wrapper in `SubmissionsTab` carries `z-10` (use
  `data-testid="bulk-bar-wrapper"` on the wrapper `<div>` to keep the
  assertion targeted).

**Verification commands and expected outcomes:**

- `npm run test -- submissions-bulk-action-bar` clean.
- `rg -n 'z-(30|40|50)' src/components/trips/submissions-bulk-action-bar.tsx src/views/trips/manage/submissions/SubmissionsTab.tsx`
  ⇒ zero hits.

**Intended commit:** `fix(submissions): align bulk action bar z-index to documented scale`

### Task 4.6 — Migrate hand-rolled inputs onto `Input`

**Files to verify:**

- `src/components/trips/form-field-input.tsx` — already imports
  `Input, Textarea` from `@/components/ui/input` (line 3) and uses
  them throughout (lines 85, 103, 137). No code change required.
  Confirm with `rg -n 'form-field-input' src/app src/views` that all
  consumers go through this component.
- `src/components/ui/currency-input.tsx` — already imports `Input`
  (line 5) and uses it (line 74). No code change required. Confirm
  with `rg -n 'currency-input' src/app src/views`.

If the ripgrep finds any `<input className="rounded-md` or
`<input className="h-` outside these files, convert them to `<Input
{...props} />` and add a `data-testid` so the regression assertion
catches regressions. **Likely no edits** — the prior cycles already
consolidated these.

**Verification commands and expected outcomes:**

- `rg -n '<input\b' src/components/ src/app/ src/views/ | grep -v __tests__`
  returns only the choice `<input type="radio|checkbox">` instances
  in `form-field-input.tsx` (the spec acknowledges radios/checkboxes
  are not routed through `<Input>` — that's correct; the rule is
  for text-like controls).
- `npm run test -- form-field-input currency-input` clean.

**Intended commit (conditional):** `fix(input): consolidate remaining hand-rolled inputs` — only if any are found.

### Task 4.7 — Touch targets on filter pills + bulk-bar buttons (verify-only)

> **Pre-existing compliance (verify-only).** All three target
> surfaces are already compliant at planning time:
>
> - `src/components/ui/filter-pill.tsx:28` carries
>   `inline-flex min-h-11 items-center ... md:min-h-9`. ✓
> - `src/app/(app)/receivables/_components/receivables-toolbar.tsx:63`
>   carries `min-h-11 ... md:min-h-9`. ✓
> - `src/components/trips/submissions-bulk-action-bar.tsx:104,113`
>   carry `inline-flex h-11 min-w-11 items-center justify-center`.
>   ✓
>
> The substantive change in this task is the **regression tests** —
> lock the compliance so a future contributor doesn't quietly
> shrink the touch target. **No source-file edits are expected.**
> If a ripgrep above returns a surface that does NOT carry the
> touch-target class, the task flips from verify-only to a code
> patch (one-line) and commits alongside the test.

**Files to modify:**

- None expected. (Conditional: if the ripgrep above flags a
  non-compliant surface, add the missing `min-h-11` /
  `md:min-h-9` classes alongside the corresponding regression
  test in the same commit.)

**Files to create (test):**

- `src/components/ui/__tests__/filter-pill.test.tsx` — assert the
  rendered button has `min-h-11` (mobile) and `md:min-h-9`
  (desktop) classes. The assertion is the regression guard; the
  primitive already conforms.
- `src/app/(app)/receivables/__tests__/receivables-toolbar.test.tsx`
  (new) — assert the toolbar's status pills carry the same touch
  classes. Skip this file if no `.test.tsx` exists for the toolbar
  yet, in which case the assertion lives on the consumer
  component test instead.
- `src/components/trips/__tests__/submissions-bulk-action-bar.test.tsx`
  (add an assertion) — the segmented buttons (`Marcar como
  Contactado`, `Marcar como Negociando`) carry `h-11 min-w-11`.
  The wider 44×44 surface (`Marcar como Ganho`, `Marcar como
  Perdido`) is a `Button` primitive; its own primitives test
  suite covers the touch-target regression elsewhere.

**Verification commands and expected outcomes:**

- `rg -n 'min-h-11|md:min-h-9' src/components/ui/filter-pill.tsx
  src/app/\(app\)/receivables/_components/receivables-toolbar.tsx`
  ⇒ both files have the classes.
- `rg -n 'min-w-11' src/components/trips/submissions-bulk-action-bar.tsx`
  ⇒ two-segmented buttons present.
- `npm run test -- filter-pill receivables-toolbar
  submissions-bulk-action-bar` clean.

**Intended commits (conditional):**

- `test(touch-targets): lock 44x44 on filter pills`
- `test(touch-targets): lock 44x44 on bulk-bar segmented buttons`
- (Conditional) `fix(touch-targets): <component> 44x44 — caught by
  regression test` — only if a surface is found non-compliant.

### Definition of done for slice 4

- `ResponsiveSurface` ships with both `.test.tsx` and `.a11y.test.tsx`.
- `FieldAddDrawer` and `FormBuilderEditSheet` test suites pass against
  the new primitive without visible behavior change.
- Bulk bar z-index is `z-10`; documented scale holds (`z-10`/`z-30`/`z-40`/`z-50`).
- `npm run lint`, `npm run test` clean.

## Slice 5 — Typography polish

### Task 5.1 — Dedupe eyebrows in submissions drawer

**Files to modify:**

- `src/components/trips/submissions-drawer.tsx` — the two eyebrows
  at lines 250 and 270 (both `h3` with `text-[11px] font-semibold
  uppercase tracking-[0.2em] text-muted-foreground`). Pick one to keep
  (the section role label) and convert the other to the Fraunces
  Headline role: `<h3 className="font-display text-lg leading-tight">…</h3>`
  (the Headline role from `docs/design.md` §3 is `Fraunces 400, 1.5rem,
  lh 1.25`). The decision of which to keep is left to the reviewer;
  the constraint is "at most one tracked eyebrow per logical section."

**Files to modify (test):**

- `src/components/trips/__tests__/submissions-drawer.test.tsx` — assert
  the eyebrow count is ≤ 1 per logical section (form fields block,
  contact block). Use a `data-testid` per section.

**Intended commit:** `refactor(trips): dedupe eyebrow in submissions drawer`

### Task 5.2 — Dedupe eyebrow in `lead-status-change-dropdown`

**Files to modify:**

- `src/components/trips/lead-status-change-dropdown.tsx` lines 171 and
  194 — two `<span class="text-[11px] font-semibold uppercase
  tracking-[0.2em]">`. Same approach as Task 5.1.

**Files to modify (test):**

- `src/components/trips/__tests__/lead-status-change-dropdown.test.tsx`
  — assert eyebrow count.

**Intended commit:** `refactor(trips): dedupe eyebrow in lead-status-change-dropdown`

### Task 5.3 — Dedupe eyebrows in `trip-summary-tab`

**Files to modify:**

- `src/app/(app)/trips/[tripId]/_components/trip-summary-tab.tsx`
  lines 62, 204, 214 — three eyebrows on the same screen. Reduce to
  one (the screen's editorial eyebrow, above the hero metric); the
  other two become `text-sm font-medium text-muted-foreground` group
  labels (Manrope, not tracked).

**Files to modify (test):**

- `src/app/(app)/trips/[tripId]/_components/__tests__/trip-summary-tab.test.tsx`
  — assert the eyebrow count is ≤ 1 per logical section.

**Intended commit:** `refactor(trips): dedupe eyebrows in trip-summary-tab`

### Task 5.4 — Dedupe eyebrow in `contact-section`

**Files to modify:**

- `src/components/trips/contact-section.tsx` line 58 — single eyebrow,
  already compliant. Verify and skip if no change needed. If the
  surrounding section has additional tracked eyebrows (e.g., the
  parent submissions-drawer contributed one already counted in
  Task 5.1), the parent fix removes it. No code change in this task
  expected.

**Intended commit (conditional):** `refactor(trips): dedupe eyebrow in contact-section` — only if Task 5.1 left an extra.

### Task 5.5 — `mock-public-form` device-frame exception

**Files to modify:**

- `src/components/settings/mock-public-form.tsx` lines 77, 86, 95 —
  three eyebrows in a device-frame preview. Per spec §5 slice 5,
  these are **kept** (each form field group is a separate visual
  block in the preview). No code change. The PR body explains the
  exception.

### Task 5.6 — Doc tweak: make the one-eyebrow rule executable

**Files to modify:**

- `docs/design.md` §6 "Don't" → add an explicit bullet: "Don't use
  ALL-CAPS + tracked-letterspaced eyebrows above every section. One
  per logical section maximum (or zero — use the Fraunces Headline
  role)." The existing "Don't" bullet already covers this in spirit;
  this commit makes it the source of truth for a future ESLint rule.

**Intended commit:** `docs(design): note the one-eyebrow rule in the Locked Don't section`

### Task 5.7 — Fraunces roles — preserve, do not extend

No code change. The cycle does not introduce a fifth Fraunces role.
Reviewer verifies that no commit in slice 5 introduces `font-display`
on a surface not in the four locked roles.

### Definition of done for slice 5

- `rg -n 'uppercase tracking-\[0\.2em\]' src/components/trips/ src/app/\(app\)/trips/`
  shows the eyebrow used at most once per logical section
  (deduplicated).
- `npm run test` clean.
- `docs/design.md` updated.

## Slice 6 — Final guardrails

### Task 6.1 — `work.md` execution journal

**Files to modify:**

- `feature-work/design-alignment-audit/work.md` — append the final
  commit hash per slice, the ripgrep evidence for the safety checks
  in slice 3, the conditional commits that were skipped (4.4 if no
  Sheet mount, 4.6 if no hand-rolled inputs, 5.4 if no extra eyebrow),
  and any non-obvious choices (e.g., the `NavTabItem.count` decision
  in slice 3, the `Sheet`-as-Drawer decision in slice 4).

### Task 6.2 — Optional dogfood report

**Files to create (conditional):**

- `feature-work/design-alignment-audit/dogfood-2026-07-08.md` — Tier-2
  report (per `AGENTS.md` "Dogfood" → "Tier 2 — Report"). Only if
  the agent-browser run on the cycle branch flags any visual change
  as risky (the y/z budget, touch-target rule, eyebrow dedupe).
  Screenshot paths go under
  `.dogfood/sessions/design-alignment-audit/screenshots/`.

If no visual risk is found, the report is not created. The PR body
states "no dogfood run — no behavioral visual changes beyond what
loading.tsx + tests lock."

### Task 6.3 — Final verification commands

Run in order (record outcomes in `work.md`):

1. `npm run lint` ⇒ clean.
2. `npm run test` ⇒ clean (≥ 227 files / ≥ 1776 tests, no
   regressions).
3. `npm run test:coverage` ⇒ thresholds hold
   (lines/statements/functions ≥ 75%, branches ≥ 70%).
4. `npm run build` ⇒ clean (production build with type checking).
5. `rg -wl 'MetricCard|TripHeader|TripTabs|OverviewNextSteps|OverviewMetrics' src/ app/`
   ⇒ zero hits.
6. `rg -n 'border-primary|bg-primary' src/components/ui/nav-tabs.tsx`
   ⇒ zero hits (confirms the Task 3.4 drift fix is in place —
   yellow stays on primary CTAs, not on layout chrome).
7. `rg -n 'z-(30|40|50)' src/components/trips/submissions-bulk-action-bar.tsx src/views/trips/manage/submissions/SubmissionsTab.tsx`
   ⇒ zero hits.
8. `rg -n 'uppercase tracking-\[0\.2em\]' src/components/trips/ src/app/\(app\)/trips/`
   ⇒ at most one per logical section.
9. `rg -n 'shadow-(sm|md|lg)' src/components/ui/panel.tsx src/components/metrics/ src/components/trips/trip-summary.tsx src/views/trips/manage/overview/`
   ⇒ zero hits on product surfaces.
10. `rg -n 'MetricCard|metric-card\.tsx' src/ app/`
    ⇒ zero hits (confirms the directory was **not** emptied —
    only `metric-card.tsx` is removed; `funnel-chart.tsx`
    and `loss-breakdown.tsx` remain).

### Definition of done for slice 6 (and for the entire PR)

- All ten checks above green.
- `work.md` lists the final commit hash per slice.
- `docs/INDEX.md` is unchanged (the spec lives in
  `docs/superpowers/specs/`; the audits live in `docs/audits/`; no
  new top-level docs).
- PR description links:
  - the spec (`docs/superpowers/specs/2026-07-08-design-alignment-audit-design.md`),
  - the three source audits
    (`docs/audits/2026-06-27-{design-audit-correction-plan,generic-fallbacks-placeholders,product-ux-design-review}.md`),
  - the execution journal (`feature-work/design-alignment-audit/work.md`),
  - the dogfood report (if created).

## Risk gates / deferral checkpoints

The following are risk gates where the agent stops the deletion/migration
and records a deferral in `work.md` rather than forcing a risky change:

1. **Slice 3 deletion of `MetricCard` / `TripHeader` / `TripTabs`** — if
   ripgrep surfaces a hidden consumer not in the planned call-site list,
   the deletion is **skipped**, the file is left in place, and a
   follow-up is noted for a later cycle.
2. **Slice 3 Task 3.5 `NavTabItem.count` decision** — the spec leaves
   the choice between "drop the count" and "extend
   `NavTabItem.count`". The **default path** is "extend
   `NavTabItem.count?: number`", but the reviewer may choose "drop
   the count" if the visual cost outweighs the parity with
   `TripTabs`. Document the choice in `work.md`. (This decision
   belongs to slice 3 Task 3.5, NOT to slice 4 — the gate label
   in the previous draft was misplaced.)
3. **Slice 4.4 `template-picker` migration** — if `template-picker.tsx`
   owns no `Sheet` mount, the migration is **skipped** with a
   note in `work.md` ("template-picker has no Sheet mount; surface
   choice is at the parent and is out of scope for this cycle").
4. **Slice 4.6 hand-rolled inputs** — if ripgrep finds none outside
   `form-field-input.tsx` and `currency-input.tsx`, the migration
   commit is **skipped**.
5. **Slice 5.4 contact-section** — only commit if Task 5.1 left an
   extra eyebrow on the contact section.

## Final verification checklist (post-slice-6)

- [ ] `npm run lint` clean.
- [ ] `npm run test` clean (227+ files / 1776+ tests).
- [ ] `npm run test:coverage` meets thresholds.
- [ ] `npm run build` clean.
- [ ] No yellow surfaces outside primary CTAs.
- [ ] `NavTabs` active state uses `border-foreground` /
  `bg-foreground` (NOT `border-primary` / `bg-primary`); the
  `docs/design.md §5 Navigation > Tabs` token pair holds.
- [ ] Mono rule enforced on currency, count, percentage, date, ID, phone.
- [ ] `Panel` uses no `shadow-*`; its contained-surface header
  separator is `border-border-subtle` (not `-hairline`).
- [ ] `MetricCard`, `TripHeader`, `TripTabs`, `OverviewSections`
  deleted (or deferral recorded); `funnel-chart.tsx` and
  `loss-breakdown.tsx` remain (drift, if any, is out of scope
  for this cycle).
- [ ] `ResponsiveSurface` ships with test + a11y test.
- [ ] Bulk bar wrapper at `z-10`.
- [ ] One eyebrow per logical section (or zero — Fraunces Headline
  role).
- [ ] Fraunces roles unchanged (page H1, section H2 in editorial tabs,
  hero-metric context lines, `InsightCallout` headlines).
- [ ] `trips/[tripId]/loading.tsx` mirrors only `page.tsx` content
  (NOT layout chrome: no `TripEditorialHeader`, no `NavTabs`).
- [ ] No microcopy churn, no domain changes, no schema/RLS changes,
  no public marketing changes.
- [ ] `work.md` records final commit hashes and any deferrals.
- [ ] PR description links the spec, audits, journal, and dogfood (if
  opened).