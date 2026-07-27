# Payments Domain Glossary

> Living document. Updated inline as terms are resolved.
> See `CONTEXT-MAP.md` at repo root for the index.

## Core concepts

### Payment plan

A structured collection schedule attached to a won Submission: total, optional deposit, installment count, first due date, payment method, and optional notes. Installments are generated in-process and persisted with the plan.

### Active plan

A non-archived payment plan for a Submission. An active plan blocks leaving the revenue (`won`) status unless the operator explicitly confirms archive-and-exit.

### Submission plan lifecycle

The payments module that owns the **seam** between Submission status changes and payment plans. Public server interface: `@/domains/payments/server`.

| Operation | Role |
|-----------|------|
| `resolveWonWithPlanIntent` | Parse FormData `paymentPlan` + validate against closed value → `absent` \| `invalid` \| `ready` |
| `commitWonWithPlan` | Atomic won + plan RPC (throws on infra failure) |
| `prepareRevenueExit` | Plan-side policy when **already known** to be leaving revenue: guard or archive token |
| `archiveAfterRevenueExit` | Idempotent archive after confirmed exit status RPC |
| `assertNoActivePlansForStatusChange` | Bulk guard; throws `ActivePaymentPlansBlockStatusChangeError` |

Error codes (`SUBMISSION_PLAN_LIFECYCLE_ERROR`) are stable tokens; leads maps them to localized strings.

## Boundaries

- **Client-safe barrel:** `src/domains/payments/index.ts` — types, schemas, pure generators/summaries. No server-only modules.
- **Server surface:** `src/domains/payments/server.ts` — Submission plan lifecycle ops for cross-domain callers (leads status actions).
- **Internal:** `repositories/*`, `services/active-plan-guard`, `services/payment-plan-fields`, `repositories/transition-to-won` — implementation behind the lifecycle module; not imported by other domains.
- **Does not own:** Submission pipeline predicates (`isRevenueStatus`) or loading Submission rows. Callers pass `agencyId` / ids after deciding leave-revenue in leads.
- **Sibling path:** `createPaymentPlanForSubmission` (plan after already-won) stays on payments actions; not folded into the lifecycle commit path.
