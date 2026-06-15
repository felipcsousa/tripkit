# TripKit Design System

> **Status:** Locked since cycle 2 (2026-06-12). The primitives are shipped in
> `src/components/layouts/page-header.tsx`, `src/components/ui/panel-action-link.tsx`,
> `src/components/ui/empty-state.tsx`, and `src/components/trips/trip-summary.tsx`.

This document is the source of truth for the visual composition system used by
the authenticated TripKit app. It maps product intent to concrete Tailwind
classes and CSS tokens that already exist in `src/app/globals.css` and
`src/components/ui/button.tsx`. When a new surface is added, follow these
rules before introducing any new token.

## Foundation

- **Typography**: Manrope. Set globally on `<html>` via `--font-sans` /
  `--font-heading` in `globals.css`. Do not introduce a second family.
- **Palette**: warm, off-white background (`#FCFAF4`), white surfaces
  (`bg-card`), and warm neutrals for surfaces, dividers, and muted text
  (`--muted`, `--surface-secondary`, `--border-subtle`, `--text-muted`,
  `--text-disabled`).
- **Decision color**: yellow. `--primary` (`#FFCC24`) is reserved for the
  single primary action in a given context. Use `--primary-hover`
  (`#FFD84D`) and `--primary-active` (`#F5B800`) for state, never hard-coded
  hex in components.
- **Shadows**: decorative `shadow-*` is not used in authenticated product UI;
  reserved for floating overlays (menus, popovers) and active/dragging
  affordances. Depth comes from surface color, borders (`--border-subtle`
  for inner dividers, `--border` for panel edges), and rounded shapes — not
  `shadow-*` utilities.
- **Status colors**: success, warning, info tokens live in `globals.css` and
  are used for status pills and empty states; see `src/components/ui/badge.tsx`
  for the canonical mapping.

## Shape Scale

The shape scale lives in `globals.css` and is consumed as Tailwind's
`rounded-*` utilities. Use one scale step per surface role:

- **Controls** (`Button`, inputs, dropdown triggers, kbd-like chips):
  `rounded-lg`. This matches `--radius-lg` (1rem) and the
  `rounded-lg` set in `button.tsx`.
- **Panels, cards, list rows, and other surfaces one step up from
  controls**: `rounded-xl`. This matches `--radius-xl` (1.25rem) and is the
  default card radius.
- **Large shells** (page-level containers, outer `Panel`):
  `rounded-2xl`. This matches `--radius-2xl` (1.5rem). Use only when a
  surface is acting as a top-level shell, not for every card on the page.
- **Pills, avatars, status dots, fully circular controls**: `rounded-full`.
  Reserved for true pills and round avatars; not a general-purpose radius.

Do not introduce intermediate radii (`rounded-md`, `rounded-3xl`,
`rounded-4xl`) in product UI. They exist as tokens but are not part of the
locked composition rules.

`rounded-sm` (2px) is allowed for compact text affordances only — e.g. panel
header links, where a 2px radius keeps the visual rest on the line. Not for
cards, surfaces, or controls.

## CTA Hierarchy

`Button` (`src/components/ui/button.tsx`) is the only source for
button-like actions. Pick the variant that matches the priority of the
action in the current context.

- **`default` — primary action**: yellow surface
  (`bg-primary text-primary-foreground`), with `hover:bg-primary-hover` and
  `active:bg-primary-active`. Use for the single most important action on a
  screen, page, panel, or row. Never render two yellow primary actions in
  the same context.
- **`outline` — secondary action**: bordered, neutral surface
  (`border-border bg-card`), with `hover:bg-muted`. Use for the second
  action that supports the primary one (e.g. "Cancelar" next to "Salvar",
  "Ver todos" inside a panel header).
- **`ghost` — low-priority action**: borderless, transparent until hover
  (`hover:bg-muted`). Use for tertiary actions inside dense rows or
  toolbars where a bordered button would be visually noisy.
- **`destructive` — soft destructive**: light destructive fill
  (`bg-destructive/10 text-destructive`), useful for inline row-level
  destructive actions. `focus-visible:border-destructive/40`.
- **`destructive-solid` — solid destructive**: full destructive fill
  (`bg-destructive text-destructive-foreground`) for confirmation modals or
  any context that needs an unmistakable destructive CTA.
- **`link`**: for inline text links that should look like text but reuse
  the button's focus and disabled contract.
- **`secondary`**: reserved for shadcn compatibility; prefer `outline` for
  authenticated UI.

All variants share the same focus-visible behavior
(`focus-visible:ring-3 focus-visible:ring-ring/50`). `--ring` is also yellow,
used for focus-visible outlines; this is intentional and does not count
against the single-primary rule.

## Page Header Anatomy

`PageHeader` is the only place a page title, description, or primary action
may live.

- **Title**: `text-2xl font-semibold tracking-tight`. Renders as `<h1>`.
- **Description**: `mt-1 text-sm text-muted-foreground max-w-2xl`.
- **Primary action**: a `Button` (default variant) or any node the caller
  passes in. The action cluster is `flex flex-wrap items-center gap-2`.
- **Secondary action**: rendered next to the primary action in the same
  cluster. Use `outline` or `ghost`.
- **Kebab / filter / overflow**: a trailing element in the action cluster,
  sized to the same height family (`h-11` on mobile, may collapse to
  `h-10` on desktop via `md:h-10`).
- **Meta slot**: full-width row below the title row, used for tabs, search,
  or filters.
- **Wrapper**: `flex flex-wrap items-start justify-between gap-3 md:gap-4`,
  with the title column as `min-w-0 flex-1`.

## Panel Anatomy

A `Panel` is a card-shaped surface that groups related content under a
header.

- **Outer shell**: `rounded-2xl bg-card` with `md:px-6`. Top-level panels only.
  The shell's `md:px-6` is the visible horizontal padding on desktop.
- **Header row**: `flex items-baseline justify-between border-b
  border-border-subtle px-5 py-3 md:px-0`. Contains:
  - **Title**: `h2` with `text-[15px] font-semibold tracking-tight
    text-foreground`.
  - **Counter**: `text-xs tabular-nums text-muted-foreground`, placed
    inline with the title.
  - **Action**: a single right-aligned node. For interactive actions, pass
    a `PanelActionLink`. For static headers, pass a non-interactive node.
- **Body**: `px-5 py-4 md:px-0`. The body has no horizontal padding on
  desktop (`md:px-0`); the shell's `md:px-6` is the visible padding.
- **Nested surfaces inside a panel**: `rounded-xl bg-card`. Do not nest a
  `rounded-2xl` inside a `rounded-2xl`; drop one step on the shape scale.

## Empty State Anatomy

`EmptyState` is the only way to render an empty authenticated product
list. It must never use emoji.

> **Surface tokens.** `bg-card` is the white card surface. `bg-surface-secondary`
> is the warm muted fill (`--surface-secondary`, `#F4F1EA`) used to dim a
> surface relative to its parent. The empty state uses `bg-surface-secondary`
> to recede from the page; the panel uses `bg-card` to advance.

> **Status.** The current `TripsEmptyState` is a stop-gap and will be replaced
> by the generic `EmptyState` primitive in Task 4. The no-emoji rule above is
> enforced once that primitive ships; until then, `TripsEmptyState` is the
> only empty state and the migration is part of Task 6.

- **Wrapper**: `flex flex-col items-center justify-center rounded-xl
  border border-dashed border-border bg-surface-secondary px-6 py-12
  text-center md:py-16`.
- **Icon container**: `mb-4 inline-flex size-9 items-center justify-center
  rounded-lg border border-dashed border-border bg-background
  text-muted-foreground`. Wrap any icon node from the existing icon
  library here; do not inline emoji glyphs.
- **Title**: `text-base font-semibold text-foreground`.
- **Description**: `mt-1 max-w-sm text-sm text-muted-foreground`.
- **Action wrapper**: `mt-5 flex flex-wrap items-center justify-center
  gap-2`. The primary CTA inside an empty state is a `Button` (default
  variant).

If a page has an empty list and the empty state owns the primary CTA, the
page `PageHeader` must omit its duplicate primary CTA (use
`hidePrimaryAction`). See the corresponding rule in `AGENTS.md` under
"Authenticated App Composition" for the project-wide enforcement contract.

## Trip Summary Variants

The same product entity (a trip) is rendered across `/dashboard`, `/trips`,
and mobile list views. `TripSummary` is the single component for that
entity, with a `variant` prop:

- **`dashboard-row`** — used inside the dashboard `GroupsTable`. Single
  grid row, dense columns for status, interested, filled/total, revenue,
  and a trailing `ChevronRight`.
- **`list-row`** — used inside the desktop trips table. A `div role="row"`
  with role `cell` children, designed to sit inside a `role="table"`
  wrapper.
- **`mobile-card`** — used in the mobile trips list. A stacked
  `rounded-xl border border-border bg-card` card with avatar, name,
  status, destination, dates, and a trailing `ChevronRight`.

Common anchors across all variants:

- **Wrapper**: a `next/link` `Link` with `href` from the view model and
  `focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring`.
- **Avatar**: `size-10 rounded-lg bg-muted text-[13px] font-semibold
  text-foreground`, showing the first letter of the trip name uppercased.
- **Status pill**: the existing `TripStatusBadge`. Same component in every
  variant so the visual is consistent.

`TripSummary` accepts a normalized view model, not raw domain rows. Each
route adapts its domain shape to the view model in a dedicated adapter
before passing it to the component. View-model adapters for entity
components live next to the visual component (e.g.
`src/components/trips/trip-summary-adapters.ts`), not in the domain layer.

## Placeholder Rules

Authenticated UI must not ship `href="#"`. An action that has no
destination is either:

- **Implemented later**: render a disabled affordance. `Button` exposes
  `disabled`; `PanelActionLink` exposes `disabled` and renders as a
  non-interactive `<span aria-disabled="true">` with no `href`.
- **Out of scope**: omit the affordance entirely from the screen.

Placeholder copy like "Em breve" is acceptable only when the surface is
non-interactive and clearly labelled as a future feature. Never link to
`#` in a shipped authenticated screen.

## Mobile Touch and Focus Rules

- **Touch targets**: every interactive element must be at least 44x44px on
  mobile. Apply `min-h-11 min-w-11` on mobile and reset to desktop sizes
  with `md:h-10 md:w-10` (or `md:size-9` for icon buttons). When the
  visual is smaller (checkboxes, switches, status dots), use invisible
  padding to expand the hit area without changing the visual.
- **Focus-visible**: every interactive element uses
  `focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring`
  (or the equivalent in `Button`: `focus-visible:border-ring focus-visible:
  ring-3 focus-visible:ring-ring/50`). This applies to links, buttons,
  dropdown triggers, and any custom control.
- **Disabled**: `Button` disables itself with
  `disabled:pointer-events-none disabled:opacity-50`. Custom controls must
  define an equivalent non-interactive treatment instead of rendering a
  dead `href="#"` link.
