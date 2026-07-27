# Documentation Lifecycle Cleanup — 2026-07-26

> **Status:** Imutável (audit artifact; do not edit).
> **Author:** docs lifecycle pass on branch `felipcsousa/improve-mds`.
> **Scope:** all repo `**/*.md` under root, `docs/`, `feature-work/`,
> `src/domains/**/CONTEXT.md`, `.opencode/agents/`, `.github/**/*.md`.
> **Out of scope:** product/app code under `app/`, `src/` (except CONTEXT
> glossaries), `supabase/`. No product behavior changed.

## 1. Executive summary

After the July ship wave (PRs #54–#93), **active-lifecycle positions
drifted hard from shipped reality**:

- `CURRENT.md` still pointed at `customer-next-action-loop` as
  "ready for PR" even though #93 is on `main`.
- **9 cycles** remained under `feature-work/` after merge (plans,
  journals, dogfood, thermonuclear reviews).
- **8 Locked design specs** remained in `docs/superpowers/specs/`
  instead of `specs/archive/`.
- Non-canonical **`docs/superpowers/plans/`** held 4 plan files,
  contradicting AGENTS.md ("Never create `docs/plans/`" / plans live
  only in `feature-work/<cycle>/plan.md`).
- Prior audit `2026-07-08-docs-audit-organization.md` P0–P3 was only
  partially applied (INDEX improved; archive wave never ran for the
  next ship batch).

This pass executed the missing Phase 5 archive and tightened lifecycle
rules so the drift cannot silently rebuild.

## 2. Evidence (ship map)

| Cycle | Merge evidence on `main` |
| --- | --- |
| operational-onboarding | #54 `a2c5f59` |
| design-critique-audit | #55 `e4c8789` |
| logged-out-redesign (spec only) | #57 `b3a54d1` |
| improve-receivables | #59 `b5ec004` |
| agency-settings-consistency | #60 `b14d406` |
| status-change | #64 `085cdb1` |
| trips-new-design-alignment | #65 `0dfb325` |
| post-won-payment-plan-surface | #66 `9b6e5b8` (with status machine) |
| payment-collection-flow | #70 `479ec38` |
| whatsapp-custom-templates | #90 `1717a1a` |
| customer-next-action-loop | #93 `0e800aa` |

Code symbols from "incomplete"-looking journals
(`buildOperationalOnboarding`, `deriveCustomerNextAction`, branding
publish path, collection flow) are present on `main` tip — journals
that said "do not commit" / "dogfood blocked" were superseded by later
landings on the integration branch.

## 3. Actions performed in this pass

### 3.1 Phase 5 archive (feature-work → docs/archive)

Moved entire cycle trees:

- `agency-settings-consistency/`
- `customer-next-action-loop/`
- `design-critique-audit/`
- `improve-receivables/`
- `operational-onboarding/`
- `payment-collection-flow/`
- `status-change/`
- `trips-new-design-alignment/`
- `whatsapp-custom-templates/`

Created `docs/archive/post-won-payment-plan-surface/` for the plan that
only lived under `docs/superpowers/plans/`.

`feature-work/` is absent/empty after the pass (idle; no tracked placeholder).

### 3.2 Spec archive

Moved 8 design specs from `docs/superpowers/specs/` →
`docs/superpowers/specs/archive/`:

- operational-onboarding, logged-out-redesign, agency-settings-consistency,
  post-won-payment-plan-surface, receivables-high-impact-gaps,
  payment-collection-flow, whatsapp-custom-templates,
  customer-next-action-loop.

### 3.3 Delete non-canonical plans tree

- Removed `docs/superpowers/plans/` entirely.
- Customer plan content preserved as
  `docs/archive/customer-next-action-loop/plan.md`.
- Post-won plan preserved under its archive folder.
- Duplicate/stub mirrors for trips-new and agency-settings deleted
  (canonical copies already archived from `feature-work/`).

### 3.4 Pointers and navigation

- `CURRENT.md` → idle template (no active cycle).
- `docs/INDEX.md` rewritten: always-loaded list complete, forbidden
  locations explicit, July ship-wave archive bullets added, specs
  archive treated as folder source-of-truth.
- `AGENTS.md` Phase 5 / anti-location rules tightened (see §4).
- `README.md` docs map aligned.
- `.opencode/agents/*` dead subagent names and path notes updated.

## 4. Lifecycle improvements locked into AGENTS.md

1. **Single active cycle.** `feature-work/` may contain only the cycle
   named in `CURRENT.md`, or be empty when idle.
2. **Forbidden plan mirrors.** Explicit ban on `docs/superpowers/plans/`
   (not only `docs/plans/`).
3. **Archive gate.** Phase 5 is mandatory on merge — same PR or an
   immediate follow-up `docs: archive <cycle>` commit. Leaving shipped
   artifacts in `feature-work/` is a docs bug.
4. **Review artifacts.** `thermonuclear-*.md`, final reviews, and
   critique dumps co-located in the cycle archive with plan/work/dogfood.
5. **Idle CURRENT.md.** When no cycle is active, `CURRENT.md` states
   idle and shows the bootstrap template — never points at shipped work.

## 5. Deferred (not in this pass)

| Item | Why deferred |
| --- | --- |
| Create missing `CONTEXT.md` for trips/travelers/agencies/dashboard/blog | Living glossaries need domain-modeling skill + term pass; not a file shuffle |
| Add `blog` to `CONTEXT-MAP.md` with lazy note | Couple with first blog glossary write |
| Flatten `docs/archive/2026-06-form-builder/dogfood/` | Historical; INDEX already notes nested layout |
| Backfill missing plan/work into `message-templates/` archive | Incomplete historical archive; low value |
| Author first real ADR | Needs a hard irreversible decision, not a docs chore |
| Deep rewrite of `.opencode` model pins | Ops/config concern; only dead agent names fixed here |

## 6. Verification

- `feature-work/` empty.
- `docs/superpowers/specs/` contains only `archive/`.
- `docs/superpowers/plans/` absent.
- `CURRENT.md` idle.
- `docs/INDEX.md` lists the July ship-wave archive folders.
- No product/app source edited.

## 7. Recommended habit going forward

Treat Phase 5 as part of the PR checklist:

```
[ ] feature green (tests/lint/typecheck/build)
[ ] dogfood report (if UI)
[ ] docs: archive <cycle> (spec + feature-work → archive, CURRENT idle/next)
[ ] INDEX.md archive bullet added
```

If archive is skipped twice in a row, run a docs-lifecycle audit before
starting the next feature cycle.
