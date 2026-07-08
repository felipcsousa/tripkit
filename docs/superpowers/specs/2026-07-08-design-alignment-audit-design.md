---
title: Design alignment audit and implementation
status: Locked
date: 2026-07-08
author: design alignment audit cycle
cycle: design-alignment-audit
sources:
  - docs/audits/2026-06-27-design-audit-correction-plan.md
  - docs/audits/2026-06-27-generic-fallbacks-placeholders.md
  - docs/audits/2026-06-27-product-ux-design-review.md
---

# Design Alignment Audit and Implementation

## 1. Problem

Three parallel audits in late June 2026
(`docs/audits/2026-06-27-design-audit-correction-plan.md`,
`docs/audits/2026-06-27-generic-fallbacks-placeholders.md`,
`docs/audits/2026-06-27-product-ux-design-review.md`) all converged on the
same diagnosis: TripKit has the right primitives (`PageHeader`, `Panel`,
`PanelActionLink`, `EmptyState`, `TripSummary`, `NavTabs`, `HeroMetric`,
`Input`, `Sheet`) and the right source of truth (`docs/design.md`,
locked since cycle 2), but the product surface area has drifted away
from them in measurable ways:

- **Hand-rolled duplicates exist next to the primitives they should
  use.** `MetricCard` (`src/components/metrics/metric-card.tsx`) lives
  alongside `Panel` and `HeroMetric` with overlapping responsibility.
  `TripHeader` (`src/components/trips/trip-header.tsx`) lives next to
  `TripEditorialHeader` (`src/app/(app)/trips/[tripId]/_components/trip-editorial-header.tsx`).
  `TripTabs` lives next to the shared `NavTabs`
  (`src/components/ui/nav-tabs.tsx`). `OverviewTab` and
  `OverviewSections` (`src/views/trips/manage/overview/`) divide the
  same screen between two files.
- **Locked rules are violated on screen.** Yellow appears on surfaces
  other than a primary CTA (e.g. the funnel-chart progress bar at
  `src/components/metrics/funnel-chart.tsx:39` and the NavTabs
  active border + indicator at
  `src/components/ui/nav-tabs.tsx:58,66,70`). The mono rule is
  broken in KPI helpers (Manrope text used for currency). The
  "one uppercase tracked eyebrow per screen" rule is broken —
  many screens render the same `text-[11px] font-semibold
  uppercase tracking-[0.2em]` header repeatedly
  (`src/components/trips/submissions-drawer.tsx:250,270`,
  `src/components/trips/contact-section.tsx:58`,
  `src/components/trips/lead-status-change-dropdown.tsx:171,194`,
  `src/components/trips/activity-timeline.tsx:256`,
  `src/app/(app)/trips/[tripId]/_components/trip-summary-tab.tsx:62,204,214`).
- **Loading.tsx files do not always mirror their real layout.** Several
  authenticated pages either lack a loading skeleton, or the skeleton
  is a generic shimmer that does not match the post-load shape of the
  page (the audit cross-references the existing files
  `src/app/(app)/{dashboard,trips,trips/new,trips/[tripId],receivables,
  travelers,travelers/[id],settings/agency}/loading.tsx`).
- **Mobile chrome is partially off-spec.** The bulk action bar in
  `SubmissionsTab.tsx:303` uses `z-30` (a value reserved for FAB per
  `AGENTS.md`); a `ResponsiveSurface` primitive does not exist as a
  shared module even though `useIsMobile` is already shipped in
  `src/hooks/use-is-mobile.ts` and is consumed in
  `FormBuilderTab.tsx:63,214,226` and `template-picker.tsx:71-72`.
  Hand-rolled inputs in `form-field-input.tsx` and `currency-input.tsx`
  bypass the central `Input` primitive in some call sites.

The audits each proposed partial fixes. None of those fixes were
written down as a single, shippable plan with the agreed scope. This
spec consolidates the approved scope: one PR, multiple atomic commits,
complete cleanup, consolidation, and dead-code removal **when safe**.

## 2. Goals

1. Bring the entire authenticated surface into compliance with the
   locked rules in `docs/design.md` (yellow scarcity, mono rule, Panel
   usage, hairline sections, one eyebrow per screen, flat surfaces).
2. Consolidate the input layer so the locked `<Input>` primitive
   (`src/components/ui/input.tsx`) is the single source of truth for
   text-like controls, and so `rounded-md` does not regress in.
3. Consolidate the trip-detail surface (`TripHeader` vs
   `TripEditorialHeader`, `TripTabs` vs `NavTabs`,
   `OverviewTab`/`OverviewSections`, `MetricCard`) into one canonical
   set, removing the dead code.
4. Promote `ResponsiveSurface` to a deep module under
   `src/components/ui/responsive-surface.tsx` that handles the
   mobile/desktop surface split, and migrate the
   `FormBuilderEditSheet` / `FieldAddDrawer` call sites to use it.
5. Fix the bulk action bar z-index to follow the documented scale
   (sticky CTA → `z-10`, FAB → `z-30`, bottom nav → `z-40`, toasts →
   `z-50`).
6. Reduce repeated uppercase tracked eyebrows to the documented
   maximum (one per section, or none — use Fraunces roles for
   titles), and preserve Fraunces for the three roles already locked
   (page H1, section H2 in editorial tabs, hero-metric context lines,
   `InsightCallout` headlines).
7. Tighten loading.tsx fidelity on `dashboard`, `trips` (list + new +
   detail), and `receivables` so the skeleton mirrors the real layout
   block-by-block.
8. Keep zero blast radius outside the authenticated product surface.
   No domain logic, no schema, no env vars, no RLS, no microcopy churn
   for the sake of churn.

## 3. Non-goals

- **No domain logic changes.** No edits to `src/domains/**` business
  rules, query keys, repositories, or services. No server-action
  signature changes.
- **No schema, database, or RLS changes.** No Supabase migrations, no
  generated-type regeneration, no env-var changes.
- **No redesign of the Form Builder locked IA.** The Tally-style IA in
  `AGENTS.md` ("Form Builder IA") is locked. We can touch the chrome
  around it (sheet vs drawer) but we cannot regress the canvas, fixed
  field row, archived section, or drag-and-drop.
- **No public marketing or blog changes.** `/` (`app/page.tsx`),
  `src/views/landing/*`, `src/views/blog/*` are out of scope unless
  the change is required by a shared primitive being promoted (for
  example, if `Panel` is moved but its public surface does not change,
  the blog does not need a new render path).
- **No visual invention outside `docs/design.md`.** No new color tokens,
  no new typography roles, no new shape tokens. Everything in this
  cycle is a migration to tokens and rules that already exist.
- **No new dependencies.** `motion` is already in the tree (used by
  `StaggerReveal`, `AnimatedNumber`, `NavTabs`). This spec does not
  add a new package.
- **No removal of the `Loading...` strings** that already follow the
  `…` + contextual pattern (login form, etc.). The audit's microcopy
  fixes are explicitly out of scope here to keep blast radius tight.
- **No motion foundation work.** `StaggerReveal` and `AnimatedNumber`
  already ship. We do not add new motion to products in this cycle.

## 4. Scope of the PR

**One PR, multiple atomic commits, complete cleanup when safe.**

The PR is structured as a series of independent, bisectable commits.
Each commit:

- Toggles a single concern (a primitive, a screen, a token).
- Carries its own tests (red → green → refactor) per
  `AGENTS.md` "Test-Driven Development".
- Ends with green tests, clean lint, clean type-check, and a
  conventional-prefix commit message.

The full commit sequence (six atomic slices) is defined in §5. After
the last commit lands on the branch, no follow-up "fix typo" or
"rebase me" commit is added — the PR description carries the audit
links and the slicing rationale.

Dead code is removed in the same commit that supersedes it. We do not
ship a separate "remove dead code" commit because that breaks
bisectability (the dead code's removal depends on the superseder
already being in the tree). The exception is `TripHeader`, which is
referenced by tests in `src/components/trips/__tests__/trip-header.test.tsx`;
its test file is deleted in the same commit as the component.

If a deletion proves unsafe (e.g., a hidden consumer surfaces only at
build time), the PR reverts that commit locally and we leave the
component in place with a `// TODO(cleanup)` follow-up note for a
later cycle. This is the "safe" clause in "complete cleanup when
safe."

## 5. Implementation slices (atomic commits, in order)

The six slices are sequenced so each is bisectable and each builds
green. The first two slices are foundational (primitives + tests);
slices 3 and 4 consume those primitives in screen-level migrations;
slices 5 and 6 are polish and guardrails.

### Slice 1 — Core visual rules + primitive tests

**Commits:**

- `feat(ui): enforce mono rule on TripSummary`,
  `test(ui): lock Panel visual-rule contract`,
  `test(ui): lock HeroMetric contract + tabular-nums alignment`,
  `feat(ui): collapse hand-rolled tiles in OverviewTab onto the
  Panel primitive` (lands in Slice 3 — listed here for the
  chronological audit trail).

**Files touched:**

- `src/components/trips/trip-summary.tsx` — every currency, count,
  percentage, date, ID, and phone becomes mono. The `interessados` /
  `receita` / date labels stay Manrope. Audit reference:
  `src/components/trips/trip-summary.tsx:51,57,65`.
- `src/components/trips/__tests__/trip-summary.test.tsx` (new or
  extended) — assert mono on currency/count/date in
  `dashboard-row`, `list-row`, and `mobile-card` variants.
- `src/components/ui/__tests__/panel.test.tsx` (new) — assert
  `Panel` does not use `shadow-*`, that the contained-surface
  header has `border-b border-border-subtle` (and **not**
  `border-border-hairline`, which is reserved for editorial
  content sections per `docs/design.md` §6 Do's), and that a
  panel with no title/counter/action/description renders no
  `<header>`.
- `src/components/ui/__tests__/hero-metric.test.tsx` (new) —
  assert the value uses Geist Mono (`font-mono` +
  `tabular-nums`), the eyebrow uses the locked label class, and
  the muted state applies `text-muted-foreground` when the value
  is `0`. The `HeroMetric` primitive ships with `font-mono` but
  not `tabular-nums`; this test is paired with a one-line patch
  that adds `tabular-nums` to the value span classes (single
  commit, per the `executing-plans` discipline). The patch is
  folded into the test commit because the assertion, the rule,
  and the fix are a single regression unit.
- `src/components/metrics/metric-card.tsx` — **NOT TOUCHED in
  Slice 1.** The component has no `accent` prop and never used
  `bg-primary`; the audit's references to an `accent: "primary"`
  prop are pre-implementation drift. Slice 3 retires
  `MetricCard` in favor of an inline tile pattern in `OverviewTab`
  (and its test carries the assertions that would have lived
  here).

**Definition of done for slice 1:**

- `npm run lint` clean.
- `npm run test` clean.
- `MetricCard` is untouched (the audit's references to an
  `accent: "primary"` prop on `MetricCard` are
  pre-implementation drift; the component never had that prop).
  Slice 3 retires `MetricCard`, and the assertions that would
  have lived on `MetricCard` (value in mono + tabular-nums; no
  `bg-primary`) move to the merged `OverviewTab` test in Task 3.2.
- Visual scan (manual, agent-browser) of `/dashboard`, `/trips`, and
  `/trips/[id]` shows no second yellow element and no Manrope
  currency. Snapshot is captured under
  `feature-work/design-alignment-audit/dogfood-2026-07-08.md` if the
  dogfood report is opened (see §10).

### Slice 2 — Loading.tsx fidelity

**Commits:**

- `feat(app): align dashboard loading skeleton to page.tsx`,
  `feat(app): align trips list loading skeleton to page.tsx`,
  `feat(app): align trips/new loading skeleton to page.tsx`,
  `feat(app): align trips/[tripId] loading skeleton to page.tsx`
  (does NOT mirror the `TripEditorialHeader` / `NavTabs`
  chrome from `layout.tsx` — those live outside the Suspense
  boundary and are visible immediately),
  `feat(app): align receivables loading skeleton to page.tsx`,
  `test(app): assert skeletons lock loading structure` (locks
  block counts on each `loading.tsx`; does not add
  `data-skeleton` parity assertions to live `page.tsx` files).

**Files touched:**

- `src/app/(app)/dashboard/loading.tsx` — currently a flat shimmer.
  Mirror the real `app/(app)/dashboard/page.tsx` layout: hero metric
  block (large mono number + eyebrow), a `grid-cols-2 md:grid-cols-4`
  row of four metric tiles (the grid shape only — the actual
  `MetricCard` component is retired in Slice 3 and is no longer a
  source of layout), and the `Panel` shapes for `Próximos passos`,
  `Distribuição de leads`, and the receivables preview. Reuse the
  existing `Skeleton` primitive at `src/components/ui/skeleton.tsx`.
- `src/app/(app)/trips/loading.tsx` — mirror the list view: page
  header (Fraunces H1 + description), search/filter row, and three
  skeleton rows shaped like the `list-row` variant of `TripSummary`.
- `src/app/(app)/trips/new/loading.tsx` — mirror `CreateTripForm`
  (form + two-column layout + primary CTA at the bottom).
- `src/app/(app)/trips/[tripId]/loading.tsx` — mirror **only
  the content that `page.tsx` renders** (per the Next.js loading
  semantics in `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/loading.md`:
  `loading.tsx` wraps `page.tsx` in a Suspense boundary; the
  segment's `layout.tsx` is rendered outside that boundary). On
  the trip detail route, `page.tsx` mounts `TripSummaryTab`,
  which renders a hero/ocupação block, the distribution rows,
  and the actions + Status Panel. **`TripEditorialHeader` and
  `NavTabs` are NOT mirrored here** — they live in
  `layout.tsx` and appear immediately while `page.tsx` is
  loading. Mirror the page.tsx content as three
  block-shaped skeletons (hero/ocupação, distribution rows,
  actions + sticky Status Panel).
- `src/app/(app)/receivables/loading.tsx` — mirror the hero metric,
  the filter row, the toolbar, and 5 desktop row skeletons matching
  the `ReceivablesTable`'s row count (the `ReceivablesSkeleton`
  auxiliary has been emitting 5 rows since the file's introduction;
  keep that contract and assert it on the test).
- New colocated test files: each `loading.tsx` gets a sibling
  `.test.tsx` that asserts the skeleton renders the same number of
  blocks at the same breakpoints as the real page. This is the
  regression guard for the "skeletons must match final layout" rule
  in `AGENTS.md` "Skeletons and Loading States".

**Definition of done for slice 2:**

- `npm run test` clean.
- Skeleton block count matches the real page within ±1 block at
  every breakpoint (md and lg).
- `npm run build` clean (loading.tsx must compile against the same
  types as the page it mirrors).

### Slice 3 — Cleanup and consolidation (part 1)

**Commits:**

- `refactor(overview): merge OverviewTab and OverviewSections into one file`,
  `fix(ui): realign NavTabs active state to docs/design.md (border-foreground + bg-foreground)`,
  `refactor(metrics): retire MetricCard in favor of inline tiles`,
  `refactor(trips): retire TripHeader in favor of TripEditorialHeader`,
  `refactor(trips): retire TripTabs in favor of NavTabs`,
  `test(*): update consumers to use the canonical components`.

The `NavTabs` realignment commit **must** land **before** the
`TripTabs` retirement commit so the migration does not push
`border-primary` / `bg-primary` into `layout.tsx`. The same commit
also reconciles `docs/design-motion-spec.md`, whose Trip Detail Tabs
hint currently says the active underline uses `bg-primary`; the
canonical motion spec must say foreground underline `bg-foreground`.
See the pre-existing-drift caveat under "Files touched" below.

**Files touched:**

- `src/views/trips/manage/overview/OverviewTab.tsx` and
  `OverviewSections.tsx` — merged into a single `OverviewTab.tsx`
  that re-uses `Panel` and `HeroMetric` directly. The recede metric
  tiles are implemented once as a local `MetricTile` component/helper
  inside `OverviewTab.tsx` and rendered repeatedly for all five
  occurrences; the merge must not copy the same tile markup five
  times. The `OverviewNextSteps` and `OverviewMetrics` named exports
  go away (they have no external consumers — verified by ripgrep
  during planning).
- `src/components/metrics/metric-card.tsx` — deleted. The overview
  metric call sites consumed by the merge above are rewritten to the
  local `MetricTile` helper in `OverviewTab.tsx` for recede row tiles,
  or to the existing canonical metric primitive when a value is a
  screen-level truth. The
  `src/components/metrics/__tests__/metric-card.test.tsx` is
  deleted in the same commit.
- `src/components/trips/trip-header.tsx` — deleted. All call sites
  switched to `TripEditorialHeader`. The
  `src/components/trips/__tests__/trip-header.test.tsx` is deleted
  in the same commit.
- `src/app/(app)/trips/[tripId]/_components/trip-tabs.tsx` —
  deleted. The single consumer in
  `app/(app)/trips/[tripId]/layout.tsx:25` is switched to
  `NavTabs` (in `src/components/ui/nav-tabs.tsx`,
  with `ariaLabel="Seções da viagem"`, `layoutId="trip-tabs-active"`).
  **Pre-existing drift caveat:** the `NavTabs` primitive currently
  paints the active-tab border and the sliding indicator with
  `border-primary` / `bg-primary`, but `docs/design.md §5 Navigation
  > Tabs` specifies `border-b-2 border-foreground` (the ink
  pair, not the primary/yellow pair) precisely because tabs are
  chrome and yellow is reserved for primary CTAs. The spec
  therefore commits to realigning `NavTabs` *before* the
  migration so the merge does not push yellow into
  `layout.tsx`. See the implementation plan for the explicit
  drift-fix task and the regression test that locks it. The same
  task updates `docs/design-motion-spec.md` so its Trip Detail Tabs
  hint no longer says the active underline uses `bg-primary`; it
  must use the foreground underline (`bg-foreground`) to match
  `docs/design.md`. Without that fix, this spec's "yellow scarcity"
  rule (Goal 1) is violated by the very migration this spec mandates.
- `src/components/metrics/metric-card.tsx` — retired when no
  production consumers remain (verified by ripgrep on the
  branch). **The directory `src/components/metrics/` is NOT
  emptied in this cycle** — it also contains
  `funnel-chart.tsx` and `loss-breakdown.tsx` (and their tests),
  which remain and are out of scope for this cycle. Any drift
  on those components (e.g., `bg-primary` on the funnel chart's
  progress bar at line 39) is addressed in a follow-up cycle
  with its own scope. The PR body must not claim the directory
  was emptied.

**Safety check (mandatory, run before each deletion):**

```bash
rg -l "MetricCard|OverviewNextSteps|OverviewMetrics|TripHeader\b|TripTabs\b" \
  src app
```

If the ripgrep returns any new consumer not in the planned call-site
list, the agent stops the deletion, leaves the file in place, and
records the consumer in `feature-work/design-alignment-audit/work.md`
as a "dead-code candidate deferred" note. The PR description
references this note.

**Definition of done for slice 3:**

- `npm run test` clean.
- `npm run lint` clean.
- `rg -w "MetricCard|OverviewNextSteps|OverviewMetrics"` returns
  zero matches in `src/` and `app/`.
- `rg -w "TripHeader|TripTabs"` returns zero matches in
  `src/components/trips/` and `src/app/(app)/trips/`.
- `NavTabs` active state uses `border-foreground` /
  `bg-foreground` (the `docs/design.md §5 Navigation > Tabs` token
  pair). `rg -n 'border-primary\|bg-primary' src/components/ui/nav-tabs.tsx`
  returns zero hits — confirms the Task 3.4 drift fix lands
  **before** the `TripTabs → NavTabs` migration in Task 3.5.
- `docs/design-motion-spec.md` Trip Detail Tabs hint uses foreground
  underline `bg-foreground`, not `bg-primary`, so the motion spec and
  `docs/design.md` agree on the tab active indicator token pair.
- `src/components/metrics/metric-card.tsx` and its test are
  deleted. `funnel-chart.tsx` and `loss-breakdown.tsx` **remain**
  and are **not** in this cycle's scope (drift on those two
  components, if any, is a follow-up cycle with its own plan).
  The PR body must not claim the directory was emptied.

### Slice 4 — Mobile / interaction chrome

**Commits:**

- `feat(ui): introduce ResponsiveSurface primitive`, `refactor(form-builder): use ResponsiveSurface for FieldAddDrawer`, `refactor(form-builder): use ResponsiveSurface for FormBuilderEditSheet`, `refactor(messaging): route template-picker through ResponsiveSurface`, `fix(submissions): align bulk action bar z-index to documented scale`, `fix(input): migrate hand-rolled inputs onto the Input primitive`, `fix(touch-targets): enforce 44x44 on filter pills and bulk bar buttons`.

**Files touched:**

- `src/components/ui/responsive-surface.tsx` (new deep module) —
  exports a `ResponsiveSurface` component with a single
  `useIsMobile()` branch (already in `src/hooks/use-is-mobile.ts`)
  and renders `Drawer` (bottom) on mobile, `Sheet` (right) /
  `Dialog` on desktop. Public surface is minimal: `<ResponsiveSurface
  open onOpenChange>{children}</ResponsiveSurface>` plus a
  `<ResponsiveSurfaceHeader>` / `<ResponsiveSurfaceBody>` /
  `<ResponsiveSurfaceFooter>` set so every consumer gets the same
  header/body/footer layout (per `AGENTS.md` "Mobile UX" →
  "Surfaces"). The component is `use client` and reuses
  `Sheet`/`Drawer` from `src/components/ui/sheet.tsx`. The form
  builder's `FieldAddDrawer` and `FormBuilderEditSheet` continue to
  own their field-specific body content; they become thin wrappers
  around `ResponsiveSurface`.
- `src/hooks/use-is-mobile.ts` — no change to the hook itself; the
  spec only requires that `ResponsiveSurface` is the *single*
  consumer of `useIsMobile` in chrome decisions. The form builder
  and template-picker keep using `useIsMobile` for layout-level
  decisions (which variant of the editor mounts), but the **drawer
  vs sheet** choice goes through `ResponsiveSurface`.
- `src/components/trips/submissions-bulk-action-bar.tsx` — the
  sticky bottom bar in `SubmissionsTab.tsx:303` is moved out of the
  inline `sticky bottom-[calc(env(safe-area-inset-bottom)+0.5rem)]
  z-30` class on the wrapper, and the bar's own container switches
  to `z-10` (sticky CTA per `AGENTS.md` "Z-index scale"). The
  bottom nav at `z-40` is unchanged. The bulk bar's segment
  buttons get `min-h-11 min-w-11` to satisfy the touch-target rule
  in `AGENTS.md` "Mobile UX".
- `src/components/trips/form-field-input.tsx`,
  `src/components/ui/currency-input.tsx` — both files are migrated
  so the underlying control is the central `<Input>` from
  `src/components/ui/input.tsx`. The `editorialBase` and
  `controlBase` strings in `input.tsx` are kept (they are the
  source of truth). The hand-rolled `<input>` in
  `currency-input.tsx` is replaced by `<Input type="text"
  inputMode="decimal" />` with a value-currency formatter adapter.
  This is the input-layer consolidation called out by the audits.
- Filter pills in
  `src/app/(app)/receivables/_components/receivables-toolbar.tsx`
  and in `src/views/trips/manage/submissions/SubmissionsTab.tsx` —
  enforce `min-h-11 min-w-11` (mobile) / `md:h-9 md:w-auto` (desktop)
  on every interactive pill. Verify with a
  `.test.tsx` that asserts the class string on every rendered pill.

**Definition of done for slice 4:**

- `ResponsiveSurface` ships with a colocated test that asserts
  mobile → `Drawer` (bottom), desktop → `Sheet` (right).
- `FieldAddDrawer` and `FormBuilderEditSheet` test suites
  (`src/views/trips/manage/form-builder/__tests__/FieldAddDrawer.test.tsx`
  and `FormBuilderEditSheet.test.tsx`) pass against the new
  primitive without change to the visible behavior.
- Bulk bar z-index is `z-10`; the documented scale holds:
  `rg -n 'z-30|z-40|z-50' src/components/trips/submissions-bulk-action-bar.tsx`
  returns only the bare bar's `z-10` declaration plus the inherited
  bottom-nav z-stack when rendered in context.
- `npm run lint`, `npm run test` clean.

### Slice 5 — Typography polish

**Commits:**

- `refactor(trips): dedupe repeated uppercase tracked eyebrows in submissions drawer, contact section, lead-status-change, and trip-summary-tab`,
  `refactor(settings): document the mocked-public-form exception in the PR body` (no code change — see Task 5.5),
  `docs(design): note the one-eyebrow rule in the Locked section`,
  `test(trips): assert at most one tracked eyebrow per surface section`.

**Files touched (eyebrow dedupe):**

The locked rule is `docs/design.md` → "Don't" → "Don't use
ALL-CAPS + tracked-letterspaced eyebrows above every section. One
per screen maximum." The places where the rule is currently
violated:

- `src/components/trips/submissions-drawer.tsx:250,270` — two
  `h3` eyebrows on the contact and forms sections of the drawer.
  Keep one (the section's role label) and convert the other into a
  Fraunces headline (`text-lg` Fraunces 400, line-height 1.25)
  matching the `Headline` role.
- `src/components/trips/contact-section.tsx:58` — single eyebrow
  in this section. Keep, but verify it is the only one.
- `src/components/trips/lead-status-change-dropdown.tsx:171,194` —
  two eyebrows. Keep one (the section's role), drop the other.
- `src/components/trips/activity-timeline.tsx:256` — single
  eyebrow. Keep.
- `src/app/(app)/trips/[tripId]/_components/trip-summary-tab.tsx:62,204,214` —
  three eyebrows on the same screen (the trip editorial tab).
  Reduce to one (the screen's editorial eyebrow, the one above
  the hero metric). The other two become `text-sm font-medium
  text-muted-foreground` group labels.
- `src/app/(app)/receivables/_components/receivables-hero.tsx:39` —
  the supporting-stat eyebrow inside the hero (`text-[10px]
  font-semibold uppercase tracking-[0.2em]`). The hero uses
  `HeroMetric` plus three supporting stats in a 1.4fr/1fr/1fr
  grid; the supporting-stat eyebrows are the locked label role
  reused as section labels. Keep. (Note: earlier drafts of this
  spec also referenced `receivable-row.tsx:64,82` as eyebrows
  — those lines are not eyebrows; they are `text-[11px] ... 
  text-muted-foreground md:hidden` helper text. Removed in this
  revision.)
- `src/components/settings/mock-public-form.tsx:77,86,95` — three
  eyebrows in the device-frame preview. The mock is a preview, so
  the constraint is loosened to "one per visual block"; each form
  field group in the preview is a separate block, so we keep
  three. No code change here, but a note in the PR body explains
  the exception.
- `src/views/landing/anonymous-home.tsx:68,89,115,138,172,213` —
  out of scope per §3 (no public marketing changes). Noted for
  the next cycle.

**Fraunces roles — preserve, do not extend:**

The audit specifies four roles for Fraunces. We do not introduce a
fifth. Concretely:

- Display: page H1 in `PageHeader` editorial mode. ✅ unchanged.
- Headline: section H2 in editorial tabs, `InsightCallout`
  headlines, hero-metric context lines. ✅ preserved, and used in
  the dedupe commits above.
- Title: Manrope 600, panel titles, card titles, table headers.
  ✅ unchanged.
- Body, Label, Mono: unchanged.

**Avoid generic copy churn:**

- Do not rename any existing label as part of this cycle. The
  audit's microcopy unification (e.g. "Submissões" → "Interessados",
  "Recebimentos" → "Recebíveis") is out of scope per §3.
- The single copy change allowed in this cycle is converting an
  uppercase eyebrow into a Fraunces headline (the typography
  change). The string content stays the same; the visual role
  changes.

**Definition of done for slice 5:**

- `rg -n 'uppercase tracking-\[0\.2em\]' src/components/trips/ src/app/\(app\)/trips/`
  shows the eyebrow used in at most one place per logical section
  (deduplicated), with the rest replaced by Fraunces Headline
  role or removed.
- `npm run test` clean.
- `docs/design.md` is amended in the "Don't" section to make the
  one-eyebrow rule explicit (it is already there in spirit; this
  commit makes it executable as a lint rule in a follow-up cycle).

### Slice 6 — Final guardrails

**Commits:**

- `chore(ci): verify lint, coverage, build, and dogfood on the design-alignment-audit branch`, `docs(cycle): link the audit sources in the design spec`, `chore(cycle): work journal entry for design-alignment-audit`.

**Files touched:**

- `feature-work/design-alignment-audit/work.md` (new) — execution
  journal: non-obvious choices, dead ends, scope cuts (the
  "dead-code candidate deferred" entries), final commit hash per
  slice, and the ripgrep evidence for the safety checks in §5
  slice 3.
- `feature-work/design-alignment-audit/dogfood-2026-07-08.md`
  (new, optional) — only if the PR carries visual changes that
  the agent-browser run on the cycle's main branch flagged as
  risky (the y/z budget, the touch-target rule, the eyebrow
  dedupe). The report follows the Tier-2 format from
  `AGENTS.md` "Dogfood" and references
  `.dogfood/sessions/design-alignment-audit/screenshots/` for the
  captures. If no visual risk is found, the dogfood report is not
  created and the PR body states "no dogfood run — no behavioral
  visual changes."
- `CURRENT.md` — point to the active cycle:
  `cycle: design-alignment-audit → feature-work/design-alignment-audit/plan.md`.

**Definition of done for slice 6 (and for the entire PR):**

- `npm run lint` clean.
- `npm run test:coverage` clean (lines/statements/functions
  ≥ 75%, branches ≥ 70%; no new uncovered code in the migrated
  call sites).
- `npm run build` clean.
- `work.md` exists and lists the commit hashes for the five
  earlier slices.
- `docs/INDEX.md` is unchanged (the spec lives in
  `docs/superpowers/specs/`; the audits live in `docs/audits/`;
  no new top-level docs).

## 6. Evidence from the parallel audits

The three audits are the source of truth for the visual and UX
findings this spec resolves. The relevant evidence (file and line
references verified in the worktree on 2026-07-08):

### 6.1 From `2026-06-27-design-audit-correction-plan.md`

- **P1.2 — "Hierarquia visual plana entre surfaces."** Metric cards,
  Panels, and inner cards all use `bg-card` (white). Three surface
  levels (`background → muted → card`) are not enforced. The
  consolidated `MetricCard` retirement in §5 slice 3 fixes this by
  routing metric tiles through `Panel` (`bg-card`, advances) and
  recede-tone variants through `bg-muted/30` (recedes).
- **P2.1 — "Submissões vs Leads."** Out of scope for this cycle
  (microcopy churn). Tracked in `work.md` for a follow-up.
- **P2.4 — `rounded-4xl` no `Badge` primitivo.** The Badge is at
  `src/components/ui/badge.tsx:8`. Not directly touched by this
  cycle (no consumer site in the audit evidence references the
  badge radius). The `MetricCard` deletion removes one
  `rounded-xl border border-border bg-card p-5` shape, which is
  the bulk of the small-radius violations in product UI.
- **P5.1 — Contraste WCAG AA.** The `--text-muted` token is dead
  (0 usages) and `--muted-foreground` is at 5.8:1 (passes AA,
  tight). Not in this cycle's scope. Tracked for a follow-up.

### 6.2 From `2026-06-27-generic-fallbacks-placeholders.md`

- **M3 — Em-dash hiding join broken in receivable row.** Out of
  scope for this cycle (domain-layer change). Tracked in
  `work.md` as "deferred — domain action."
- **m1 — `/grupos`, `/recebimentos`, `/configuracoes` rotas
  legacy.** Already resolved in origin/main per the audit's
  re-validation. No work in this cycle.
- **m2 — Stale comment in `src/lib/format.ts:5-6`** referencing
  `@/lib/mock-data`. Trivial to fix; included in slice 1 as a
  hygiene commit only if it falls inside the files we are already
  touching. Otherwise deferred to a follow-up cycle (the
  constraint of "one PR, multiple atomic commits" caps the size
  of the hygiene commit; we do not introduce a dedicated fix
  commit for a doc comment).
- **m3 — Fallbacks genéricos de identidade** ("Usuario" / "U" in
  `(app)/layout.tsx:57,64,66`, `sidebar.tsx:88,92,95,104,106`).
  Out of scope (microcopy).

### 6.3 From `2026-06-27-product-ux-design-review.md`

- **§3 — "Rail Detalhes duplica campos editáveis" no Resumo.**
  Already addressed by origin/main in a prior cycle (the rail is
  now status/progresso). Re-verified during planning.
- **§3 — "Link 'Ver todos' /recebimentos" no dashboard.** Already
  fixed by origin/main (`#22`).
- **§5 — "Cards hand-rolled → `Panel`."** Addressed by slice 3
  (`MetricCard` retired in favor of a local `MetricTile` helper in
  `OverviewTab`; the surviving inline-tile pattern carries the
  mono + surface tone contract). Slice 1 locks the
  `Panel` and `HeroMetric` primitives that the inline pattern
  composes against.
- **§5 — "Primitiva `<Input>` ausente."** `<Input>` already ships
  at `src/components/ui/input.tsx`. The migration in §5 slice 4
  completes the call-site coverage.
- **§5 — "Tabs primitiva."** `<NavTabs>` already ships at
  `src/components/ui/nav-tabs.tsx` with `role=tablist` /
  `aria-selected` / spring layout indicator. §5 slice 3 retires
  `TripTabs` in favor of `NavTabs`.
- **§5 — "Touch targets 44x44."** Addressed by §5 slice 4
  (bulk-bar buttons + filter pills).
- **§6 — "Stagger reveal do dashboard" e "Number counter dos
  KPIs".** `StaggerReveal` and `AnimatedNumber` already ship. Not
  in this cycle's scope (we are not adding new motion; we are
  ensuring the primitives that exist are used correctly).
- **§7 — "Tokens mortos."** `--text-muted` / `--text-disabled` /
  `--space-section` / `--space-block` are still 0-use. Out of
  scope for this cycle (token-system change). Tracked in `work.md`
  for a follow-up.
- **§7 — "`--destructive-foreground` token ausente."** Out of scope
  (token-system change). Tracked.

## 7. Risks and mitigation

| Risk | Likelihood | Impact | Mitigation |
| --- | --- | --- | --- |
| **Visual blast radius is broad.** A change to `Panel` affects every
authenticated screen; a NavTabs realignment affects every
authenticated route that uses it. | High | High | Slice 1 carries the
visual-rule contracts as tests (regression). Slice 2 locks the
skeleton fidelity. Slice 6 dogfood is opened if any visual change is
flagged. The spec also constrains scope to authenticated area;
public marketing is explicitly out. |
| **Dead-code deletion breaks a hidden consumer.** `MetricCard`, `TripHeader`, `TripTabs` may have callers in cycles not yet rebased onto main. | Medium | High | Mandatory `rg` safety check before each deletion (see §5 slice 3). If a hidden consumer surfaces, the commit is reverted locally and `work.md` records the deferral. The PR description references `work.md`. |
| **`ResponsiveSurface` changes the form-builder mobile path.** The form builder's locked IA is sensitive to chrome. | Medium | High | `ResponsiveSurface` only owns the drawer/sheet choice. The form-builder's own mobile-only edit sheet still uses its existing layout. The migration of `FieldAddDrawer` and `FormBuilderEditSheet` is verified by their existing test suites (which assert that mobile opens a sheet and desktop does not). |
| **Yellow scarcity rule is over-strict and breaks a legitimate use.** A `bg-primary/10` status pill, a `border-primary` focus ring, the brand-tinted active state in the bottom nav — all use primary tokens. | Medium | Medium | Yellow scarcity applies to *surfaces* (cards, panels, metric tiles), not to focus rings, status pills, or active indicators. The locked rule is `docs/design.md` §2 "Passport Yellow appears on ≤10% of any given surface" and §6 Don't "Don't put yellow on anything other than a primary CTA." Slice 3 retires `MetricCard`; the inline tile pattern in `OverviewTab` does not introduce new yellow. Slice 3 also realigns `NavTabs` (its `border-primary` / `bg-primary` → `border-foreground` / `bg-foreground`) so the layout chrome stays on the ink token pair, not the primary token pair. |
| **Eyebrow dedupe changes visual hierarchy in a way the audit did not anticipate.** Some screens rely on multiple tracked eyebrows to organize sub-sections. | Low | Medium | The dedupe is conservative: at most one eyebrow per logical section, with the rest converted to Fraunces Headline role (which is louder and warmer, not quieter). Visual verification on `/trips/[id]` (the densest screen) before merge. |
| **`/submissions-bulk-action-bar.tsx` z-10 is below the bottom nav (z-40) and the user may think it disappeared.** | Low | Low | The bar is `sticky bottom-[calc(env(safe-area-inset-bottom)+0.5rem)]` inside the submissions scroll container, not the viewport. It does not overlap the bottom nav. The `z-10` follows the documented scale for sticky CTAs. Manual verification on mobile. |
| **Skeleton test fragility.** A test that asserts "skeleton has N blocks" breaks every time the page adds or removes a block. | Medium | Low | Each skeleton test uses `getAllByTestId` against a shared `data-skeleton="block"` attribute (added in slice 2), not exact class names. **The contract lives on the `loading.tsx` tests only — live `page.tsx` files are not modified to emit `data-skeleton` attributes.** The contract is "skeleton structure locks N blocks within a ±1 tolerance," and visual parity between loading and live layout is verified during dogfood (slow-network throttle) per §8.2, not by adding `data-skeleton` to live pages. |
| **A test file deleted with a dead component leaves an import dangling elsewhere.** | Low | Medium | The `rg` safety check in §5 slice 3 covers this. The `next build` is the final guard. |
| **The spec is too long to bisect into 5 + 1 atomic commits.** | Low | Medium | The slicing is at the commit level, not the file level. A single commit can touch many files as long as the change is one logical concern. The spec lists the commit titles for each slice; each title is short and uses a conventional prefix. |

## 8. Testing and verification

### 8.1 Per-slice verification

For every slice, the agent runs the following locally before the
commit lands:

- `npm run lint` — must be clean.
- `npm run test -- <related paths>` — must be clean and the new
  tests must pass.
- `npm run test:coverage` — must stay above the CI thresholds
  (lines/statements/functions ≥ 75%, branches ≥ 70%). Any
  coverage regression caused by a deletion is replaced by the
  superseding component's test (e.g., the `Panel` test covers the
  visual contracts that `MetricCard` used to assert).

### 8.2 Final verification (slice 6)

Before opening the PR:

- `npm run lint` — clean.
- `npm run test:coverage` — clean.
- `npm run build` — clean (this is the production build with type
  checking, per `AGENTS.md` "Build, Test, and Development
  Commands").
- Manual visual verification (agent-browser) on:
  - `/dashboard`
  - `/trips`
  - `/trips/new`
  - `/trips/[id]` (each tab: Resumo, Formulário, Interessados,
    Detalhes)
  - `/receivables`
  - `/travelers`
  - `/travelers/[id]`
- Skeletons are verified by hard-reload on a slow network throttle
  to confirm the block-by-block shape matches the real page.

### 8.3 Test types required

- **Domain/business logic:** not in this cycle (no domain
  changes). The existing domain tests must continue to pass.
- **Server actions:** not in this cycle (no new actions).
- **React components:** new and updated tests in `*.test.tsx`
  siblings, focused on visual contracts (class assertions) and
  interactions (touch-target class, z-index class).
- **Accessibility:** a new `.a11y.test.tsx` for
  `ResponsiveSurface` that asserts the Drawer/Sheet switch is
  announced (`aria-label` propagation from the consumer). For
  the eyebrow dedupe, the existing a11y tests on
  `submissions-drawer` / `contact-section` /
  `lead-status-change-dropdown` continue to pass without
  modification.
- **Security:** not in this cycle (no schema/RLS).
- **Skeleton/loading states:** the new colocated `*.test.tsx` for
  each `loading.tsx` is the regression guard.

### 8.4 Verification of the visual rules

The following ripgrep evidence must be reproducible at the end of
slice 5 and again at the end of slice 6 (the final guardrail):

```bash
# Yellow scarcity: no second yellow surface on authenticated pages
rg -n 'bg-primary(?!/10|/15|/20|/30|/40|/50|/60|/70|/80|/90|/95|/5\b)' \
  src/app/\(app\)/ src/components/

# Mono rule: every currency, count, percentage, date, ID, phone in
# the authenticated surface area is rendered in a class that
# includes `font-mono` or `tabular-nums` from the value component
# (not the surrounding label).
rg -n 'R\$|tabular-nums' src/components/trips/trip-summary.tsx \
  src/components/ui/hero-metric.tsx \
  src/app/\(app\)/dashboard/

# Panel usage: hand-rolled tile shapes are gone.
rg -n 'rounded-xl border border-border bg-card p-5' \
  src/app/\(app\)/ src/components/

# Tabs consolidation: only NavTabs remains, and its active state
# uses the ink/foreground token pair (NOT the yellow/primary token
# pair) — see §5 Navigation > Tabs in docs/design.md.
rg -wl 'TripTabs|TripHeader|MetricCard' src/ app/ | head
rg -n 'border-primary|bg-primary' src/components/ui/nav-tabs.tsx

# Eyebrow dedupe: at most one tracked eyebrow per logical section.
rg -n 'uppercase tracking-\[0\.2em\]' src/app/\(app\)/trips/\[tripId\]/ \
  | wc -l   # must be ≤ 1 per section in the trip detail screen

# Z-index scale: bulk bar wrapper at z-10 (sticky CTA), bottom
# nav at z-40 (the wrapper at SubmissionsTab:303 was wrongly
# z-30; this proves the fix).
rg -n 'z-(10|30|40|50)' src/views/trips/manage/submissions/SubmissionsTab.tsx \
  src/components/layouts/bottom-navigation.tsx
```

Each of these commands must produce the expected output, recorded
in `feature-work/design-alignment-audit/work.md`.

## 9. Failure modes and rollbacks

- **A slice's commit breaks `npm run build`.** The slice is
  reverted locally with `git reset --hard HEAD~1` and the
  underlying problem is debugged before re-attempting. We do
  not ship a "fix" commit on top of a broken slice.
- **A test that asserts a visual class becomes too brittle and
  fails on a benign refactor.** The test is rewritten to assert
  the *contract* (e.g., "the value is rendered inside an element
  with `font-mono`") rather than the *class string* (e.g.,
  "the element has class `font-mono tabular-nums`"). This is the
  `data-testid` strategy called out in §8.
- **A deletion of dead code breaks a hidden consumer.** The
  deletion commit is reverted. The hidden consumer is documented
  in `work.md` and the superseder's call site is updated in a
  follow-up commit. The cycle does not block on the discovery.
- **A migration in slice 4 changes the form-builder's mobile
  path in a way that breaks the locked IA.** The migration is
  reverted and `ResponsiveSurface` is left in place as a new
  primitive for *future* use. The form builder continues to use
  its hand-rolled mobile/desktop split.

## 10. Rollout

Single PR. The branch name is `feat/design-alignment-audit` (the
worktree already exists at
`.worktrees/design-alignment-audit`). The PR is opened against
`main` once the six slices are green and the final verification
passes.

The PR description links to:

- This spec
- The three source audits
- The execution journal (`feature-work/design-alignment-audit/work.md`)
- The dogfood report (if opened)

On merge, the cycle's docs follow the Phase 5 archive steps in
`AGENTS.md`:

- `git mv docs/superpowers/specs/2026-07-08-design-alignment-audit-design.md docs/superpowers/specs/archive/`
- `git mv feature-work/design-alignment-audit/{plan,work,dogfood-*}.md docs/archive/design-alignment-audit/`
- Update `CURRENT.md` (remove the line, or point to the next cycle).
- `git worktree remove .worktrees/design-alignment-audit` and `git worktree prune`.

## 11. Future migration path (out of scope, but recorded)

- **Token-system cleanup.** Retire or wire `--text-muted`,
  `--text-disabled`, `--space-section`, `--space-block`, and
  `--destructive-foreground`. A dedicated cycle with a single
  PR.
- **Microcopy unification.** "Submissões" → "Interessados",
  "Recebimentos" → "Recebíveis", "Configurações" → "Detalhes",
  PT-BR diacritics in auth errors. A dedicated cycle.
- **Domain hardening of null joins.** The M3 finding in the
  fallback audit (em-dash hiding join breaks) is a domain-layer
  change: fail in the adapter, do not render `—`. A dedicated
  cycle.
- **`funnel-chart.tsx` / `loss-breakdown.tsx` drift.** These two
  components remained in the repository after Slice 3 retired
  `MetricCard`. Any drift on them (e.g., `bg-primary` on the
  funnel chart progress bar at
  `src/components/metrics/funnel-chart.tsx:39`) is out of scope
  for this cycle. A dedicated cycle with its own spec audits the
  product surface and produces the migration plan.
- **Lint rule for the one-eyebrow rule.** The slice 5 doc tweak
  is a precondition for adding an ESLint rule that fails when
  more than one `uppercase tracking-[0.2em]` is found on the
  same screen.

## 12. Open questions

None at spec time. The brainstorming session converged on:

- ✅ One PR, multiple atomic commits.
- ✅ Complete cleanup when safe (with the "deferred" escape hatch
  documented in `work.md`).
- ✅ Out of scope: domain logic, schema, env, Form Builder IA,
  public marketing, visual invention.
- ✅ Loading.tsx fidelity is a real slice (slice 2), not a
  follow-up.
- ✅ `ResponsiveSurface` is a deep module under
  `src/components/ui/`.
- ✅ Bulk bar z-index goes to `z-10` per the documented scale.
- ✅ Eyebrow dedupe is conservative and Fraunces roles are
  preserved, not extended.
- ✅ Final guardrails include `npm run test:coverage` and
  `npm run build` (not just `npm run test`).
