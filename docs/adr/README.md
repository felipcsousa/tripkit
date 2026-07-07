# Architecture Decision Records

This directory holds system-wide ADRs — decisions that are:

1. **Hard to reverse** — the cost of changing your mind later is meaningful
2. **Surprising without context** — a future reader will wonder "why did they do it this way?"
3. **The result of a real trade-off** — there were genuine alternatives and you picked one for specific reasons

## Format

```md
# {Short title of the decision}

{1-3 sentences: what's the context, what did we decide, and why.}
```

Optional sections (only when they add genuine value):

- **Status** frontmatter: `proposed | accepted | deprecated | superseded by ADR-NNNN`
- **Considered Options** — only when rejected alternatives are worth remembering
- **Consequences** — only when non-obvious downstream effects need to be called out

## Numbering

Sequential: `0001-slug.md`, `0002-slug.md`, etc. Scan this directory for the highest existing number and increment by one.

## Lifecycle

ADRs are **immutable once accepted** — same rule as `docs/audits/`:

- Never edit an accepted ADR
- To revisit a decision, create a new ADR that supersedes the old one
- Mark the old ADR as `superseded by ADR-NNNN` in its status frontmatter
- Never delete an ADR

## Location

- **System-wide ADRs** (cross-cutting concerns, infrastructure, deployment): this directory (`docs/adr/`)
- **Domain-specific ADRs**: `src/domains/<domain>/docs/adr/` — create lazily when the first domain ADR is needed

When in doubt, prefer the domain-specific location. System-wide ADRs are for decisions that span multiple domains or affect the entire system.

## When NOT to create an ADR

If a decision is easy to reverse, skip it — you'll just reverse it. If it's not surprising, nobody will wonder why. If there was no real alternative, there's nothing to record beyond "we did the obvious thing."
