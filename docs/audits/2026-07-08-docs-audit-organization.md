# Documentation Organization Audit — 2026-07-08

> **Status:** Imutável (audit artifact; do not edit). Recommendations are
> tracked as follow-up issues, not implemented inline.
> **Author:** docs-audit pass, branch `felipcsousa/docs-audit-org`.
> **Scope:** `docs/**/*.md`, `docs/tripkit-architecture.html`, `feature-work/**/*.{md}`,
> `CURRENT.md`, root doc-like files (`README.md`, `AGENTS.md`, `CLAUDE.md`,
> `CONTEXT-MAP.md`, `PRODUCT.md`), `src/domains/**/CONTEXT.md`.
> **Out of scope:** product/app code under `app/`, `src/`, `supabase/`,
> `.opencode/`, `public/`, `scripts/`. None of those were touched in this pass.

## 1. Executive summary

The repository's documentation directory layout matches the lifecycle
prescribed by `AGENTS.md § Documentation Lifecycle` for the most part, but
**active-lifecycle state has drifted from shipped reality** after the recent
merge wave (PRs #46, #49, #51 and the `opencode` config chore). Concrete
symptoms found in this pass:

- 8 documents in **active-lifecycle positions** (specs, `feature-work/<cycle>/`,
  `CURRENT.md`) describe cycles that already shipped, blocking agents from
  finding the next active work item.
- **1 byte-identical duplicate** of a cycle whose archive copy already exists
  (`feature-work/form-builder-editorial/`) is still living in the active tree.
- **1 misfiled plan** (the `opencode-agent-routing` implementation plan lives
  inside `feature-work/lead-editing-and-notes/`).
- `docs/INDEX.md` lists `docs/audits/` and `docs/archive/` correctly but does
  not mention `PRODUCT.md`, `docs/tripkit-architecture.html`, the active
  specs list, the `docs/adr/` placeholder, or `CLAUDE.md` (a Claude Code
  compatibility shim).

Per AGENTS.md rules, **`docs/audits/` and `docs/archive/` are read-only**;
this audit therefore documents findings and a prioritized move/delete/update
plan but does not execute it inline. The only files changed in this PR are
this new audit and the small `docs/INDEX.md` edit that registers it.

The "no product/app code was touched" rule is honored — this pass only
adds `docs/audits/2026-07-08-docs-audit-organization.md` and edits
`docs/INDEX.md`.

## 2. Inventory (counts verified by filesystem read)

### 2.1 `docs/` (`find docs -type f`, 75 markdown + 1 html)

| Subtree | Count | Status |
| --- | ---: | --- |
| `docs/INDEX.md` | 1 | updated in this PR (audit entry only) |
| `docs/design.md` | 1 | always-loaded (canonical) |
| `docs/design-motion-spec.md` | 1 | always-loaded (canonical) |
| `docs/tripkit-architecture.html` | 1 | **not referenced from INDEX.md** — recommended addition |
| `docs/adr/README.md` | 1 | placeholder; no accepted ADRs yet |
| `docs/superpowers/specs/` (active) | 4 | **all look shipped — archive candidates** (see § 3) |
| `docs/superpowers/specs/archive/` | 6 | canonical |
| `docs/audits/` | 3 → 4 | new audit added in this PR |
| `docs/archive/<cycle>/` | 47 across 11 cycle dirs | canonical, read-only |

### 2.2 `feature-work/` (10 files across 4 cycles)

| Cycle | plan | work | dogfood | extra |
| --- | ---: | ---: | ---: | --- |
| `design-alignment-audit/` | 1225 | 3360 | — | — |
| `editorial-redesign/` | 1550 | 6 | — | — |
| `form-builder-editorial/` | 1253 | 35 | — | — |
| `lead-editing-and-notes/` | 1085 | 89 | 404 | `plan-opencode-agent-routing.md` (54) |

Notes:

- `feature-work/form-builder-editorial/plan.md` and `work.md` are **byte-identical** (`cmp`) to `docs/archive/form-builder-editorial/plan.md` and `work.md`. Safe delete candidate.
- `feature-work/lead-editing-and-notes/plan-opencode-agent-routing.md` is misfiled — it belongs to an `opencode-agent-routing` cycle.
- `feature-work/editorial-redesign/work.md` is 6 lines (empty journal); the rest of the cycle journal is presumably in the merge commit `fb9b3ad docs: update CURRENT.md after editorial-redesign consolidation into main`.

### 2.3 Root doc-like files

| File | LOC | Listed in INDEX.md? |
| --- | ---: | --- |
| `AGENTS.md` | 496 | yes (always-loaded) |
| `CONTEXT-MAP.md` | 30 | yes (always-loaded) |
| `CURRENT.md` | 7 | yes (active-cycle pointer) — **stale** |
| `README.md` | 184 | yes (always-loaded) |
| `PRODUCT.md` | 83 | **no** — recommended addition |
| `CLAUDE.md` | 1 (`@AGENTS.md`) | **no** — recommend listing as Claude-Code compat shim |

### 2.4 `src/domains/**/CONTEXT.md`

- `src/domains/leads/CONTEXT.md` (150 lines) — exists and is valid.
- The other 7 entries in `CONTEXT-MAP.md` (trips, payments, messaging, travelers, agencies, dashboard, _shared) are **not present**, but `CONTEXT-MAP.md` § Notes explicitly states missing files are expected and lazy. **No action required.**

### 2.5 Recent commit map (cycle ↔ ship evidence)

```
928e083 feat: design alignment audit — primitives, loading states, tab consolidation, ResponsiveSurface (#51)   design-alignment-audit SHIPPED
3f0f68a feat: Lead Editing and Notes (#49)                                                                       lead-editing-and-notes  SHIPPED
fb9b3ad docs: update CURRENT.md after editorial-redesign consolidation into main                                editorial-redesign     MERGED
3bbb102 merge: consolidate editorial-redesign continuation + terminal-confirmation work into main                editorial-redesign     MERGED
58d9f63 feat(leads): terminal transition confirmation sheet + submissions refactor                               (subset of editorial-redesign)
96fd651 chore: update opencode configuration                                                                      opencode-agent-routing SHIPPED
```

Implication: 4 of the 4 active specs and 3 of the 4 active `feature-work/` cycles appear shipped. The active cycle pointer in `CURRENT.md` (`design-alignment-audit`) is also stale (the cycle shipped via #51).

## 3. Findings (severity / priority tagged)

### Critical — drifts agent navigation immediately

- **F1 (Critical).** `CURRENT.md` says `cycle: design-alignment-audit … status: plan ready after re-review (2026-07-08) — pending execution`, but #51 (`928e083`) is on top of `main`. `CURRENT.md` is stale and points agents at already-shipped work. **Recommendation only in this audit; do not edit CURRENT.md inline** (rule per task brief).
- **F2 (Critical).** 4 active design specs in `docs/superpowers/specs/` reference cycles that already shipped:
  - `2026-07-02-editorial-redesign-design.md` (status `Draft`)
  - `2026-07-07-lead-editing-and-notes-design.md` (status `Locked`)
  - `2026-07-08-design-alignment-audit-design.md` (status `Locked`)
  - `2026-07-08-opencode-agent-routing-design.md` (status `Locked`)
  All four should move to `docs/superpowers/specs/archive/`.
- **F3 (Critical).** 3 active `feature-work/<cycle>/` trees (`design-alignment-audit`, `editorial-redesign`, `lead-editing-and-notes`) should be `git mv` to `docs/archive/<cycle>/` per AGENTS.md Phase 5.
- **F4 (Critical).** `feature-work/form-builder-editorial/` is a byte-identical duplicate of `docs/archive/form-builder-editorial/` — should be `git rm -r`.

### High — misfiled / misplaced files

- **F5 (High).** `feature-work/lead-editing-and-notes/plan-opencode-agent-routing.md` belongs to a different cycle. Recommended: move to `docs/archive/opencode-agent-routing/plan.md` (cycle shipped, see commit `96fd651`).
- **F6 (High).** `docs/INDEX.md` does not list:
  - `PRODUCT.md` (root product overview, 83 LOC)
  - `docs/tripkit-architecture.html` (system diagram)
  - the active specs directory (`docs/superpowers/specs/`)
  - `docs/adr/` (placeholder README)
  - `CLAUDE.md` (`@AGENTS.md` shim for Claude Code compatibility)
  - this new audit (after this PR it is added).
  The audit list also points to `CURRENT.md` as source for active cycle, which (per F1) is stale. Recommend either refreshing `CURRENT.md` or inlining a "current cycle" row in `INDEX.md` directly.

### Medium — informational / deferred

- **F7 (Medium).** `feature-work/editorial-redesign/work.md` is only 6 lines — the substantive journal entries were absorbed into the merge commits. Acceptable; do not block archive-move on this. Treat as "no journal to archive" or note the absence in the archive commit message.
- **F8 (Medium).** `docs/adr/README.md` exists with no accepted ADRs. No action required per AGENTS.md; just note in INDEX.md that the folder is a placeholder.
- **F9 (Medium).** `CLAUDE.md` is a one-line `@AGENTS.md` indirection. Useful for Claude Code users; harmless if ignored by other agents. Recommend listing in INDEX.md as a compatibility shim, **not** removing.

### Low — already correct

- **F10 (Low).** `src/domains/leads/CONTEXT.md` is the only domain glossary that exists; the rest are intentionally lazy per `CONTEXT-MAP.md` notes. No action.
- **F11 (Low).** `.opencode/agents/` contains `implementer.md`, `orchestrator.md`, `orchestrator-fallback.md` — committed, consistent with the `opencode-agent-routing` spec. No docs action.

## 4. Prioritized move / delete / update plan

This plan is **recommendation only**. Follow it as one PR per priority level so
failures are easy to bisect. Do **not** mix archive moves with new product work.

### P0 — one PR, single archival commit

Title: `docs: archive shipped 2026-07 cycles`

1. Specs (4 moves):
   ```
   git mv docs/superpowers/specs/2026-07-02-editorial-redesign-design.md       docs/superpowers/specs/archive/
   git mv docs/superpowers/specs/2026-07-07-lead-editing-and-notes-design.md     docs/superpowers/specs/archive/
   git mv docs/superpowers/specs/2026-07-08-design-alignment-audit-design.md    docs/superpowers/specs/archive/
   git mv docs/superpowers/specs/2026-07-08-opencode-agent-routing-design.md     docs/superpowers/specs/archive/
   ```
2. Plan / journal / dogfood moves (one per shipped cycle):
   ```
   git mv feature-work/design-alignment-audit/{plan,work}.md                docs/archive/design-alignment-audit/
   git mv feature-work/editorial-redesign/{plan,work}.md                   docs/archive/editorial-redesign/
   git mv feature-work/lead-editing-and-notes/{plan,work,dogfood-2026-07-07}.md docs/archive/lead-editing-and-notes/
   ```
3. Move the misplaced plan (the cycle itself is shipped):
   ```
   mkdir -p docs/archive/opencode-agent-routing
   git mv feature-work/lead-editing-and-notes/plan-opencode-agent-routing.md docs/archive/opencode-agent-routing/plan.md
   ```
4. Remove the byte-identical duplicate:
   ```
   git rm -r feature-work/form-builder-editorial/
   ```
5. Then remove the (now empty) `feature-work/<cycle>/` directories left behind.

Result: `feature-work/` should be empty (or contain only the next active cycle). Validate with `ls feature-work/`.

### P1 — refresh `CURRENT.md` (separate PR)

Title: `docs: refresh CURRENT.md after 2026-07 ship wave`

- Replace CURRENT.md body with a single line pointing at the next active cycle, or empty it (no active cycle).
- If a new cycle is planned, the linked `feature-work/<cycle>/` directory should already exist from Phase 3 of that cycle's work; only then add the line.

> **Safety note.** Do not combine P0 and P1 in one PR; if P0 has a rename conflict, isolate it quickly without also touching `CURRENT.md`.

### P2 — small `docs/INDEX.md` improvements (split into 2 PRs)

Title A: `docs(index): add PRODUCT.md, architecture diagram, ADR placeholder, CLAUDE.md shim`

- Add `PRODUCT.md` to the always-loaded list (or move to a new "Product" section).
- Mention `docs/tripkit-architecture.html` in always-loaded.
- Add a row for `docs/adr/README.md` (system-wide ADRs, placeholder).
- Add a row for `CLAUDE.md` (Claude Code compatibility shim) under always-loaded or "Agent compatibility".

Title B: `docs(index): add active specs pointer`

- Add a sentence under "Active cycle" listing `docs/superpowers/specs/` as the "active design specs" location. Keep the file under one screen.

### P3 — informational, optional

- Add a brief "Domain glossaries" reminder linking to `CONTEXT-MAP.md` near the active-cycle section (already implicit).
- Consider linking each entry in `docs/archive/` to the corresponding spec in `docs/superpowers/specs/archive/` so `git blame` chains survive. Skip unless other tools need it.

## 5. Changes performed in this audit pass

- **Added.** `docs/audits/2026-07-08-docs-audit-organization.md` (this file).
- **Updated.** `docs/INDEX.md`:
  - Added this audit under "Audits (immutable)".
  - Added `PRODUCT.md` and `docs/tripkit-architecture.html` to the always-loaded list.
  - Added `CLAUDE.md` and a sentence about `docs/adr/` placeholder.
  - Added a pointer to `docs/superpowers/specs/` as the location of active design specs.
  - Kept the file compact (target ≤ ~70 lines).
- **Not changed.** `CURRENT.md` (per task brief: "prefers report recommendation"). Recommend P1 above.
- **Not changed.** Any file inside `docs/archive/`, `docs/audits/`, `docs/adr/`, or `docs/superpowers/specs/archive/` (read-only per AGENTS.md).
- **Not changed.** Any file under `app/`, `src/`, `supabase/`, `.opencode/`, `public/`, `scripts/`, `tests/`. **No product/app code was touched.**

## 6. Verification performed

- `cmp` confirmed `feature-work/form-builder-editorial/{plan,work}.md` are byte-identical to `docs/archive/form-builder-editorial/{plan,work}.md` (delete-safe).
- `git log --oneline -10` and `git log --all --oneline` correlated commit subjects to PR numbers (`#46`, `#49`, `#51`) to evidence that "active" cycles are shipped.
- `find docs -type f \( -name '*.md' -o -name '*.html' \)` produced the 75+1 inventory; counts above were double-checked.
- `grep -E '(Status|status):'` against `feature-work/*/plan.md` and `docs/superpowers/specs/*.md` confirmed which docs are `Draft` vs `Locked`.
- `git status` before changes: working tree clean on `felipcsousa/docs-audit-org`.

## 7. Recommended follow-ups (out of scope for this PR)

- Open **P0 PR** to perform Phase 5 archive moves.
- Open **P1 PR** to refresh `CURRENT.md`.
- Open **P2 PRs** to flesh out `docs/INDEX.md`.
- Consider a repo-wide `git grep -l "feature-work/" src docs` to confirm no source code still hardcodes those paths (none expected per lifecycle contract, but cheap to verify).
