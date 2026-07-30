# Documentation Index

Navigation page for lifecycle artifacts. Update whenever a file moves
between phases. Keep this under ~one screen of archive bullets.

## Always-loaded (read first)

- `AGENTS.md` — durable rules for AI agents (incl. Documentation Lifecycle)
- `CLAUDE.md` — Claude Code compatibility shim (`@AGENTS.md`)
- `CONTEXT-MAP.md` — index of domain glossaries (`src/domains/<d>/CONTEXT.md`)
- `CURRENT.md` — pointer to the active cycle (or idle)
- `PRODUCT.md` — product overview, brand, design principles
- `README.md` — stack, architecture, deployment
- `design.md` — locked composition rules for the authenticated app
- `docs/design-motion-spec.md` — motion vocabulary (locked)
- `docs/tripkit-architecture.html` — system architecture diagram

## Active cycle

See `CURRENT.md`. When a cycle is active:

| Artifact | Location |
| --- | --- |
| Design spec (Draft → Locked) | `docs/superpowers/specs/<date>-<slug>-design.md` |
| Implementation plan | `feature-work/<cycle>/plan.md` only |
| Journal / dogfood / reviews | `feature-work/<cycle>/` |

**Forbidden locations:** `docs/plans/`, `docs/superpowers/plans/`,
`docs/current/`, `docs/dogfood/`. Plans never live under `docs/`.

System-wide ADRs: `docs/adr/` (README placeholder — no accepted ADRs yet).

## Audits (immutable)

- `docs/audits/2026-06-27-design-audit-correction-plan.md`
- `docs/audits/2026-06-27-generic-fallbacks-placeholders.md`
- `docs/audits/2026-06-27-product-ux-design-review.md`
- `docs/audits/2026-07-08-docs-audit-organization.md` — prior inventory + P0–P3 plan
- `docs/audits/2026-07-26-docs-lifecycle-cleanup.md` — shipped-cycle archive wave + lifecycle tightening
- `docs/audits/2026-07-27-security-audit.md` — multi-tenant isolation, RLS, public RPC, frontend trust (Critical: agency_members self-join, traveler overwrite, payment_plans INSERT)
- `docs/audits/2026-07-27-security-audit-h2-correction.md` — supersedes H2 only (PG UPDATE USING→WITH CHECK default; not a cross-tenant hole)

## Archive (read-only history)

### Foundation → June 2026

- `docs/archive/2026-05-foundation/`
- `docs/archive/2026-06-form-builder/` (+ nested `dogfood/`)
- `docs/archive/2026-06-leads-pipeline/`
- `docs/archive/2026-06-payments-mvp/`
- `docs/archive/2026-06-customer-360/`
- `docs/archive/2026-06-guara-perf-stage-a/`
- `docs/archive/2026-06-bulk-operations/`

### July 2026 (early)

- `docs/archive/message-templates/`
- `docs/archive/lead-won-payment-plan/` — PR #40
- `docs/archive/form-builder-editorial/`
- `docs/archive/editorial-redesign/`
- `docs/archive/lead-editing-and-notes/` — PR #49
- `docs/archive/design-alignment-audit/` — PR #51
- `docs/archive/opencode-agent-routing/`

### July 2026 ship wave (archived 2026-07-26)

- `docs/archive/design-critique-audit/` — PR #55
- `docs/archive/operational-onboarding/` — PR #54
- `docs/archive/agency-settings-consistency/` — PR #60
- `docs/archive/improve-receivables/` — PR #59
- `docs/archive/trips-new-design-alignment/` — PR #65
- `docs/archive/status-change/` — PR #64
- `docs/archive/post-won-payment-plan-surface/` — PR #66 (with status machine)
- `docs/archive/payment-collection-flow/` — PR #70
- `docs/archive/whatsapp-custom-templates/` — PR #90
- `docs/archive/customer-next-action-loop/` — PR #93
- `docs/archive/security-hardening/` — security hardening release (2026-07-30)

### Design specs archive

All shipped design specs: `docs/superpowers/specs/archive/`.
Do not enumerate every file here — the folder is the source of truth.

## Agent rules (recap from AGENTS.md)

- **Never** edit anything in `docs/archive/` or `docs/audits/`.
- **Never** edit an accepted ADR in `docs/adr/` — supersede, never edit.
- **Never** create `docs/dogfood/`, `docs/current/`, `docs/plans/`, or
  `docs/superpowers/plans/`.
- `feature-work/` holds **only** the active cycle (or is empty when idle).
- Phase 5 archive is mandatory on merge — same PR or immediate follow-up
  `docs: archive <cycle>` commit. Do not leave shipped work in `feature-work/`.
- `.dogfood/` is gitignored scratch. Never commit it.
- Domain glossaries (`src/domains/<domain>/CONTEXT.md`) are living docs.
  See `CONTEXT-MAP.md`. Missing files are lazy until first term resolution.
