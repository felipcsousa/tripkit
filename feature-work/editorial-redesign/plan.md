# Editorial Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Evolve TripKit's authenticated UI from card-grid AI-slop into an Editorial Concierge × Operations Console aesthetic — Fraunces display + Geist Mono numerals + hairline sections + 1 hero metric per screen — across Dashboard, Trip Detail, and Recebimentos.

**Architecture:** Token-first migration. Add CSS variables and font wiring (no visual change), extend `Button` and `PageHeader` primitives (backwards-compatible), evolve `docs/design.md` rules, then rewrite each of the 3 screens consuming the new tokens and patterns. Existing primitives (`Panel`, `EmptyState`, `TripSummary`) and existing palette (`#FCFAF4` cream, `#FFCC24` yellow) are preserved.

**Tech Stack:** Next.js 16 App Router, React 19, Tailwind v4, shadcn/ui (base-nova), next/font (Fraunces + Manrope + Geist Mono), Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-07-02-editorial-redesign-design.md`

---

## File Map

### Modify

- `src/app/layout.tsx` — wire Fraunces via next/font, add `--font-fraunces` variable to `<html>`.
- `src/app/globals.css` — add tokens: `--font-display`, `--accent-terracota` (+ soft + line), `--border-hairline`. Add utility classes: `.font-display`, `.font-mono`.
- `src/components/ui/button.tsx` — add `dark` variant to the `buttonVariants` cva.
- `src/components/layouts/page-header.tsx` — add optional `editorial?: boolean` prop; when true, title renders in Fraunces `text-5xl font-normal tracking-tight`.
- `docs/design.md` — evolve: typography section (add display role), PageHeader section (add editorial mode), new sections for Hairline Section / Hero Metric / Insight Callout / Status Bar List patterns, Button section (add dark variant), accent color section (terracota vs destructive).
- `docs/INDEX.md` — no change (no new archive entries yet).
- `CURRENT.md` — point to this cycle while active; cleared at archive time.
- `src/app/(app)/dashboard/page.tsx` — rewrite per spec §1.
- `src/app/(app)/dashboard/_components/dashboard-active-content.tsx` — rewrite to compose new sections (hero metric, checklist, grupos+pipeline).
- `src/app/(app)/trips/[tripId]/page.tsx` — keep as routing shell; the Resumo tab content is what changes.
- `src/app/(app)/trips/[tripId]/_components/trip-tabs.tsx` — restyle tabs (underline active, mono count).
- `src/app/(app)/recebimentos/page.tsx` — rewrite per spec §3.

### Create

- `src/app/(app)/dashboard/_components/dashboard-hero-metric.tsx` — the editorial hero metric section.
- `src/app/(app)/dashboard/_components/dashboard-checklist.tsx` — the "3 passos pra fechar o mês" section (replaces `OnboardingChecklist` usage with editorial styling).
- `src/app/(app)/dashboard/_components/dashboard-trips-pipeline.tsx` — the 2-column "Suas viagens" + "Pipeline" section.
- `src/app/(app)/trips/[tripId]/_components/trip-summary-tab.tsx` — the Resumo tab content (hero + insight + distribuição + próximos passos + status rail).
- `src/app/(app)/recebimentos/_components/recebimentos-hero.tsx` — hero metric + supporting stats.
- `src/app/(app)/recebimentos/_components/recebimentos-sem-plano.tsx` — terracota insight callout with per-row dark CTAs.
- `src/app/(app)/recebimentos/_components/recebimentos-table.tsx` — refined table with mono numerics.
- `src/components/ui/insight-callout.tsx` — small reusable wrapper for the terracota callout pattern (label + headline + body + action). Not a heavy primitive — a styled `<aside>` with the convention baked in.

### Delete (after screens no longer reference them)

- `src/components/dashboard/metric-cards.tsx` — the 4-up/3-up KPI card grid (replaced by hero metric).
- `src/components/dashboard/advanced-metrics.tsx` — the secondary KPI row (data moves into hero context + supporting stats).
- `src/components/dashboard/payments-table.tsx` — the "próximos vencimentos" panel (data moves into hero context line).
- `src/components/dashboard/pipeline.tsx` — the old pipeline card (replaced by dashboard-trips-pipeline).
- `src/components/dashboard/groups-table.tsx` — the old groups card (replaced by dashboard-trips-pipeline).
- `src/components/dashboard/onboarding-checklist.tsx` — replaced by dashboard-checklist (different styling, same data).

### Tests

Each new component gets a sibling `.test.tsx` verifying:
- Renders the expected structure (label, value, context).
- Numeric values render inside an element with `font-mono` (or the mono font-family applied).
- Dark CTAs use `Button` `dark` variant (assert on class substring).
- A11y: insight callouts are not the only signal (label text conveys the same info as color).

---

## Task 1: Tokens + Fraunces font wiring

**Files:**
- Modify: `src/app/layout.tsx`
- Modify: `src/app/globals.css`
- Test: `src/app/__tests__/tokens.test.ts` (new)

- [ ] **Step 1: Write failing test for token presence**

Create `src/app/__tests__/tokens.test.ts`:

```ts
import { describe, it, expect } from "vitest"
import fs from "node:fs"
import path from "node:path"

describe("design tokens", () => {
  const css = fs.readFileSync(
    path.resolve(process.cwd(), "src/app/globals.css"),
    "utf8"
  )

  it("exposes --font-display token", () => {
    expect(css).toContain("--font-display:")
  })

  it("exposes --accent-terracota tokens", () => {
    expect(css).toContain("--accent-terracota:")
    expect(css).toContain("--accent-terracota-soft:")
    expect(css).toContain("--accent-terracota-line:")
  })

  it("exposes --border-hairline token", () => {
    expect(css).toContain("--border-hairline:")
  })
})
```

And a layout test `src/app/__tests__/layout.test.tsx`:

```tsx
import { describe, it, expect } from "vitest"
import fs from "node:fs"
import path from "node:path"

describe("root layout", () => {
  const layout = fs.readFileSync(
    path.resolve(process.cwd(), "src/app/layout.tsx"),
    "utf8"
  )

  it("imports Fraunces from next/font/google", () => {
    expect(layout).toMatch(/import\s+\{\s*Fraunces\s*\}\s+from\s+"next\/font\/google"/)
  })

  it("applies the fraunces variable to html", () => {
    expect(layout).toContain("fraunces.variable")
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm run test -- src/app/__tests__/tokens.test.ts src/app/__tests__/layout.test.tsx`
Expected: FAIL — tokens and Fraunces import not present.

- [ ] **Step 3: Add Fraunces to layout.tsx**

In `src/app/layout.tsx`, add the import and the font definition alongside Manrope/Geist_Mono:

```tsx
import { Fraunces } from "next/font/google"

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
  weight: ["400"],
  style: ["normal", "italic"],
})
```

Update the `<html>` className to include `fraunces.variable`:

```tsx
className={`${manrope.variable} ${geistMono.variable} ${fraunces.variable} ${manrope.className} h-full antialiased`}
```

- [ ] **Step 4: Add tokens to globals.css**

In `src/app/globals.css`, inside `@theme inline { ... }`, add:

```css
--font-display: var(--font-fraunces), Fraunces, Georgia, serif;

--color-accent-terracota: var(--accent-terracota);
--color-accent-terracota-soft: var(--accent-terracota-soft);
--color-accent-terracota-line: var(--accent-terracota-line);
--color-border-hairline: var(--border-hairline);
```

In `:root { ... }`, add:

```css
--font-display: var(--font-fraunces), Fraunces, Georgia, serif;

--accent-terracota: oklch(62% 0.16 38);
--accent-terracota-soft: oklch(62% 0.16 38 / 0.08);
--accent-terracota-line: oklch(62% 0.16 38 / 0.35);

--border-hairline: oklch(20% 0.005 60 / 0.10);
```

In the `.dark { ... }` block, add equivalent dark tokens:

```css
--accent-terracota: oklch(65% 0.14 38);
--accent-terracota-soft: oklch(65% 0.14 38 / 0.12);
--accent-terracota-line: oklch(65% 0.14 38 / 0.45);
--border-hairline: oklch(80% 0.005 60 / 0.12);
```

In `@layer utilities { ... }`, add font helpers:

```css
.font-display { font-family: var(--font-display); }
.font-mono { font-family: var(--font-mono); }
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `npm run test -- src/app/__tests__/tokens.test.ts src/app/__tests__/layout.test.tsx`
Expected: PASS.

- [ ] **Step 6: Verify build still works**

Run: `npm run build`
Expected: build succeeds (Fraunces is wired but not consumed yet).

- [ ] **Step 7: Commit**

```bash
git add src/app/layout.tsx src/app/globals.css src/app/__tests__/
git commit -m "feat(design): add Fraunces display font + terracota/hairline tokens"
```

---

## Task 2: Button.dark variant

**Files:**
- Modify: `src/components/ui/button.tsx`
- Test: `src/components/ui/__tests__/button.test.tsx` (new)

- [ ] **Step 1: Write failing test**

Create `src/components/ui/__tests__/button.test.tsx`:

```tsx
import { describe, it, expect } from "vitest"
import { render } from "@testing-library/react"
import { Button } from "../button"

describe("Button dark variant", () => {
  it("applies bg-foreground class when variant is dark", () => {
    const { getByRole } = render(<Button variant="dark">Criar plano</Button>)
    const btn = getByRole("button")
    expect(btn.className).toContain("bg-foreground")
    expect(btn.className).toContain("text-background")
  })

  it("preserves default yellow variant when no variant passed", () => {
    const { getByRole } = render(<Button>Criar viagem</Button>)
    const btn = getByRole("button")
    expect(btn.className).toContain("bg-primary")
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- src/components/ui/__tests__/button.test.tsx`
Expected: FAIL — `dark` is not a valid variant.

- [ ] **Step 3: Add dark variant to button.tsx**

In `src/components/ui/button.tsx`, inside the `buttonVariants` cva `variants.variant` object, add after the `default` entry:

```tsx
dark: "bg-foreground text-background hover:bg-foreground/90 active:bg-foreground/95",
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test -- src/components/ui/__tests__/button.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/ui/button.tsx src/components/ui/__tests__/
git commit -m "feat(ui): add Button dark variant for critical reactive CTAs"
```

---

## Task 3: PageHeader editorial mode

**Files:**
- Modify: `src/components/layouts/page-header.tsx`
- Test: `src/components/layouts/__tests__/page-header.test.tsx` (new)

- [ ] **Step 1: Write failing test**

Create `src/components/layouts/__tests__/page-header.test.tsx`:

```tsx
import { describe, it, expect } from "vitest"
import { render } from "@testing-library/react"
import { PageHeader } from "../page-header"

describe("PageHeader editorial mode", () => {
  it("renders default chrome title by default", () => {
    const { getByRole } = render(<PageHeader title="Viagens" />)
    const h1 = getByRole("heading", { level: 1 })
    expect(h1.className).toContain("text-2xl")
    expect(h1.className).toContain("font-semibold")
    expect(h1.className).not.toContain("font-display")
  })

  it("renders editorial title when editorial prop is true", () => {
    const { getByRole } = render(<PageHeader title="Recebíveis" editorial />)
    const h1 = getByRole("heading", { level: 1 })
    expect(h1.className).toContain("text-5xl")
    expect(h1.className).toContain("font-display")
    expect(h1.className).toContain("font-normal")
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- src/components/layouts/__tests__/page-header.test.tsx`
Expected: FAIL — `editorial` prop does not exist.

- [ ] **Step 3: Add editorial prop to PageHeader**

In `src/components/layouts/page-header.tsx`:

```tsx
type PageHeaderProps = {
  title?: React.ReactNode
  description?: React.ReactNode
  primaryAction?: React.ReactNode
  secondaryAction?: React.ReactNode
  meta?: React.ReactNode
  hidePrimaryAction?: boolean
  editorial?: boolean
}

export function PageHeader({
  title,
  description,
  primaryAction,
  secondaryAction,
  meta,
  hidePrimaryAction = false,
  editorial = false,
}: PageHeaderProps) {
  const showPrimaryAction = !hidePrimaryAction && primaryAction !== undefined
  const hasActions = showPrimaryAction || secondaryAction !== undefined

  const titleClassName = editorial
    ? "font-display text-5xl font-normal tracking-tight"
    : "text-2xl font-semibold tracking-tight"

  return (
    <header className="flex flex-wrap items-start justify-between gap-3 md:gap-4">
      <div className="min-w-0 flex-1">
        <h1 className={titleClassName}>{title}</h1>
        {description !== undefined && (
          <p className="mt-1 text-sm text-muted-foreground max-w-2xl">{description}</p>
        )}
      </div>
      {hasActions && (
        <div className="flex flex-wrap items-center gap-2">
          {showPrimaryAction && primaryAction}
          {secondaryAction}
        </div>
      )}
      {meta !== undefined && <div className="mt-3 w-full">{meta}</div>}
    </header>
  )
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test -- src/components/layouts/__tests__/page-header.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/layouts/page-header.tsx src/components/layouts/__tests__/
git commit -m "feat(layouts): add PageHeader editorial mode (Fraunces display)"
```

---

## Task 4: InsightCallout primitive

**Files:**
- Create: `src/components/ui/insight-callout.tsx`
- Test: `src/components/ui/__tests__/insight-callout.test.tsx` (new)

- [ ] **Step 1: Write failing test**

Create `src/components/ui/__tests__/insight-callout.test.tsx`:

```tsx
import { describe, it, expect } from "vitest"
import { render } from "@testing-library/react"
import { InsightCallout } from "../insight-callout"

describe("InsightCallout", () => {
  it("renders label, headline, and children", () => {
    const { getByText } = render(
      <InsightCallout label="Atenção · perdidos" headline="7 interessados perdidos.">
        Body explanation.
      </InsightCallout>
    )
    expect(getByText("Atenção · perdidos")).toBeTruthy()
    expect(getByText("7 interessados perdidos.")).toBeTruthy()
    expect(getByText("Body explanation.")).toBeTruthy()
  })

  it("uses terracota token via accent-terracota class", () => {
    const { container } = render(
      <InsightCallout label="x" headline="y">z</InsightCallout>
    )
    const aside = container.querySelector("aside")
    expect(aside?.className).toContain("bg-accent-terracota-soft")
    expect(aside?.className).toContain("border-accent-terracota-line")
  })

  it("label text conveys meaning (not color-only)", () => {
    const { getByText } = render(
      <InsightCallout label="Atenção · perdidos" headline="x">y</InsightCallout>
    )
    expect(getByText("Atenção · perdidos")).toBeTruthy()
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- src/components/ui/__tests__/insight-callout.test.tsx`
Expected: FAIL — module not found.

- [ ] **Step 3: Create InsightCallout**

Create `src/components/ui/insight-callout.tsx`:

```tsx
import * as React from "react"
import { cn } from "@/lib/utils"

type InsightCalloutProps = {
  label: string
  headline: React.ReactNode
  children?: React.ReactNode
  action?: React.ReactNode
  className?: string
}

export function InsightCallout({
  label,
  headline,
  children,
  action,
  className,
}: InsightCalloutProps) {
  return (
    <aside
      className={cn(
        "border-l-2 border-accent-terracota-line bg-accent-terracota-soft p-5 md:p-6",
        className
      )}
    >
      <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-accent-terracota">
        {label}
      </div>
      <div className="font-display mt-2 text-xl font-normal leading-tight md:text-2xl">
        {headline}
      </div>
      {children !== undefined && (
        <div className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {children}
        </div>
      )}
      {action !== undefined && <div className="mt-4">{action}</div>}
    </aside>
  )
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test -- src/components/ui/__tests__/insight-callout.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/ui/insight-callout.tsx src/components/ui/__tests__/
git commit -m "feat(ui): add InsightCallout primitive (terracota needs-attention pattern)"
```

---

## Task 5: Evolve docs/design.md

**Files:**
- Modify: `docs/design.md`

This is a documentation-only commit. No tests; verification is visual review of the doc.

- [ ] **Step 1: Update the status header**

Change the blockquote at the top of `docs/design.md` from:

```
> **Status:** Locked since cycle 2 (2026-06-12). The primitives are shipped in
> `src/components/layouts/page-header.tsx`, `src/components/ui/panel-action-link.tsx`,
> `src/components/ui/empty-state.tsx`, and `src/components/trips/trip-summary.tsx`.
```

to:

```
> **Status:** Evolving since the editorial-redesign cycle (2026-07-02).
> The locked primitives from cycle 2 (2026-06-12) remain the floor:
> `PageHeader`, `PanelActionLink`, `EmptyState`, `TripSummary`. The
> editorial-redesign cycle adds a display type role, an editorial
> PageHeader mode, a `Button` dark variant, the `InsightCallout`
> primitive, and the Hairline Section / Hero Metric / Status Bar List
> patterns. See `docs/superpowers/specs/2026-07-02-editorial-redesign-design.md`.
```

- [ ] **Step 2: Update Foundation > Typography**

Replace the existing typography bullet:

```
- **Typography**: Manrope. Set globally on `<html>` via `--font-sans` /
  `--font-heading` in `globals.css`. Do not introduce a second family.
```

with:

```
- **Typography**: three roles, three faces.
  - **Body** (`--font-sans`, `--font-heading`): Manrope. Set globally on
    `<html>` in `globals.css`. Used for all body copy, labels, descriptions,
    button text, table cells. This is the only body family.
  - **Display** (`--font-display`): Fraunces. Used **only** for editorial
    moments — `PageHeader` titles in editorial mode, section `<h2>` titles
    inside redesigned screens, the Hero Metric context line, and Insight
    Callout headlines. Apply via the `.font-display` utility or the
    `PageHeader editorial` prop. Do not use Fraunces for body copy.
  - **Mono** (`--font-mono`): Geist Mono. Used for **all numerals** —
    currency, counts, percentages, dates, IDs. Apply via the `.font-mono`
    utility. If it's a number, it's mono.
```

- [ ] **Step 3: Add new sections for the editorial patterns**

Append a new top-level section after the "Shape Scale" section:

```markdown
## Editorial Patterns (added 2026-07-02)

These patterns replace the card-grid habit on redesigned screens
(Dashboard, Trip Detail Resumo, Recebimentos). They are not required on
screens that have not been redesigned yet.

### Hairline Section

The replacement for wrapping every section in a `Panel`. A `<section>`
with `border-t border-border-hairline py-8 md:py-10`. Content sits
directly on the page background; the hairline separator is the structural
cue.

Use Hairline Section for major scroll sections on redesigned screens.
Reserve `Panel` for content that needs to feel like a contained unit
(e.g. the trip detail "Status da viagem" right rail).

### Hero Metric

The replacement for the hero-metric card template (big number + small
label repeated as identical cards). One per screen, composed inline:

- **Label**: `text-[10px] font-semibold uppercase tracking-[0.2em]
  text-muted-foreground`.
- **Value**: `.font-mono text-7xl md:text-8xl font-medium tracking-[-0.04em]`.
  Trailing decimals (`,00`) wrap in a `text-muted-foreground` span.
- **Context line**: `.font-display italic text-lg text-muted-foreground`.
  Entity names inside get `<b>` weight.
- **Supporting stats**: smaller mono numbers in a side column, never as
  peer cards.

Only one Hero Metric per screen. Yellow is never used as a bar fill;
Ganho bars use `bg-foreground`, Perdido bars use `bg-accent-terracota`.

### Insight Callout

For "needs attention" content. Use the `InsightCallout` primitive
(`src/components/ui/insight-callout.tsx`). Terracota accent
(`--accent-terracota`), reserved for problems to react to (perda
analysis, ganhos sem plano). Distinct from `--destructive` (red, for
destructive actions like delete).

### Status Bar List

For distributions (e.g. "Distribuição por status"). Each row is a grid:
`[label 140px] [bar 1fr] [count 50px]`. The bar is a 6px-tall track.
Fill colors: Ganho `bg-foreground`, Perdido `bg-accent-terracota`,
others `bg-muted-foreground/40`. Yellow is never a bar fill.
```

- [ ] **Step 4: Update CTA Hierarchy section**

In the existing "CTA Hierarchy" section, after the `default` bullet, insert:

```markdown
- **`dark`** — `bg-foreground text-background hover:bg-foreground/90`.
  Reserved for the single most important **reactive** CTA in a context
  where the yellow `default` is already used for **creation**. Example:
  on the Dashboard, `default` is "+ Criar viagem" (creation); `dark` is
  "Criar plano para Felipe →" (reactive, in the hero metric). Never
  render yellow and dark at the same priority level.
```

- [ ] **Step 5: Update PageHeader section**

In the "Page Header Anatomy" section, after the existing "Title" bullet, add:

```markdown
- **Editorial mode** (`editorial` prop): when true, title renders as
  `font-display text-5xl font-normal tracking-tight` instead of the
  default `text-2xl font-semibold tracking-tight`. Use on redesigned
  screens (Dashboard, Trip Detail, Recebimentos). Default mode stays
  unchanged for non-redesigned screens.
```

- [ ] **Step 6: Commit**

```bash
git add docs/design.md
git commit -m "docs(design): evolve design.md for editorial-redesign patterns"
```

---

## Task 6: Dashboard rewrite

**Files:**
- Modify: `src/app/(app)/dashboard/page.tsx`
- Modify: `src/app/(app)/dashboard/_components/dashboard-active-content.tsx`
- Create: `src/app/(app)/dashboard/_components/dashboard-hero-metric.tsx`
- Create: `src/app/(app)/dashboard/_components/dashboard-checklist.tsx`
- Create: `src/app/(app)/dashboard/_components/dashboard-trips-pipeline.tsx`
- Test: `src/app/(app)/dashboard/_components/__tests__/dashboard-hero-metric.test.tsx` (new)

This task is large. Break into sub-commits if it gets unwieldy, but the
goal is one cohesive dashboard rewrite.

- [ ] **Step 1: Read the current dashboard data shape**

Run: `cat src/domains/dashboard/index.ts | head -60`
Confirm: what fields does `loadDashboardData()` return? The new components
consume the same data — no domain changes.

Key fields expected (verify before writing components):
- `metrics.publishedCount`, `metrics.conversionRate`, `metrics.revenueMonth`,
  `metrics.pipelineValue`, `metrics.newLeadsCount`, `metrics.followUpsPending`,
  `metrics.travelersClosedCount`, `metrics.paymentsThisMonth`
- `receivables.nextInstallments[]` with `dueDate`, `amount`, `tripName`, `submissionName`
- `trips[]` with `id`, `name`, `destination`, `departureDate`, `slotsTotal`,
  `slotsFilled`, `revenue`, `status`
- `onboardingSteps[]` from `buildOnboardingSteps(data)`
- `lossReasons[]` with `reason`, `count`, `percentage`

- [ ] **Step 2: Write failing test for DashboardHeroMetric**

Create `src/app/(app)/dashboard/_components/__tests__/dashboard-hero-metric.test.tsx`:

```tsx
import { describe, it, expect } from "vitest"
import { render } from "@testing-library/react"
import { DashboardHeroMetric } from "../dashboard-hero-metric"

const props = {
  label: "A receber até sexta · 04 jul",
  value: "R$ 480.000",
  valueSuffix: ",00",
  context: <>3 recebimentos de <b>BATATA COM ARROZ</b></>,
  darkActionLabel: "Criar plano para Felipe",
  darkActionHref: "/recebimentos",
  linkLabel: "Ver todos os 8 vencimentos",
  linkHref: "/recebimentos",
  supportingStats: [
    { label: "Conversão 30d", value: "30%" },
    { label: "Novos interessados", value: "0", sub: "Convide via formulário público" },
  ],
}

describe("DashboardHeroMetric", () => {
  it("renders label and value", () => {
    const { getByText } = render(<DashboardHeroMetric {...props} />)
    expect(getByText("A receber até sexta · 04 jul")).toBeTruthy()
    expect(getByText("R$ 480.000")).toBeTruthy()
  })

  it("renders value in mono font", () => {
    const { getByText } = render(<DashboardHeroMetric {...props} />)
    const value = getByText("R$ 480.000")
    expect(value.className).toContain("font-mono")
  })

  it("renders context line in display font", () => {
    const { container } = render(<DashboardHeroMetric {...props} />)
    const context = container.querySelector(".font-display.italic")
    expect(context).toBeTruthy()
  })
})
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npm run test -- dashboard-hero-metric`
Expected: FAIL — module not found.

- [ ] **Step 4: Create DashboardHeroMetric**

Create `src/app/(app)/dashboard/_components/dashboard-hero-metric.tsx`:

```tsx
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

type SupportingStat = {
  label: string
  value: string
  sub?: string
}

type DashboardHeroMetricProps = {
  label: string
  value: string
  valueSuffix?: string
  context: React.ReactNode
  darkActionLabel: string
  darkActionHref: string
  linkLabel: string
  linkHref: string
  supportingStats: SupportingStat[]
}

export function DashboardHeroMetric({
  label,
  value,
  valueSuffix,
  context,
  darkActionLabel,
  darkActionHref,
  linkLabel,
  linkHref,
  supportingStats,
}: DashboardHeroMetricProps) {
  return (
    <div className="grid grid-cols-1 gap-8 py-8 md:grid-cols-[1.4fr_1fr] md:gap-12 md:py-10">
      <div>
        <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
          {label}
        </div>
        <div className="font-mono mt-3 text-7xl font-medium leading-[0.95] tracking-[-0.04em] md:text-8xl">
          {value}
          {valueSuffix && <span className="text-muted-foreground">{valueSuffix}</span>}
        </div>
        <div className="font-display mt-2 max-w-md text-lg italic text-muted-foreground">
          {context}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button variant="dark" render={<Link href={darkActionHref} />}>
            {darkActionLabel}
          </Button>
          <Button variant="link" render={<Link href={linkHref} />}>
            {linkLabel}
          </Button>
        </div>
      </div>
      <div className="flex flex-col gap-6 pt-2">
        {supportingStats.map((stat) => (
          <div key={stat.label}>
            <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
              {stat.label}
            </div>
            <div className="font-mono mt-1 text-3xl font-medium">{stat.value}</div>
            {stat.sub && (
              <div className="mt-1 text-xs text-muted-foreground">{stat.sub}</div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npm run test -- dashboard-hero-metric`
Expected: PASS.

- [ ] **Step 6: Create DashboardChecklist**

Create `src/app/(app)/dashboard/_components/dashboard-checklist.tsx`. This
replaces the styling of `OnboardingChecklist` while consuming the same step
shape. Inspect `src/components/dashboard/onboarding-checklist.tsx` first to
match the step type (expected: `{ id, label, completed, href? }`).

```tsx
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export type ChecklistStep = {
  id: string
  label: string
  completed: boolean
  href?: string
  actionLabel?: string
}

type DashboardChecklistProps = {
  title: string
  steps: ChecklistStep[]
}

export function DashboardChecklist({ title, steps }: DashboardChecklistProps) {
  const completed = steps.filter((s) => s.completed).length
  const remaining = steps.length - completed
  const activeStep = steps.find((s) => !s.completed)

  return (
    <section className="border-t border-border-hairline py-8 md:py-10">
      <div className="mb-4 flex items-baseline justify-between">
        <h2 className="font-display text-2xl font-normal">{title}</h2>
        <span className="text-xs text-muted-foreground">
          {completed} de {steps.length} concluído
        </span>
      </div>
      <div className="flex flex-col">
        {steps.map((step, i) => {
          const isActive = step.id === activeStep?.id
          const prefix = String(i + 1).padStart(2, "0")
          return (
            <div
              key={step.id}
              className={cn(
                "flex items-center gap-4 border-t border-border-hairline py-3.5",
                isActive && "bg-primary/10 -ml-3 pl-3"
              )}
            >
              <span
                className={cn(
                  "font-mono text-sm",
                  step.completed || isActive ? "text-foreground" : "text-muted-foreground/60"
                )}
              >
                {step.completed ? `${prefix} ✓` : isActive ? `${prefix} →` : prefix}
              </span>
              <span
                className={cn(
                  "flex-1",
                  step.completed && "text-muted-foreground line-through",
                  isActive && "font-medium",
                  !step.completed && !isActive && "text-muted-foreground"
                )}
              >
                {step.label}
              </span>
              {isActive && step.href && step.actionLabel && (
                <Button variant="outline" size="sm" render={<Link href={step.href} />}>
                  {step.actionLabel}
                </Button>
              )}
            </div>
          )
        })}
      </div>
    </section>
  )
}
```

- [ ] **Step 7: Create DashboardTripsPipeline**

Create `src/app/(app)/dashboard/_components/dashboard-trips-pipeline.tsx`.
This combines "Suas viagens" + "Pipeline" into one hairline section.

Inspect the current `groups-table.tsx` and `pipeline.tsx` first to match
the data shapes (trip rows, loss reasons). The new component consumes the
same data.

```tsx
import Link from "next/link"
import { cn } from "@/lib/utils"

type TripRow = {
  id: string
  name: string
  destination: string
  departureDate: string
  slotsTotal: number
  slotsFilled: number
  revenue: number
  status: string
}

type PipelineBar = {
  label: string
  value: string
  count?: string
  fillPercent: number
  fillClass: "foreground" | "terracota" | "muted"
}

type DashboardTripsPipelineProps = {
  trips: TripRow[]
  pipeline: PipelineBar[]
}

export function DashboardTripsPipeline({
  trips,
  pipeline,
}: DashboardTripsPipelineProps) {
  return (
    <section className="grid grid-cols-1 gap-8 border-t border-border-hairline py-8 md:grid-cols-[1.5fr_1fr] md:gap-12 md:py-10">
      <div>
        <div className="mb-4 flex items-baseline justify-between">
          <h2 className="font-display text-2xl font-normal">Suas viagens</h2>
          <Link
            href="/trips"
            className="text-xs text-foreground underline underline-offset-4"
          >
            Ver todas →
          </Link>
        </div>
        <div>
          {trips.map((trip, i) => {
            const letter = String.fromCharCode(65 + i)
            const pct = trip.slotsTotal > 0
              ? Math.round((trip.slotsFilled / trip.slotsTotal) * 100)
              : 0
            return (
              <Link
                key={trip.id}
                href={`/trips/${trip.id}`}
                className="flex items-center justify-between border-t border-border-hairline py-4 first:border-t-0"
              >
                <div className="flex gap-3.5">
                  <span className="font-mono text-xs text-muted-foreground">{letter}</span>
                  <div>
                    <div className="text-sm font-semibold">{trip.name}</div>
                    <div className="mt-0.5 text-xs text-muted-foreground">
                      {trip.destination} · {trip.slotsFilled}/{trip.slotsTotal} vagas · {trip.status}
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-mono text-sm">R$ {trip.revenue.toLocaleString("pt-BR")}</div>
                  <div className="font-mono text-xs text-muted-foreground">{pct}% ocupado</div>
                </div>
              </Link>
            )
          })}
        </div>
      </div>
      <div>
        <h2 className="font-display mb-4 text-2xl font-normal">Pipeline</h2>
        <div className="flex flex-col gap-3.5">
          {pipeline.map((bar) => (
            <div key={bar.label}>
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>{bar.label}</span>
                <span className="font-mono">
                  {bar.value}
                  {bar.count && ` · ${bar.count}`}
                </span>
              </div>
              <div className="mt-1.5 h-1.5 bg-muted">
                <div
                  className={cn(
                    "h-full",
                    bar.fillClass === "foreground" && "bg-foreground",
                    bar.fillClass === "terracota" && "bg-accent-terracota",
                    bar.fillClass === "muted" && "bg-muted-foreground/40"
                  )}
                  style={{ width: `${bar.fillPercent}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
```

- [ ] **Step 8: Rewrite dashboard-active-content.tsx**

Replace the body of `src/app/(app)/dashboard/_components/dashboard-active-content.tsx`
to compose the three new sections. Inspect the current file first to match
the incoming `data` prop type.

The new structure:

```tsx
import { DashboardHeroMetric } from "./dashboard-hero-metric"
import { DashboardChecklist } from "./dashboard-checklist"
import { DashboardTripsPipeline } from "./dashboard-trips-pipeline"
import type { DashboardData } from "@/domains/dashboard"
import { buildOnboardingSteps } from "@/domains/dashboard"

export function DashboardActiveContent({ data }: { data: DashboardData }) {
  const steps = buildOnboardingSteps(data)
  // Adapt domain data into the view shapes the new components expect.
  // Exact field mapping depends on what loadDashboardData() returns —
  // inspect src/domains/dashboard/index.ts before writing this.
  const heroProps = { /* map from data.metrics + data.receivables */ }
  const trips = data.trips.map(/* adapt to TripRow */)
  const pipeline = [ /* map from data.metrics + data.lossReasons */ ]

  return (
    <>
      <DashboardHeroMetric {...heroProps} />
      <DashboardChecklist title="3 passos pra fechar o mês" steps={steps} />
      <DashboardTripsPipeline trips={trips} pipeline={pipeline} />
    </>
  )
}
```

- [ ] **Step 9: Rewrite dashboard/page.tsx**

Update `src/app/(app)/dashboard/page.tsx` to use the editorial PageHeader:

```tsx
import Link from "next/link"
import { Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/layouts/page-header"
import { buildOnboardingSteps } from "@/domains/dashboard"
import { loadDashboardData } from "@/domains/dashboard/server"
import { DashboardEmptyState } from "./_components/dashboard-empty-state"
import { DashboardActiveContent } from "./_components/dashboard-active-content"

export default async function DashboardPage() {
  const data = await loadDashboardData()

  if (data.isFirstRun) {
    return (
      <div className="space-y-6 md:space-y-8">
        <PageHeader
          title="Bom dia."
          description="Comece criando sua primeira viagem para captar viajantes."
          editorial
          hidePrimaryAction
        />
        <DashboardEmptyState />
      </div>
    )
  }

  const headerDescription = `${data.metrics.publishedCount} ${
    data.metrics.publishedCount === 1 ? "viagem ativa" : "viagens ativas"
  } · ${buildOnboardingSteps(data).filter((s) => !s.completed).length} ações pendentes`

  const primaryAction = (
    <Button render={<Link href="/trips/new" />}>
      <Plus />
      Criar viagem
    </Button>
  )

  return (
    <div className="space-y-6 md:space-y-8">
      <PageHeader
        title="Bom dia, Felipe."
        description={headerDescription}
        primaryAction={primaryAction}
        editorial
      />
      <DashboardActiveContent data={data} />
    </div>
  )
}
```

- [ ] **Step 10: Run full test suite + lint + typecheck + build**

Run: `npm run lint && npm run typecheck && npm run test && npm run build`
Expected: all pass. Existing dashboard tests may need snapshot updates —
update them in the same commit.

- [ ] **Step 11: Commit**

```bash
git add src/app/\(app\)/dashboard/
git commit -m "feat(dashboard): rewrite to editorial Concierge × Console aesthetic"
```

---

## Task 7: Trip Detail Resumo rewrite

**Files:**
- Modify: `src/app/(app)/trips/[tripId]/page.tsx` (or the Resumo tab component it renders)
- Modify: `src/app/(app)/trips/[tripId]/_components/trip-tabs.tsx`
- Create: `src/app/(app)/trips/[tripId]/_components/trip-summary-tab.tsx`

Inspect the current trip detail structure first — the `page.tsx` is only 12
lines and likely renders `<TripTabs>`. The Resumo tab content is what changes.

- [ ] **Step 1: Inspect trip detail structure**

Run: `cat src/app/\(app\)/trips/\[tripId\]/page.tsx src/app/\(app\)/trips/\[tripId\]/_components/trip-tabs.tsx`
Identify: where does the Resumo tab content live? What data does it receive?

- [ ] **Step 2: Write failing test for TripSummaryTab structure**

Create `src/app/(app)/trips/[tripId]/_components/__tests__/trip-summary-tab.test.tsx`:

```tsx
import { describe, it, expect } from "vitest"
import { render } from "@testing-library/react"
import { TripSummaryTab } from "../trip-summary-tab"

// Minimal mock props — adjust to actual shape after inspecting the domain.
const props = {
  tripName: "BATATA COM ARROZ",
  destination: "araguari",
  statusLabel: "Captando",
  departureDate: "2026-06-07",
  slotsFilled: 10,
  slotsTotal: 20,
  revenuePrevista: 826248.20,
  pricePerSlot: 41312.41,
  perdidosCount: 7,
  perdidosMotivo: "preço",
  distribution: [
    { label: "Novo", count: 0 },
    { label: "Contactado", count: 0 },
    { label: "Em negociação", count: 0 },
    { label: "Ganho", count: 2, revenue: 800000 },
    { label: "Perdido", count: 7, motivo: "preço" },
  ],
  publicLink: "trip.kit/t/batata-com-arroz",
}

describe("TripSummaryTab", () => {
  it("renders trip name in display font", () => {
    const { getByText } = render(<TripSummaryTab {...props} />)
    const name = getByText("BATATA COM ARROZ")
    expect(name.className).toContain("font-display")
  })

  it("renders ocupação hero metric in mono", () => {
    const { getByText } = render(<TripSummaryTab {...props} />)
    const value = getByText("10")
    expect(value.className).toContain("font-mono")
  })

  it("renders perdidos insight callout with terracota", () => {
    const { container } = render(<TripSummaryTab {...props} />)
    const callout = container.querySelector("aside")
    expect(callout?.className).toContain("border-accent-terracota-line")
  })
})
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npm run test -- trip-summary-tab`
Expected: FAIL.

- [ ] **Step 4: Create TripSummaryTab**

Create `src/app/(app)/trips/[tripId]/_components/trip-summary-tab.tsx`:

```tsx
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { InsightCallout } from "@/components/ui/insight-callout"
import { cn } from "@/lib/utils"

type DistributionRow = {
  label: string
  count: number
  revenue?: number
  motivo?: string
}

type TripSummaryTabProps = {
  tripName: string
  destination: string
  statusLabel: string
  departureDate: string
  slotsFilled: number
  slotsTotal: number
  revenuePrevista: number
  pricePerSlot: number
  perdidosCount: number
  perdidosMotivo: string
  distribution: DistributionRow[]
  publicLink: string
}

export function TripSummaryTab(props: TripSummaryTabProps) {
  const {
    tripName, destination, statusLabel, departureDate,
    slotsFilled, slotsTotal, revenuePrevista, pricePerSlot,
    perdidosCount, perdidosMotivo, distribution, publicLink,
  } = props

  const ocupacaoPct = slotsTotal > 0 ? Math.round((slotsFilled / slotsTotal) * 100) : 0
  const maxCount = Math.max(...distribution.map((d) => d.count), 1)

  return (
    <>
      {/* Hero + Insight */}
      <section className="grid grid-cols-1 gap-8 border-t border-border-hairline py-8 md:grid-cols-[1.3fr_1fr] md:gap-12 md:py-10">
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            Ocupação
          </div>
          <div className="mt-2.5 flex items-baseline gap-4">
            <div className="font-mono text-8xl font-medium leading-[0.95] tracking-[-0.04em]">
              {slotsFilled}
              <span className="text-muted-foreground">/{slotsTotal}</span>
            </div>
            <div className="font-display text-xl italic text-muted-foreground">
              vagas preenchidas · {ocupacaoPct}%
            </div>
          </div>
          <div className="mt-3 max-w-md text-sm leading-relaxed text-muted-foreground">
            Receita prevista de{" "}
            <b className="font-mono text-sm">
              R$ {revenuePrevista.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
            </b>{" "}
            a {slotsTotal} vagas × R$ {pricePerSlot.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}.
            Faltam {slotsTotal - slotsFilled} vagas pra ocupar.
          </div>
        </div>
        <InsightCallout
          label="Atenção · perdidos"
          headline={`${perdidosCount} interessados perdidos · 100% por ${perdidosMotivo}.`}
          action={
            <Button variant="dark" size="sm">
              Ver análise de perdas →
            </Button>
          }
        >
          Todos citaram {perdidosMotivo} como motivo. Considerar ajustar
          parcelamento ou valor da vacância.
        </InsightCallout>
      </section>

      {/* Distribuição por status */}
      <section className="border-t border-border-hairline py-8 md:py-10">
        <div className="mb-5 flex items-baseline justify-between">
          <h2 className="font-display text-2xl font-normal">Distribuição por status</h2>
          <span className="text-xs text-muted-foreground">
            {distribution.reduce((sum, d) => sum + d.count, 0)} interessados ·{" "}
            {distribution.find((d) => d.label === "Ganho")?.count ?? 0} ativos
          </span>
        </div>
        <div>
          {distribution.map((row) => {
            const fillPct = (row.count / maxCount) * 100
            const isGanho = row.label === "Ganho"
            const isPerdido = row.label === "Perdido"
            return (
              <div
                key={row.label}
                className="grid grid-cols-[140px_1fr_50px] items-center gap-4 border-t border-border-hairline py-3"
              >
                <div className="text-sm">
                  {row.label}
                  {isGanho && row.revenue && (
                    <span className="font-mono ml-1.5 text-xs text-muted-foreground">
                      · R$ {Math.round(row.revenue / 1000)}k
                    </span>
                  )}
                  {isPerdido && (
                    <span className="font-mono ml-1.5 text-xs text-accent-terracota">
                      · {row.motivo}
                    </span>
                  )}
                </div>
                <div className="h-1.5 bg-muted">
                  <div
                    className={cn(
                      "h-full",
                      isGanho && "bg-foreground",
                      isPerdido && "bg-accent-terracota",
                      !isGanho && !isPerdido && "bg-muted-foreground/40"
                    )}
                    style={{ width: `${fillPct}%` }}
                  />
                </div>
                <div
                  className={cn(
                    "font-mono text-right text-sm",
                    isPerdido ? "text-accent-terracota" : isGanho ? "font-semibold" : "text-muted-foreground"
                  )}
                >
                  {row.count}
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {/* Próximos passos + Status da viagem */}
      <section className="grid grid-cols-1 gap-8 border-t border-border-hairline py-8 md:grid-cols-[1fr_320px] md:gap-12 md:py-10">
        <div>
          <h2 className="font-display mb-4 text-2xl font-normal">Próximos passos</h2>
          <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
            Sua viagem está captando. Compartilhe o link público para receber
            manifestações de interesse. Você tem{" "}
            <b>{distribution.find((d) => d.label === "Ganho")?.count ?? 0} ganhos confirmados</b> —
            considere criar planos de pagamento pra acelerar a receita.
          </p>
          <div className="mt-4 flex flex-wrap gap-2.5">
            <Button render={<Link href={`/trips/${publicLink}`} />}>
              Compartilhar link público
            </Button>
            <Button variant="outline">Ver formulário</Button>
          </div>
        </div>
        <div className="border border-border-subtle p-6">
          <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            Status da viagem
          </div>
          <div className="mt-2.5 flex items-baseline gap-2.5">
            <span className="font-display text-xl font-normal">{statusLabel}</span>
          </div>
          <div className="mt-4 text-xs text-muted-foreground">Ocupação</div>
          <div className="font-mono mt-1 text-2xl">{ocupacaoPct}%</div>
          <div className="mb-4 mt-1.5 h-1 bg-muted">
            <div className="h-full bg-primary" style={{ width: `${ocupacaoPct}%` }} />
          </div>
          <div className="text-xs text-muted-foreground">Receita prevista</div>
          <div className="font-mono mt-1 text-xl">
            R$ {revenuePrevista.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
          </div>
          <div className="mt-0.5 text-xs text-muted-foreground">
            {slotsTotal} vagas × R$ {pricePerSlot.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
          </div>
          <div className="mt-4 border-t border-border-subtle pt-4">
            <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
              Link público
            </div>
            <div className="mt-2 flex items-center gap-2">
              <span className="font-mono flex-1 truncate text-xs text-muted-foreground">
                {publicLink}
              </span>
              <Button variant="outline" size="xs">Copiar</Button>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npm run test -- trip-summary-tab`
Expected: PASS.

- [ ] **Step 6: Restyle trip-tabs.tsx (underline active, mono count)**

Update `src/app/(app)/trips/[tripId]/_components/trip-tabs.tsx` to use
underline-style active state instead of pills, and render the interessados
count in mono. Inspect the current file first for the exact structure.

- [ ] **Step 7: Wire TripSummaryTab into the page**

Update `src/app/(app)/trips/[tripId]/page.tsx` (or wherever the Resumo tab
content is rendered) to use `<TripSummaryTab>` with data adapted from the
trip's domain load. Add the editorial header (trip name in Fraunces,
breadcrumb, status pill, meta line, actions cluster).

- [ ] **Step 8: Run full suite**

Run: `npm run lint && npm run typecheck && npm run test && npm run build`
Expected: all pass. Update snapshots as needed.

- [ ] **Step 9: Commit**

```bash
git add src/app/\(app\)/trips/\[tripId\]/
git commit -m "feat(trips): rewrite Resumo tab to editorial aesthetic"
```

---

## Task 8: Recebimentos rewrite

**Files:**
- Modify: `src/app/(app)/recebimentos/page.tsx`
- Create: `src/app/(app)/recebimentos/_components/recebimentos-hero.tsx`
- Create: `src/app/(app)/recebimentos/_components/recebimentos-sem-plano.tsx`
- Create: `src/app/(app)/recebimentos/_components/recebimentos-table.tsx`
- Test: `src/app/(app)/recebimentos/_components/__tests__/recebimentos-hero.test.tsx` (new)

- [ ] **Step 1: Inspect current recebimentos page**

Run: `cat src/app/\(app\)/recebimentos/page.tsx`
The page is 5 lines — it likely renders a client component or fetches data.
Identify the data source and the existing table component before writing.

- [ ] **Step 2: Write failing test for RecebimentosHero**

Create `src/app/(app)/recebimentos/_components/__tests__/recebimentos-hero.test.tsx`:

```tsx
import { describe, it, expect } from "vitest"
import { render } from "@testing-library/react"
import { RecebimentosHero } from "../recebimentos-hero"

describe("RecebimentosHero", () => {
  const props = {
    label: "A receber este mês · julho",
    value: "R$ 320.000",
    valueSuffix: ",00",
    context: "2 parcelas previstas · nenhuma em atraso",
    supportingStats: [
      { label: "Em atraso", value: "R$ 0", sub: "Sem pendências" },
      { label: "Recebido este mês", value: "R$ 0", sub: "Ainda sem confirmações" },
    ],
  }

  it("renders hero value in mono", () => {
    const { getByText } = render(<RecebimentosHero {...props} />)
    expect(getByText("R$ 320.000").className).toContain("font-mono")
  })

  it("renders supporting stats", () => {
    const { getByText } = render(<RecebimentosHero {...props} />)
    expect(getByText("Em atraso")).toBeTruthy()
    expect(getByText("Recebido este mês")).toBeTruthy()
  })
})
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npm run test -- recebimentos-hero`
Expected: FAIL.

- [ ] **Step 4: Create RecebimentosHero, RecebimentosSemPlano, RecebimentosTable**

Follow the spec §3 for each component. Key points:
- Hero is a 3-column grid: hero (1.4fr) + 2 supporting stats.
- SemPlano uses `InsightCallout` with per-row dark CTAs.
- Table: header in uppercase tracking-wide, all numerics in `.font-mono`.

- [ ] **Step 5: Run test to verify it passes**

Run: `npm run test -- recebimentos`
Expected: PASS.

- [ ] **Step 6: Rewrite recebimentos/page.tsx**

Compose the new components with data adapted from the domain. Use
`PageHeader editorial` for the title.

- [ ] **Step 7: Run full suite**

Run: `npm run lint && npm run typecheck && npm run test && npm run build`
Expected: all pass.

- [ ] **Step 8: Commit**

```bash
git add src/app/\(app\)/recebimentos/
git commit -m "feat(recebimentos): rewrite to editorial aesthetic with hero metric"
```

---

## Task 9: Cleanup unused dashboard components

**Files:**
- Delete: `src/components/dashboard/metric-cards.tsx`
- Delete: `src/components/dashboard/advanced-metrics.tsx`
- Delete: `src/components/dashboard/payments-table.tsx`
- Delete: `src/components/dashboard/pipeline.tsx`
- Delete: `src/components/dashboard/groups-table.tsx`
- Delete: `src/components/dashboard/onboarding-checklist.tsx`
- Delete: their sibling `__tests__/` if present.

- [ ] **Step 1: Verify no remaining imports**

Run: `grep -rn "components/dashboard/metric-cards\|components/dashboard/advanced-metrics\|components/dashboard/payments-table\|components/dashboard/pipeline\|components/dashboard/groups-table\|components/dashboard/onboarding-checklist" src/`
Expected: no matches (or only matches inside the files being deleted).

- [ ] **Step 2: Delete the files**

```bash
rm src/components/dashboard/metric-cards.tsx
rm src/components/dashboard/advanced-metrics.tsx
rm src/components/dashboard/payments-table.tsx
rm src/components/dashboard/pipeline.tsx
rm src/components/dashboard/groups-table.tsx
rm src/components/dashboard/onboarding-checklist.tsx
# plus their __tests__ if colocated
```

- [ ] **Step 3: Run full suite + build**

Run: `npm run lint && npm run typecheck && npm run test && npm run build`
Expected: all pass (no broken imports).

- [ ] **Step 4: Commit**

```bash
git add -A src/components/dashboard/
git commit -m "refactor(dashboard): remove unused card-grid components

Replaced by the editorial section components in
src/app/(app)/dashboard/_components/. No remaining consumers."
```

---

## Self-Review (run after writing, before handing off)

**Spec coverage:**
- §Aesthetic Direction → Tasks 1–4 (tokens, fonts, primitives)
- §Tokens → Task 1
- §Type System → Task 1 (font tokens) + Task 5 (docs)
- §Layout Patterns (Hairline, Hero, Insight, Status Bar) → Tasks 4, 6, 7, 8
- §CTA Hierarchy → Task 2 (Button.dark) + Task 5 (docs)
- §Screen 1 Dashboard → Task 6
- §Screen 2 Trip Detail → Task 7
- §Screen 3 Recebimentos → Task 8
- §Microcopy Voice → embedded in Tasks 6–8 (real-voice strings)
- §Migration Approach → task order matches the 6-step plan
- §Testing → a11y/structure tests in each component task
- §Risks → Fraunces subset (Task 1 weights/style limits), terracota vs destructive (Task 5 docs)

**Type consistency:**
- `ChecklistStep` (Task 6) matches the shape `buildOnboardingSteps` returns — verify on Step 1 of Task 6.
- `TripRow`, `PipelineBar`, `DistributionRow` are defined where used.
- `InsightCallout` props (`label`, `headline`, `children`, `action`) match across Task 4 (definition) and Tasks 7/8 (usage).

**Placeholder scan:** Task 6 Step 8 and Task 7 Step 7 say "adapt domain data" without full code — this is intentional because the exact field names depend on `loadDashboardData()` and the trip loader, which must be inspected at execution time. The plan tells the executor exactly which file to inspect.

---

## Execution Handoff

**Plan complete.** Two execution options:

1. **Subagent-Driven** — dispatch a fresh subagent per task with two-stage review between tasks. Best for parallelism and keeping context clean.
2. **Inline Execution** — execute tasks in this session with checkpoints for review.

Recommended: **Inline** for Tasks 1–5 (small, sequential, foundational), then **Subagent** for Tasks 6–8 (independent screen rewrites that can run in parallel).
