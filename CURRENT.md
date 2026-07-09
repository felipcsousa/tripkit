# Current Cycle

This file points agents (and humans) to the cycle currently in execution.
Updated by the agent that ships a cycle (Phase 5 of `AGENTS.md`'s
Documentation Lifecycle).

No cycle is active. The most recent shipped cycles were the
2026-07 ship wave:

- `editorial-redesign` — consolidated into `main` (commits `3bbb102`, `fb9b3ad`)
- `lead-editing-and-notes` — PR #49 (commit `3f0f68a`)
- `design-alignment-audit` — PR #51 (commit `928e083`)
- `opencode-agent-routing` — chore (commit `96fd651`)
- `form-builder-editorial` — PR #43 (commit `fa7c3a9`; previously archived but a
  duplicate copy of the plan/work worked under `feature-work/` and was deleted)

The next agent to start a cycle replaces the body above with an entry of
the form:

```
cycle: <name>
plan: feature-work/<cycle>/plan.md
branch: <working-branch>
```
