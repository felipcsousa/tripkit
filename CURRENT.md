# Current Cycle

_No active cycle._

Last archived (2026-07-26 docs cleanup): `customer-next-action-loop`
(shipped as PR #93). Specs/plans/journals for the July ship wave live under
`docs/archive/` and `docs/superpowers/specs/archive/`.

To start the next cycle:

1. Create `feature-work/<cycle>/plan.md` (+ `work.md` as you execute).
2. Put the Locked design spec in `docs/superpowers/specs/`.
3. Replace this file with:

```
cycle: <name>
branch: <branch>
spec: docs/superpowers/specs/<date>-<slug>-design.md
plan: feature-work/<cycle>/plan.md
work: feature-work/<cycle>/work.md
status: <one-line status>
```
