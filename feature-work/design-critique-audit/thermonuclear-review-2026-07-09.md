# Thermo-Nuclear Code Quality Review

**Branch:** `felipcsousa/design-critique-audit`  
**Base:** `96fd651` (pre design-critique commits)  
**Scope:** 7 commits, ~80 files, +2303 / −272  
**Reviewer:** coordinator (thermo-nuclear-code-quality-review skill)  
**Date:** 2026-07-09  
**Bar:** not “it works” — structural maintainability, code judo, spaghetti growth

---

## Verdict

**Do not rubber-stamp.** Design intent of the plan largely landed, and several changes are small/correct class swaps. **Process and structural debt** from parallel same-workspace agents is the real quality story: contaminated commit history, class-string test brittleness at scale, and a few global primitive changes with under-documented blast radius.

**Approval:** **Conditional / needs cleanup** — ship-worthy for design delta only after addressing P0 process hygiene and the Progress/occupancy global color contract notes.

---

## Commits reviewed

| Commit | Intent | Quality note |
|--------|--------|--------------|
| `8d86ef0` | Lead drawer titles / hero | Clean, small, focused |
| `78e95c7` | trips/new PageHeader + form canvas | Clean |
| `1e2a792` | Yellow scarcity | Correct intent; occupancy nested mono noise |
| `fa69a02` | **Message says loading**; **includes G2 mono** | **Process P0 — contaminated commit** |
| `f62272d` | Sidebar cream + list shells | Minimal, good |
| `b1b6a82` | Dual Publish / hero labels | Clean demotion to outline |
| `029178e` | Customer 360 | Solid design lift; insight banner discriminated union is good |

---

## P0 — Structural / process (blockers for “clean history”)

### 1. Contaminated commit `fa69a02`

**What:** Message claims “loading skeleton fidelity” but the tree includes G2 mono work (`trip-summary`, `payment-plan-form`, `lead-payment-plan-section`, `mark-as-paid-dialog`, terminal sheet) **plus** R4 loading files.

**Why it matters:** History lies. Bisect, blame, and PR review become untrustworthy. Two workers raced the same index; neither rewrote cleanly (coordinator correctly refused `git reset` mid-DAG).

**Code judo / fix:**

- Prefer **split with interactive rewrite only on a private branch after freeze** (or accept one intentional squash commit titled to cover both scopes).
- Going forward: **one agent owns `git commit` at a time** or use isolated worktrees for parallel UI slices.

### 2. Parallel same-workspace edit races (orchestration smell)

Multiple OpenCode agents wrote the same worktree. Manifestations: missing `worker_done`, stalled R1, duplicate task rows, mixed staging.

**Fix (process, not product):** serialise commits; or worktree-per-task for independent file sets; coordinator sole committer if agents only leave patches.

---

## P1 — Design of the code (not just CSS)

### 3. Global `Progress` indicator color change without API seam

`progress.tsx` default indicator: `bg-primary` → `bg-foreground`.

**Why it matters:** This is a **shared primitive**. Any future non-auth / marketing / progress-as-brand use silently loses Passport Yellow. Design.md wants yellow scarcity on **authenticated product**, not necessarily a permanent ban on primary progress everywhere.

**Code judo:** Keep default brand-capable **or** expose intentional variants:

```ts
// e.g. tone="structural" | "brand"
// structural → bg-foreground (product charts)
// brand → bg-primary (only if product ever needs it)
```

Same story for `occupancy-bar` / funnel: correct for product, but funnel/occupancy coupling “ink = non-create” should be documented next to the component or via a single `MetricFill` token class.

### 4. Customer 360 identity: three tracked uppercase labels

R1 correctly removed Panel cardwall, but `customer-identity` KPI block uses **three** `uppercase tracking-wide` labels in one section (Recebido / Inscrições / Ativo). That fights design.md “one tracked eyebrow per section” (even if slightly weaker tracking than 0.2em).

**Code judo:** Manrope group labels (`text-sm font-medium text-muted-foreground`) for dt, reserve uppercase for at most one “hero” metric (lifetime revenue), or drop dt uppercase entirely and use Fraunces only on name via PageHeader editorial (already done).

### 5. `customer-detail-view` change is thinner than the commit story

Commit message implies full 360 restructure; `customer-detail-view.tsx` only adds `editorial` to PageHeader. Real work is correctly in children — fine — but the **layout grid still uses `space-y-4` + 2/3 split without a single “one editorial weight metric”** (lifetime revenue still buried in identity dl). Missed opportunity: promote revenue to a real HeroMetric-or-mono display row when > 0.

### 6. Occupancy bar: redundant `font-mono` nesting

```tsx
<span className="font-mono tabular-nums">
  <span className="font-mono font-semibold tabular-nums">{filled}</span>
  ...
</span>
```

Noise, not correctness. One mono ancestor is enough.

---

## P2 — Test strategy / maintainability

### 7. Class-string contract tests proliferated

Dozens of `expect(...className).toContain("font-mono")` / `toMatch(/\bfont-mono\b/)`.

**Why it matters:** These tests **lock Tailwind class strings**, not user-visible contracts. Renaming to a shared `numericClass` constant or a `<Mono>` component will cascade-fail dozens of files.

**Code judo:**

- Introduce `src/components/ui/mono-text.tsx` or `cn(NUMERIC)` helper used by product surfaces.
- Test **role/content** (`getByText` with amount) + one primitive unit test for the helper, not every consumer’s className.

### 8. Insight banner discriminated union — good, but body copy invents product claims

```ts
body: `${amountLabel} a receber do cliente. Ajude a regularizar antes da próxima data de embarque.`
```

“Antes da próxima data de embarque” may be **false** if no trip date is in scope. Prefer data-backed body or omit speculative copy.

### 9. `button` link variant global semantic change

`link`: `text-primary` → `text-foreground`. Correct for yellow scarcity, but any intentional “yellow text link” is gone with no escape hatch. Prefer `variant="link"` structural + rare `className` override, or a documented `linkBrand` if product ever needs it.

---

## P3 — Polish / hygiene

- Missing trailing newlines on several customer files (`customer-identity`, `customer-insight-banner`).
- Unused imports cleanup in `sidebar.tsx` (good) — keep that discipline.
- `tripName` prop removal from `TripSummaryTab` without verifying all call sites in same commit is good only if typecheck green (assumed by workers).
- Dead `OverviewTab` still in tree (pre-existing) — still a maintenance hazard; not introduced here, but still “code judo” candidate to delete.

---

## What is actually good (do not thrash)

1. **WhatsApp → `variant="dark"`** — correct One Voice mapping; small diff, high leverage.
2. **R2 outline demotion** of body Publish / Share — preserves single yellow create path without inventing new components.
3. **InsightCallout for overdue** — reuses signature primitive instead of inventing another alert style.
4. **Hairline panels on customer trips/submissions/payments** — consistent section pattern (`border-t border-border-hairline pt-6`).
5. **G4 list shell removal** — one-line deletion of card wrapper; right level of ambition.
6. **Most product files stay well under 1k lines** — no 1k explosion in this PR.

---

## Missed code-judo opportunities (ambitious)

| Opportunity | Why |
|-------------|-----|
| Shared `section-header` for customer panels | Three panels repeat h2 + mono counter + PanelActionLink header chrome |
| Shared `numeric` typography helper | Would collapse half the mono tests and occupancy redundancy |
| Metric fill token (`bg-metric-fill`) | Unifies funnel + occupancy + progress structural ink |
| Delete or quarantine `OverviewTab` | Dead path still scanned by greps/audits |
| Split `fa69a02` narrative | Honest history or single squash with accurate message |

---

## File-size gate

No product file pushed across 1000 lines by this branch. **Pass.**

Largest touched product files remain healthy (`activity-timeline` ~338, `payment-plan-form` ~312, `submissions-drawer` ~305).

---

## Architecture / layering

- No domain/schema leakage observed in the UI-only commits — **good**.
- No new server actions or repositories — **good**.
- Tests are colocated — **good**, though volume of class assertions is the tax.

---

## Recommended follow-up PR order (if fixing quality before merge)

1. **History hygiene:** squash or retitle `fa69a02` to mention mono+loading; or split with care on a frozen branch.
2. **Progress/occupancy API:** optional `tone` or document structural-only default in component JSDoc + design.md cross-link.
3. **Customer identity labels:** demote multi-eyebrow KPI dts.
4. **Extract `CustomerPanelHeader`** (title, count, action link).
5. **Mono helper** + thin tests; delete redundant class assertions over time.
6. **Insight banner copy** — remove embarkation claim unless date is known.

---

## Bottom line

The **product design delta is real and mostly correct**. The **implementation quality bar for a multi-agent wave is only partially met**: too much process entropy, one dishonest commit, and a pattern of class-string tests that will fight the next refactor.

**Not a pure approve.** Treat as **approve design intent / request quality follow-ups** before or immediately after merge.
