# Context Map

TripKit uses a multi-context structure. Each domain in `src/domains/` has its own `CONTEXT.md` glossary. This file is the index.

## Contexts

- [Leads](./src/domains/leads/CONTEXT.md) — receives and tracks inbound leads through the pipeline stages (Novo → Qualificado → Proposta → Negociação → Ganho/Perdido)
- [Trips](./src/domains/trips/CONTEXT.md) — manages trip templates, pricing, and the form builder for data collection
- [Payments](./src/domains/payments/CONTEXT.md) — processes payments and manages payment plans; owns the Submission plan lifecycle seam with Leads
- [Messaging](./src/domains/messaging/CONTEXT.md) — WhatsApp template rendering, composition, and sending
- [Travelers](./src/domains/travelers/CONTEXT.md) — traveler directory, deduplication, and matching
- [Agencies](./src/domains/agencies/CONTEXT.md) — agency management, configuration, and personalization
- [Dashboard](./src/domains/dashboard/CONTEXT.md) — aggregated metrics, funnel views, and revenue reporting
- [Shared](./src/domains/_shared/CONTEXT.md) — cross-domain types, utilities, and conventions

## Relationships

- **Leads → Travelers**: When a lead reaches `Ganho`, a traveler record is created (or matched to an existing one)
- **Leads → Payments**: When a lead reaches `Ganho`, a payment plan may be created
- **Leads → Messaging**: Messaging renders templates using lead context (stage, traveler, trip)
- **Trips → Leads**: Leads reference a trip; the trip defines custom fields collected during submission
- **Agencies → All**: Agencies own the configuration that scopes all other domains (branding, users, templates)
- **Dashboard → All**: Dashboard reads aggregated data from leads, payments, and trips

## Notes

- Each `CONTEXT.md` is a **glossary** — it defines the domain's ubiquitous language, not implementation details.
- ADRs live in `docs/adr/` (system-wide) or `src/domains/<domain>/docs/adr/` (domain-specific).
- These files are **living documents** — they are NOT part of the docs lifecycle (specs/plans/work journals). They are glossaries.
- The `CONTEXT.md` files are **created lazily** by the `domain-modeling` skill — they don't exist until the first term in that domain is resolved. Missing files above are expected; the links become valid as the glossary grows.
