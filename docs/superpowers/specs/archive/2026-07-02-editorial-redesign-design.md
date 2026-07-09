# Editorial Redesign — Design Spec

> **Status:** Draft (post-brainstorming, pre-plan)
> **Date:** 2026-07-02
> **Evolves:** `docs/design.md` (locked since 2026-06-12). The current rules
> are the floor, not the ceiling. This spec extends the locked system with
> a display face, an editorial PageHeader mode, a hairline-section pattern,
> and one new Button variant. The doc itself is updated as a first-class
> deliverable in the same cycle (Migration step 1), not as a tail cleanup.

## Context

A design critique of three authenticated screens (Dashboard, Trip Detail,
Recebíveis) found multiple "AI slop" tells from the `frontend-design` skill's
DON'T list. The most impactful: the hero-metric template (big number + small
label, repeated 9× across 3 screens), identical card grids everywhere, lazy
empty-state placeholders (`—`), and a monotonous surface rhythm where every
section is a `rounded-2xl` Panel.

This spec defines a controlled evolution of the locked design system that
addresses those tells without throwing away the existing primitives
(`Button`, `Panel`, `PageHeader`, `EmptyState`, `TripSummary`) or the warm
cream + yellow palette that the brand has settled into.

## Aesthetic Direction

**Editorial Concierge × Operations Console.**

- **Editorial (C)**: Fraunces serif for headlines, section titles, and the
  single "hero" metric per screen. Asymmetric compositions, generous
  whitespace rhythm, real-voice microcopy.
- **Console (B)**: Geist Mono tabular numbers everywhere numerals appear
  (currency, counts, percentages, dates). Hairline separators instead of
  card containers. Dense, scannable rows.

The combination is intentional: editorial voice gives the brand warmth and
differentiation; console discipline keeps a dense CRM legible and fast.

### The one thing someone should remember

Every authenticated screen has **one editorial-weight metric that tells the
operator what matters today** — not nine competing KPI cards.

## Scope

- **In scope**: token updates in `globals.css`, three screen rewrites
  (`/dashboard`, `/trips/[tripId]` Resumo tab, `/recebíveis`), minimal
  primitive extensions (`Button` variant, `PageHeader` editorial mode).
- **Out of scope**: dark mode, other authed screens (Clientes, Viajantes,
  Settings, Form builder, etc.), domain/data-layer changes, routing changes,
  mobile-specific redesign (mobile adapts to the new components, no separate
  pass).

## What this evolves in `docs/design.md`

The locked doc is the starting point. This spec extends it deliberately —
nothing in the locked doc is silently violated.

| Locked rule | Evolution | Rationale |
|---|---|---|
| "Typography: Manrope. Do not introduce a second family." | Add **Fraunces** as `--font-display` (display role only). Body role stays Manrope. | Editorial differentiation; the body font staying Manrope preserves readability and brand familiarity. The "single body family" intent is preserved; we add a *display* role, not a second body font. |
| `PageHeader` title: `text-2xl font-semibold tracking-tight`. | New optional `editorial` mode: `text-5xl font-normal` in Fraunces. | Page titles become editorial anchors, not chrome labels. Default mode stays unchanged for non-editorial pages. |
| Shape scale: Panels are `rounded-2xl`; cards are `rounded-xl`. | **Preserved.** Panels that remain (e.g. trip detail right rail) keep their anatomy. The change is *which surfaces* use Panel vs. the new hairline-section pattern — not the shape tokens themselves. |

Rules **preserved unchanged**: yellow `--primary` (`#FFCC24`); single-primary
yellow per context; focus-visible/touch-target rules; `EmptyState` anatomy
(only copy patterns evolve); `TripSummary` component; shape scale; status
token mapping; placeholder rules (`href="#"` ban).

## Tokens (changes to `src/app/globals.css`)

### Add

```css
/* Display font: editorial headlines, section titles, hero metric context.
   Loaded via next/font in the root layout (same pattern as Manrope/Geist). */
--font-display: var(--font-fraunces), Fraunces, Georgia, serif;

/* Numeric font: all currency, counts, percentages, dates.
   Already loaded as --font-geist-mono; expose under the --font-mono alias
   that already exists in @theme inline. */
/* (no new token — --font-mono is already wired) */

/* Accent terracota: problems and "needs attention" affordances.
   Used for perda callouts, "sem plano" warnings, and the perda bar fill.
   NOT a status token (success/warning/info stay unchanged). */
--accent-terracota: oklch(62% 0.16 38);          /* ~#D9602A */
--accent-terracota-soft: oklch(62% 0.16 38 / 0.08);
--accent-terracota-line: oklch(62% 0.16 38 / 0.35);

/* Hairline separator: warm, not gray. Replaces border-subtle in the new
   hairline-section pattern. */
--border-hairline: oklch(20% 0.005 60 / 0.10);
```

### Preserve (no changes)

`--primary`, `--primary-hover`, `--primary-active`, `--background`,
`--foreground`, `--card`, `--muted`, `--border`, `--border-subtle`,
`--text-muted`, status tokens. The yellow stays at `#FFCC24`.

## Type System

Three roles, three faces:

| Role | Font | Weight | Used for |
|---|---|---|---|
| **Display** | Fraunces | 400 (regular), 400 italic for context lines | Page `<h1>`, section `<h2>`, hero-metric context line, insight callout headline |
| **Body** | Manrope | 400/500/600 | All body copy, labels, descriptions, button text, table cells |
| **Mono** | Geist Mono | 400/500 | **All numerals**: currency, counts, percentages, dates, IDs |

The mono rule is strict: if it's a number, it's Geist Mono. This is the
"Console" half of the direction — it gives the dashboard tabular discipline
without making the whole interface feel like a terminal.

## Layout Patterns

### Hairline Section (new pattern, not a new primitive)

The replacement for the KPI card grid. A `<section>` with
`border-t border-[var(--border-hairline)]` and generous vertical padding
(`py-8 md:py-10`). Content sits directly on the page background; the
separator is the structural cue, not a card outline.

Convention: every major scroll section on Dashboard / Trip Detail /
Recebíveis uses this pattern instead of a Panel. `Panel` is reserved for
content that needs to feel like a contained unit (e.g. trip detail right
rail "Status da viagem").

### Hero Metric (composition, not a primitive)

The replacement for the hero-metric card template. Built inline at the
section level:

- **Label**: `text-[10px] uppercase tracking-[0.2em] font-semibold text-muted-foreground`
- **Value**: Geist Mono, fluid `text-7xl md:text-8xl`, `font-medium tracking-[-0.04em]`
- **Context line**: Fraunces italic, `text-lg`, muted, with `<b>` for the
  entity name reference
- **Supporting actions**: a primary dark CTA + a `link`-variant Button

Only **one Hero Metric per screen**. If a second number needs to be visible,
it lives as a smaller supporting stat in a side column (Dashboard, Trip
Detail) or inline (Recebíveis), never as a peer card.

### Insight Callout (terracota)

For "needs attention" content: perda analysis, ganhos sem plano. A `<div>`
with `bg-[var(--accent-terracota-soft)] border-l-2 border-[var(--accent-terracota-line)]`
containing a small uppercase terracota label, a Fraunces headline, a body
line, and a `Button` (`dark` variant) CTA.

### Status Bar List (replaces Distribuição card)

Each status row is a grid: `[label 140px] [bar 1fr] [count 50px]`. The bar
is a 6px-tall track with a colored fill. Fill colors: Ganho uses
`bg-foreground` (the brand black), Perdido uses `bg-accent-terracota`,
others (Novo, Contactado, Em negociação) use `bg-muted-foreground/40`. No
card wrapping; rows are separated by hairlines.

**Yellow is never used as a bar fill.** Yellow is reserved for the primary
CTA per the locked `docs/design.md`. This rule applies in both the
Distribuição list and the Dashboard Pipeline mini-bars — Ganho is always
`bg-foreground` in bars, never yellow.

## CTA Hierarchy (refined)

The existing `Button` variants stay. Add **one** new variant:

- **`dark`** — `bg-foreground text-background hover:bg-foreground/90`.
  Reserved for the single most important **action** in a context where the
  yellow `default` variant is already used for **creation**.

The rule becomes: yellow (`default`) = primary creation CTA on a screen
("Criar viagem", "Criar registro"). Dark (`dark`) = the most important
reactive CTA in a hero or callout ("Criar plano pra Felipe", "Ver análise
de perdas"). Never both at the same priority level.

This preserves the "single yellow per context" rule from the locked
`docs/design.md`.

## Screen Designs

### 1. Dashboard (`/dashboard`)

**PageHeader (editorial mode)**

- Greeting title: "Bom dia, Felipe." in Fraunces, `text-5xl`.
- Subtitle: "2 viagens ativas · 3 ações pendentes" in Manrope, muted.
- Actions: outline "Filtrar" + yellow `default` "+ Criar viagem".

**Hero Metric section** (Hairline Section)

- Label: "A receber até sexta · 04 jul"
- Value: `R$ 480.000,00` (the trailing `,00` muted)
- Context line (Fraunces italic): "3 recebimentos de **BATATA COM ARROZ** ·
  2 ainda sem plano de pagamento"
- Dark CTA (`Button` `dark` variant): "Criar plano para Felipe →"
- Link: "Ver todos os 8 vencimentos"
- Side column (2 supporting stats stacked): Conversão 30d (30%),
  Novos interessados (0, with real-voice sub: "Convide via formulário público")

**Checklist section** (Hairline Section)

- Section title (Fraunces `text-2xl`): "3 passos pra fechar o mês"
- Right meta: "1 de 4 concluído"
- Rows (hairline-separated):
  - Completed: `01 ✓` mono prefix, strikethrough label, muted.
  - **Active**: highlighted with subtle yellow tint
    (`bg-primary/10` on the row, `font-medium` on the label), `02 →` mono
    prefix, inline outline Button on the right.
  - Pending: `03`/`04` muted prefix, muted label.

**Grupos ativos + Pipeline** (Hairline Section, 2-column)

- Left: "Suas viagens" (Fraunces `text-2xl`), "Ver todas →" link, then
  hairline-separated trip rows. Each row: mono letter prefix, name +
  meta line, right-aligned revenue + ocupação %.
- Right: "Pipeline" (Fraunces `text-2xl`), then status bars:
  - Em negociação · R$ 0 (empty bar)
  - Ganho (30d) · R$ 800k (`bg-foreground` fill, 80%)
  - Perdido · motivo preço · 7 · 100% (`bg-accent-terracota` fill, 70%)

**Removed from current Dashboard**: the 4-up and 3-up KPI card grids, the
"Perdas" card (its data moves into the Pipeline section), the
"Recebíveis: Próximos vencimentos" panel (its data moves into the Hero
Metric context line and the side-column supporting stats).

### 2. Trip Detail (`/trips/[tripId]`, Resumo tab)

**Header** (no Panel — direct on background)

- Breadcrumb row: "← Viagens"
- Title cluster: the trip name (e.g. `BATATA COM ARROZ`) rendered in
  Fraunces `text-5xl`. Whatever case the operator stored the name in is
  what renders — no CSS `uppercase` transform on the title. (If the
  stored name is already all-caps, it stays all-caps; if it's title-case,
  it stays title-case.)
- `Captando` yellow-soft pill, inline with the title.
- Meta line: "araguari · 7–13 jun 2026 · 20 vagas · criada há 4 semanas"
- Actions: outline "Ver formulário", outline "Copiar link", outline `···`.

**Tabs** (underline style, not pills)

- Resumo (active, `border-b-2 border-foreground font-semibold`) · Detalhes ·
  Formulário público · Interessados (`· 9` count in mono).

**Hero + Insight** (Hairline Section, 2-column)

- Left (Hero): label "Ocupação", value `10/20` in mono `text-8xl` (the
  `/20` part muted), Fraunces italic context "vagas preenchidas · 50%",
  body line with revenue previsto and per-vacancy math.
- Right (Insight Callout, terracota): label "Atenção · perdidos", Fraunces
  headline "7 interessados perdidos · 100% por preço.", body explaining
  the signal, dark CTA (`Button` `dark` variant) "Ver análise de perdas →".

**Distribuição por status** (Hairline Section, Status Bar List)

- Section title "Distribuição por status", right meta "9 interessados ·
  2 ativos".
- 5 rows (Novo, Contactado, Em negociação, Ganho, Perdido). Ganho row
  shows the inline mono `· R$ 800k` next to the label; Perdido row shows
  inline mono `· preço` in terracota. Bars colored per the Status Bar
  List convention.

**Próximos passos + Status da viagem** (Hairline Section, 2-column)

- Left: "Próximos passos" (Fraunces `text-2xl`), supporting copy with
  bold entities, yellow `default` "Compartilhar link público" + outline
  "Ver formulário".
- Right (Panel — preserved): "Status da viagem" with `Captando` in
  Fraunces, ocupação bar, receita previsto in mono, link público row
  with mono URL + outline "Copiar".

### 3. Recebíveis (`/recebíveis`)

**PageHeader** (editorial mode)

- Title: "Recebíveis" in Fraunces `text-5xl`.
- Description: "Acompanhe datas, valores e status dos pagamentos confirmados."
- No primary CTA (no creation action on this screen).

**Hero + supporting stats** (Hairline Section, 3-column)

- Hero (1.4fr): label "A receber este mês · julho", value `R$ 320.000,00`
  (trailing `,00` muted), Fraunces italic context "2 parcelas previstas ·
  nenhuma em atraso".
- Stat (1fr): "Em atraso", `R$ 0` muted, sub "Sem pendências".
- Stat (1fr): "Recebido este mês", `R$ 0` muted, sub "Ainda sem confirmações".

**Insight Callout** (terracota) — "Ganhos sem plano"

- Label "Atenção · ganhos sem plano", Fraunces headline "2 leads ganhos
  sem plano de pagamento."
- Per-row hairline list: name + trip + "ganho há X dias" · terracota-soft
  "Sem plano" pill · dark `Criar plano` Button.

**Filters + table** (existing pattern, refined)

- Filter pills: active pill is `bg-foreground text-background`, inactive
  are outline. Counts in mono.
- Search input: existing primitive, unchanged.
- Table: header row uppercase `text-[10px] tracking-[0.18em]`, body rows
  in Manrope, **all numeric cells in Geist Mono** (vencimento date and
  valor). Status pills unchanged.

## Microcopy Voice

- **Direct, Brazilian, warm.** "3 passos pra fechar o mês" not "Próximos
  passos (1 restante)". "A receber até sexta" not "Total a receber".
- **Real-voice empty states, never `—`.** If a number is 0, the sub-line
  explains why or what to do: "0 novos · Convide via formulário público".
- **Bold entity references in body copy.** The trip name, the lead name —
  these get `<b>` weight inside Fraunces-italic context lines so the eye
  catches the subject.
- **No emojis** (already enforced by locked `docs/design.md`).

## Migration Approach

Each commit ends green: lint, typecheck, test, build.

1. **Tokens** (single commit): add the new CSS variables to `globals.css`,
   wire Fraunces via `next/font` in the root layout. No visual change yet
   — existing components don't consume the new tokens.
2. **Primitive extensions** (single commit): add `Button` `dark` variant,
   add `PageHeader` `editorial` prop. Backwards-compatible; default
   behavior unchanged.
3. **`docs/design.md` evolution** (single commit): bring the locked doc in
   line with the new rules — typography now allows a Fraunces display role
   (body stays Manrope), PageHeader gains an editorial mode, hairline-section
   pattern + Hero Metric convention + Status Bar List pattern + Insight
   Callout pattern documented, Button gains `dark` variant. The rules are
   set *before* the screens that depend on them.
4. **Dashboard rewrite** (single commit): rewrite the dashboard page and
   its `_components` per this spec.
5. **Trip Detail rewrite** (single commit): rewrite the Resumo tab and
   its `_components` per this spec.
6. **Recebíveis rewrite** (single commit): rewrite the recebíveis page
   and its `_components` per this spec.

## Testing

- **Unit/integration**: existing vitest suite must pass unchanged except
  for snapshot updates where components changed. Coverage thresholds
  maintained.
- **A11y**: new patterns (hairline section, hero metric, insight callout)
  get `*.a11y.test.tsx` siblings verifying focus order, contrast (Fraunces
  italic on `#FCFAF4` must hit AA), and that the terracota callout is not
  the only signal for "perdido" (also conveyed by label text).
- **Visual**: no visual regression framework today; rely on the dogfood
  report per `docs/INDEX.md` lifecycle.

## Risks

- **Fraunces loading**: it's a variable font with several axes. Subset to
  the weights/opsz range we actually use (400 regular + italic, opsz 9–144)
  to keep the payload reasonable. Use `display: swap`.
- **Editorial mode creep**: if every page starts using `editorial` on
  PageHeader, the differentiation collapses. Keep it for Dashboard,
  Trip Detail, Recebíveis (the three redesigned screens); other authed
  pages keep the default chrome until a later cycle redesigns them.
- **Mono everywhere**: Geist Mono is narrow. Very long currency strings
  (R$ 1.234.567,89) need to wrap or truncate gracefully on mobile. Test
  with the longest realistic value.
- **Terracota vs. destructive**: the existing `destructive` token is for
  destructive actions (delete). Terracota is for *problems to react to*
  (perda, sem plano). They must not collide visually — keep destructive
  red, terracota warm-orange. Document in `docs/design.md` update.

## Out of Scope (explicit)

- Dark mode (light only this cycle).
- Other authed screens (Clientes, Viajantes, Settings, Form builder,
  Messages, etc.).
- Mobile-specific redesign (mobile adapts to new components; no separate
  pass).
- Domain/data-layer changes.
- Routing changes.
- New primitives beyond the `Button.dark` variant and `PageHeader.editorial`
  prop.
