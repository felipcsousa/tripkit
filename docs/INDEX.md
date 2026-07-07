# Documentation Index

This file is the navigation page. Update it whenever a file moves between
lifecycle phases. Keep it under one screen.

## Always-loaded (read first)

- `AGENTS.md` — durable rules for AI agents (incl. Documentation Lifecycle)
- `CONTEXT-MAP.md` — index of domain glossaries (`src/domains/<d>/CONTEXT.md`)
- `docs/design.md` — locked composition rules for the authenticated app
- `docs/design-motion-spec.md` — motion vocabulary (locked)
- `CURRENT.md` — pointer to the active cycle
- `README.md` — stack, architecture, deployment

## Active cycle

See `CURRENT.md`.

## Audits (immutable)

- `docs/audits/2026-06-27-design-audit-correction-plan.md`
- `docs/audits/2026-06-27-generic-fallbacks-placeholders.md`
- `docs/audits/2026-06-27-product-ux-design-review.md`

## Archive (read-only history)

By cycle:

- `docs/archive/2026-05-foundation/` — initial scaffold, auth, design system
- `docs/archive/2026-06-form-builder/` — Tally-style form builder + 11 polish/design variants + agency personalization + 10 dogfood reports
- `docs/archive/2026-06-leads-pipeline/` — lead detail, drawer, metrics, manual lead, `/travelers` directory, custom fields
- `docs/archive/2026-06-payments-mvp/` — payments MVP (design + plan)
- `docs/archive/2026-06-customer-360/` — Customer 360 page + authed-app corrections
- `docs/archive/2026-06-guara-perf-stage-a/` — Guara Cloud RAM/CPU tuning
- `docs/archive/2026-06-bulk-operations/` — Cycle 5: bulk transitions on SubmissionsTab (H1–H4, plan + work journal)
- `docs/archive/message-templates/` — WhatsApp template picker for lead drawer (render engine, compose seam, picker UI, telemetry, 5 review rounds)
- `docs/archive/lead-won-payment-plan/` — connect lead `Ganho` transitions to optional payment-plan creation + won-without-plan visibility (PR #40, design + plan + work journal)
- `docs/archive/form-builder-editorial/` — form-builder editorial migration plan (hairline rows, Panel editor, keyboard reorder, ghost labels)

Design specs (pre-plan, post-brainstorming): `docs/superpowers/specs/archive/`.

## Agent rules (recap from AGENTS.md)

- **Never** edit anything in `docs/archive/` or `docs/audits/`.
- **Never** edit an accepted ADR in `docs/adr/` — supersede, never edit.
- **Never** create `docs/dogfood/` — dogfood reports live in the active
  cycle at `feature-work/<cycle>/dogfood-<date>.md`.
- **Never** create `docs/current/` or `docs/plans/` — the active cycle is in
  `feature-work/<cycle>/`, pointed to by `CURRENT.md`.
- The `.dogfood/` folder is gitignored scratch space (auth, sessions,
  screenshots). Never commit its contents.
- Domain glossaries (`src/domains/<domain>/CONTEXT.md`) are living
  documents — update inline as terms are resolved. See `CONTEXT-MAP.md`
  for the full list.