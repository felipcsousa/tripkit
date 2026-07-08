---
name: TripKit Design System
description: Editorial-warm back-office for Brazilian travel agencies. Hairline sections, Fraunces display, mono numerics, no card-grid.
colors:
  passport-yellow: "#FFCC24"
  passport-yellow-hover: "#FFD84D"
  passport-yellow-active: "#F5B800"
  terracota: "oklch(62% 0.16 38)"
  terracota-soft: "oklch(62% 0.16 38 / 0.08)"
  terracota-line: "oklch(62% 0.16 38 / 0.35)"
  ink: "#111111"
  cream: "#FCFAF4"
  paper: "#FFFFFF"
  warm-muted: "#F4F1EA"
  warm-muted-foreground: "#5F5F5F"
  border: "#E8E5DC"
  border-hairline: "oklch(20% 0.005 60 / 0.10)"
  destructive: "#D92D20"
  success: "#16A34A"
  warning: "#B54708"
  info: "#2563EB"
typography:
  display:
    fontFamily: "Fraunces, Georgia, serif"
    fontWeight: "400"
    fontSize: "clamp(2.5rem, 5vw, 4.5rem)"
    lineHeight: "1"
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Fraunces, Georgia, serif"
    fontWeight: "400"
    fontSize: "1.5rem"
    lineHeight: "1.25"
  body:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontWeight: "400"
    fontSize: "0.875rem"
    lineHeight: "1.5"
  label:
    fontFamily: "Manrope, system-ui, sans-serif"
    fontWeight: "600"
    fontSize: "0.625rem"
    letterSpacing: "0.2em"
    textTransform: "uppercase"
  mono:
    fontFamily: "Geist Mono, SF Mono, ui-monospace, monospace"
    fontWeight: "500"
    fontSize: "0.875rem"
rounded:
  sm: "0.5rem"
  md: "0.75rem"
  lg: "1rem"
  xl: "1.25rem"
  2xl: "1.5rem"
spacing:
  sm: "0.5rem"
  md: "1rem"
  lg: "1.5rem"
  xl: "2rem"
  section: "2.5rem"
components:
  button-primary:
    backgroundColor: "{colors.passport-yellow}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: "0.75rem 1.5rem"
  button-dark:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.lg}"
    padding: "0.5rem 1rem"
  button-outline:
    borderColor: "{colors.border}"
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: "0.5rem 1rem"
  insight-callout:
    backgroundColor: "{colors.terracota-soft}"
    borderColor: "{colors.terracota-line}"
    borderWidth: "2px 0 0 2px"
    rounded: "0"
    padding: "1.25rem 1.5rem"
---

# Design System: TripKit

## 1. Overview

**Creative North Star: "The Traveler's Notebook"**

TripKit is the operations console of a Brazilian travel agency owner —
someone who runs group trips from a desk in their office, juggling leads
in WhatsApp, deadlines in a spreadsheet, and payments in their head.
The interface treats them as a professional in motion: warm enough to
feel human, direct enough to get out of the way, deliberate enough to
differentiate TripKit from the SaaS-clone cream cards that AI generators
ship by default.

The system reads like a traveler's notebook opened mid-trip — Fraunces
manchetes for the moments that matter, Manrope body for the work in
between, Geist Mono for numbers that don't tolerate ambiguity (revenue,
counts, percentages, dates). Hairline sections replace card-grid: instead
of wrapping every block in a rounded rectangle, the page breathes with
thin separators and confident whitespace. The aesthetic says "you are
running a real business; this tool respects your time."

**Key Characteristics:**

- **Hairline, not cardwall.** Sections divide the page via thin
  separators. Panels appear only for genuinely contained units
  (e.g., the "Status da viagem" rail on Trip Detail).
- **One editorial weight per screen.** Every authenticated screen has
  one metric that earns real typographic weight; the rest recedes.
- **Three roles, three faces.** Fraunces = display, Manrope = body,
  Geist Mono = numerics. No gray intermediate.
- **Concrete voice.** Brazilian Portuguese, direct verbs, real numbers,
  no marketing voice in chrome.
- **Yellow does one thing.** Passport Yellow = the single primary
  creation action in a given context. Nothing else wears it.

## 2. Colors

The palette is a restrained commitment: cream body with a saturated
yellow accent and a single warm-orange terracota for problems. Neutrals
tint toward warm, never toward gray. The accent never exceeds 10% of any
given surface — its rarity is the point.

### Primary

- **Passport Yellow** (`#FFCC24`): the single primary CTA on any screen.
  Always paired with dark text (`#111111`) for AA contrast. Used for
  the creation action that defines a screen ("Criar viagem" on
  Dashboard, "Adicionar interessado" on Interessados). Never on
  metrics, never as a bar fill, never decorative.
- **Passport Yellow Hover** (`#FFD84D`) and **Passport Yellow Active**
  (`#F5B800`): state transitions only. Never hard-coded in
  components — referenced via `bg-primary-hover` and `bg-primary-active`.

### Secondary

- **Terracota** (`oklch(62% 0.16 38)`): problems to react to. Lost-lead
  callouts, "ganhos sem plano" warnings, the Perdido bar in the
  distribution list. Distinct hue from `destructive` (red, used only
  for destructive actions like delete).
- **Ink** (`#111111`): body text, the "dark CTA" for reactive actions
  (e.g., "Criar plano para Felipe →" in the hero). Reserve for CTAs that
  are critical but not creation — yellow always wins for create, dark
  wins for react.

### Neutral

- **Cream** (`#FCFAF4`): body background. Warm, tinted, never gray.
- **Paper** (`#FFFFFF`): surfaces that advance from cream (Panels,
  Popovers, contained cards).
- **Warm Muted** (`#F4F1EA`): surfaces that recede from cream
  (active row highlights, secondary fills).
- **Warm Muted Foreground** (`#5F5F5F`): secondary body text. Never
  pure gray — always carries the warm tint.
- **Border** (`#E8E5DC`): structural borders (panel edges, input
  strokes).
- **Border Hairline** (`oklch(20% 0.005 60 / 0.10)`): the editorial
  section separator. Slightly warm, very low alpha — reads as a
  confident line, not a rule.

### Named Rules

**The Passport Yellow Rule.** Passport Yellow appears on ≤10% of any
given surface. Its rarity is the point. If a screen has more than one
yellow element, one of them is decorative and should be removed.

**The One Voice Rule.** Status colors carry semantic load, not visual
decoration. Yellow = create. Dark = react. Terracota = problem to
investigate. Destructive red = delete. Success green = operation
confirmed. Info blue = operation in progress. Each color does one thing; a
color doing two things is a color that does nothing well.

**The Success Rule.** Success green (`#16A34A`) marks an asynchronous
operation that completed as expected — the "Salvo" pill in
AutoSaveIndicator, a confirmed payment. Reserved for confirming an action
the user just took landed. Never on idle surfaces, never on CTAs, never
decorative. Success is a moment, not a state.

**The Info Rule.** Info blue (`#2563EB`) marks an asynchronous operation
in progress — the "Salvando…" pill with spinner in AutoSaveIndicator, a
sync running. Reserved for transient "something is happening" feedback.
Never on idle surfaces, never on CTAs. Info ends when the operation ends;
an info indicator that never disappears is a bug.

## 3. Typography

**Display Font:** Fraunces (with Georgia, serif fallback)
**Body Font:** Manrope (with system-ui, sans-serif fallback)
**Mono Font:** Geist Mono (with ui-monospace, monospace fallback)

**Character:** Fraunces is the editorial weight — used sparingly, only
where the page earns a voice. Manrope is the workhorse — readable,
warm, unobtrusive. Geist Mono is the trust signal — when a number
appears, it appears in mono so the reader knows it was not rounded.

### Hierarchy

- **Display** (Fraunces 400, `clamp(2.5rem, 5vw, 4.5rem)`, lh 1, ls -0.02em):
  page H1 in `PageHeader` editorial mode. The one weight per screen.
- **Headline** (Fraunces 400, `1.5rem`, lh 1.25): section H2 in editorial
  tabs, `InsightCallout` headlines, hero-metric context lines.
- **Title** (Manrope 600, `1rem`, lh 1.4): panel titles, card titles,
  table headers.
- **Body** (Manrope 400, `0.875rem`, lh 1.5, max 65–75ch): all body
  copy. Forms, descriptions, helper text.
- **Label** (Manrope 600, `0.625rem`, uppercase, ls 0.2em): the small
  uppercase eyebrow above hero metrics, section eyebrows, tab
  indicators. Reserved; one per section maximum.
- **Mono** (Geist Mono 500, `0.875rem`): every currency, count,
  percentage, date, and ID. **The mono rule is strict: if it's a
  number, it's mono.**

### Named Rules

**The Mono Rule.** Currency, counts, percentages, dates — anything
that can be rounded, abbreviated, or misread — renders in Geist Mono.
This includes phone numbers rendered in CRM tables. Mono says "this is
data, not decoration."

**The Display Frugality Rule.** Fraunces appears on ≤20% of text on
any given screen. Body copy stays Manrope. Fraunces is the voice; too
much voice is noise.

## 4. Elevation

TripKit uses **tonal layering**, not shadows. Cream recedes, paper
advances, warm-muted signals. The only shadow use is reserved for
floating overlays (menus, popovers) and active/dragging affordances.
Product UI itself never uses `shadow-*` utilities on cards, panels, or
list items.

### Shadow Vocabulary

- **`shadow-sm`** (`0 1px 2px rgba(0,0,0,0.04)`): reserved for floating
  menus and popovers. Never on cards or panels in product UI.
- **`shadow-md`** (`0 4px 12px rgba(0,0,0,0.06)`): reserved for drag
  affordances, modal backdrops and Sheet/Dialog content (the modal-class
  overlays).

### Named Rules

**The Flat-By-Default Rule.** Surfaces are flat at rest. Depth is
conveyed by tonal layering (cream → paper → warm-muted), not by
shadows. A card that "needs shadow" is a card that doesn't yet know
its role.

## 5. Components

### Buttons

- **Shape:** rounded-lg (1rem), no exception.
- **Primary (Passport Yellow):** `bg-primary text-primary-foreground`
  (`#FFCC24` on `#111111`). Default creation action. Hover lightens
  to `#FFD84D`; active darkens to `#F5B800`.
- **Dark (`Button.dark`):** `bg-foreground text-background` (ink on
  paper). Reactive action in a context where yellow is already used
  for creation. E.g., "Criar plano para Felipe →" in the Dashboard
  hero when "Criar viagem" is the header primary.
- **Outline:** `border border-border bg-card`. Secondary actions,
  filter pills in active state.
- **Ghost:** transparent until hover. Tertiary, dense rows, toolbars.
- **Destructive:** `bg-destructive/10 text-destructive` for inline row
  destructive; `bg-destructive text-destructive-foreground` for
  confirmation modals.

### Chips (Filter Pills)

- **Style:** outline at rest (`border border-border bg-card`),
  foreground-bg when active (`bg-foreground text-background`).
- **States:** active/pressed, focus-visible with yellow ring.
- **Used in:** Recebíveis filter pills, Interessados status/source
  filters.

### Cards / Containers

- **Use sparingly.** The system defaults to flat hairline sections;
  Panel (`bg-card border` wrapping) appears only when content needs to
  feel genuinely contained (e.g., the "Status da viagem" rail on
  Trip Detail).
- **Corner Style:** rounded-xl for Panel, rounded-2xl only for
  page-level shells.
- **Internal Padding:** `px-6 py-4 md:px-6 md:py-5` for Panel body.

### Inputs / Fields

- **Style:** `h-11 border border-input bg-card rounded-lg px-3.5`.
- **Focus:** `ring-2 ring-ring/50 border-ring`. Ring is the same yellow
  as primary — focus state reuses the brand accent.
- **Error:** `aria-invalid:border-destructive aria-invalid:ring-destructive/20`.
- **Labels:** uppercase tracked eyebrow (`text-[11px] font-semibold
  uppercase tracking-[0.2em] text-muted-foreground`) when grouped as
  sections; inline label when singular.

### Navigation

- **Sidebar:** cream surface (same as body), yellow active indicator
  (4px left bar), no card border.
- **Tabs:** underline-style active state (`border-b-2 border-foreground
  font-semibold`), mono counts inline (`· 9`).
- **Top bar:** trail-breadcrumb ("← Viagens"), Fraunces H1, status
  pill inline.

### Hero Metric (signature component)

- **Label:** eyebrow Manrope (uppercase, tracked).
- **Value:** Geist Mono, fluid `text-7xl md:text-8xl`, `tracking-[-0.04em]`.
  Trailing decimals (`,00`) muted at `text-muted-foreground/60`.
- **Context:** Fraunces italic, `text-lg`, muted.
- **Muted state:** when the value is zero, the container applies
  `text-muted-foreground` so the zero recedes instead of dominating.
- **Used in:** Dashboard, Trip Detail (ocupação), Recebíveis.

### Insight Callout (signature component)

- **Shape:** `border-l-2 border-accent-terracota-line
  bg-accent-terracota-soft`. No rounded corners — the left border IS
  the structural cue.
- **Label:** uppercase terracota eyebrow.
- **Headline:** Fraunces, `text-xl md:text-2xl`.
- **Body:** muted prose, optional.
- **Action:** dark CTA (Button.dark), optional.
- **Used in:** Trip Detail perdidos, Recebíveis ganhos sem plano,
  Dashboard won-without-plan.

## 6. Do's and Don'ts

These rules carry forward the strategic anti-references from PRODUCT.md.
If a screen violates one of these, it's wrong, even if it looks fine.

### Do:

- **Do** use hairline separators (`border-t border-border-hairline
  py-8 md:py-10`) between major sections. Never wrap sections in
  cards.
- **Do** apply mono to every number: currency, count, percentage,
  date, ID, phone. The mono rule is strict.
- **Do** use the Fraunces display role only for page H1 (editorial
  mode), section H2s in editorial tabs, hero-metric context lines,
  and InsightCallout headlines. Never for body copy.
- **Do** give each screen one editorial-weight metric that earns the
  eye. If two compete, one recedes.
- **Do** write copy in Brazilian Portuguese with direct verbs
  ("Captar 5 interessados esta semana", not "User engagement
  required"). Concrete, not corporate.
- **Do** separate filter pills by logical group with a vertical
  divider. Status and source are different concerns.
- **Do** use real-voice empty states. If a number is zero, the
  sub-line explains why or what to do — never a placeholder `—`.
- **Do** reserve `border-t border-border-hairline` for content sections
  only. Action footers (save rows), sticky bars, and destructive zones
  should use **margin-based separation** (`mt-8` / `mt-12`) instead of
  hairlines. When every element has the same separator, hierarchy flattens
  and inputs (themselves bottom-bordered) visually merge with section
  breaks.

### Don't:

- **Don't** wrap content in cards when a hairline section will do.
  Cards are reserved for genuinely contained units (Panel, Popover,
  Modal). Cards inside cards are always wrong.
- **Don't** use `shadow-*` utilities in product UI. Shadows are reserved
  for floating overlays (menus, popovers, modals). Depth comes from
  tonal layering.
- **Don't** put yellow on anything other than a primary CTA. Yellow is
  Passport Yellow. Not on metrics, not on bar fills, not on hover
  backgrounds. Its rarity is the point.
- **Don't** mix status and source in the same filter row without a
  visible divider. Different concerns, different visual rhythm.
- **Don't** use ALL-CAPS + tracked-letterspaced eyebrows above every
  section. One tracked eyebrow per logical section maximum (or zero
  — use the Fraunces Headline role for editorial section titles or a
  Manrope group label `text-sm font-medium text-muted-foreground` for
  grouped field labels). The eyebrow lock is the source of truth for
  a future ESLint rule that scans for `text-[10px]`/`text-[11px]`
  with `uppercase tracking-[0.2em]` inside the authenticated surface.
- **Don't** use identical card grids with icon + heading + text
  repeated endlessly. Tables and lists should differentiate by data
  importance (won leads recede, lost leads carry weight).
- **Don't** animate layout properties (width, height, padding, margin).
  Transform and opacity only, with exponential easing.
- **Don't** ship shadcn-default chrome. TripKit is not another SaaS
  cream clone. The Fraunces display role, the hairline sections, the
  terracota for problems, the mono for numbers — these are the
  difference. Lose them and the product becomes indistinguishable
  from any AI-generated admin panel.
- **Don't** put hairlines on action footers or destructive zones. The
  separator pattern (`border-t border-border-hairline py-8 md:py-10`)
  is for content sections. Forms end with a margin-gapped save bar;
  danger areas are separated by generous whitespace (`mt-12`), not
  another hairline. Hairline overuse creates "fatigue" — the visual
  language becomes flat and every element reads as equally important.