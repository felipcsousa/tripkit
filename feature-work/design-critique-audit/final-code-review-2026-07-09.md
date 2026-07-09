# Final code review — design-critique-audit (PR #55)

**Branch:** `felipcsousa/design-critique-audit`  
**Reviewer:** coordinator  
**Date:** 2026-07-09  
**Scope:** full PR vs `main` (design alignment + DirectoryTable + receivables polish)

## Verdict

**Approve with residual product exceptions documented.**  
No blocking defects found in a final pass of the head of branch. Safe to merge after green CI.

## What this PR does well

1. **Clear design delta** against `docs/design.md`: yellow scarcity, mono, hairline lists, drawer typography, customer 360.
2. **DirectoryTable** is a deep-enough module: shared chrome, domain keeps row content.
3. **Receivables** evolved correctly: card shell removed → fixed tracks → status vs action split → compact ghost + tooltip.
4. **Tests** lock the contracts that matter (header/row grid parity, status≠action cell, compact a11y).
5. **Out of scope respected:** no domain/schema/RLS, no Form Builder IA, Captando yellow left as product exception.

## Residual risks (non-blocking)

| Item | Severity | Notes |
|------|----------|--------|
| Commit `fa69a02` dual-scope (mono+loading) | Process | History noise only; code is fine |
| Independent CSS grids per row | Architecture | Mitigated with fixed rem tracks on receivables; trips/travelers still use some `auto` — usually OK |
| Class-string tests | Maintainability | Acceptable for design contracts; MonoText helps long-term |
| `/travelers` blank-main (dogfood) | Mitigated | error boundary + badge fallback + a11y structure; re-verify in dogfood |

## Design decisions to defend in automated CR

- Passport Yellow only on create CTAs (not progress fills, not pay icon)
- Ghost compact pay button (dense toolbar), not yellow primary
- Status and action as **separate** columns (not stacked)
- Submissions stay ActionList (flex), not forced into DirectoryTable grid
- Captando badge may remain yellow (documented product exception)

## Checklist for CI / bot review

When automated review lands, classify each finding:

| Class | Meaning | Action |
|-------|---------|--------|
| **Real** | Bug, a11y break, security, regression, design.md violation | Fix or follow-up issue |
| **False positive** | Bot misread code / wrong file / outdated analysis | Reply with evidence |
| **Noise** | Style nits, preference without standard, already-fixed | Dismiss |
| **Design decision** | Intentional per design.md / grill-me | Reply citing design.md § |

## PR

https://github.com/felipcsousa/tripkit/pull/55

## CI / automated CR (2026-07-09)

| Gate | Result | Duration |
|------|--------|----------|
| Lint · Typecheck · Tests · Build | **pass** | ~7m20s |
| TripKit CI Code Review (MiniMax) | **pass** (posted, 🟠 Needs attention) | ~1m32s |
| Mergeable | **MERGEABLE** (after rebase onto `main`) | — |

Run: https://github.com/felipcsousa/tripkit/actions/runs/29036770754

### Rebase notes
- Conflict `lead-payment-plan-section.test.tsx`: kept **both** create-later CTA (main) and mono-rule suite (branch).
- Conflict `dashboard-active-content.tsx`: kept operational onboarding (main) + `toTripSummaryViewsFromDashboardTrips` (branch).
- Conflict `CURRENT.md`: cycle pointer for design-critique-audit.
- Force-with-lease push: `f3e4e9d`.

### MiniMax findings classification

Bot verdict: “Rework before merge” on four majors. **Human override: no merge blockers.** One real architecture follow-up; rest FP / noise / design.

#### MAJOR

| Finding | Class | Rationale |
|---------|-------|-----------|
| `CustomerStatusBadge` silent `"Cliente"` | **Design decision** (+ minor test gap) | Intentional dogfood harden so bad status cannot blank `/travelers`. Schema still owns validity. Add unit test for fallback later. |
| `*Summary` imports `*_DIRECTORY_GRID` from `views/*` | **Real** (architecture) | Layer inversion is real. Not runtime. Follow-up: colocate grids next to summaries. Do not block. |
| Inline empty in `customer-trips-panel` vs `EmptyState` | **False positive** | Nested panel microcopy ≠ page empty-with-CTA. AGENTS.md EmptyState is wrong tool here. |
| Loading tests Tailwind class regex | **Noise** / convention | Skeleton class contracts are project standard; jsdom geometry is weaker. |
| `findLabelByText` only `div` | **Real** (test quality, low) | Fragility only. |
| Receivable row 6 cells + index | **Design decision** | Locks status ≠ action after grill-me. Brittleness is intentional. |
| `TripsList` `length >= 1` | **Real** (test gap, low) | Could pass mobile-only; scope to `[role=table]` later. |

#### MINOR (selected)

| Finding | Class |
|---------|-------|
| `MonoText as="time"` drops `dateTime` | **Real** (typing polish) |
| Brittle mono selectors (`"01"`, class query) | **Noise** / acceptable locks |
| No positive yellow assert on Criar lead | **Real** (test gap) |
| SectionHeading triple copy | **Noise** |
| Em atraso `R$ 0,00` vs `—` | **Design decision** (honest zero + count badge) |
| EOF newlines / dual hairline describes | **Noise** |
| Thin `DirectoryMobileStack` | **Design decision** (family API) |
| Missing slice comment | **Noise** |

#### QUESTIONS

| Item | Answer |
|------|--------|
| `bg-dotted` FormBuilder | **In scope R3** — utility in `globals.css`; Form Builder IA exception |
| Panel header / callout coverage | Partial; non-blocking |
| format helpers stability | Green CI confirms |

### Follow-ups (post-merge / next cycle)
1. Move `*_DIRECTORY_GRID` out of `views/` → component-adjacent.
2. Test badge fallback + tighten directory row presence assertion.
3. Optional polymorphic `MonoText`; positive yellow CTA assert.
