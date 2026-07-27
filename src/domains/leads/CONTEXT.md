# Leads Domain Glossary

> Living document. Updated inline as terms are resolved.
> See `CONTEXT-MAP.md` at repo root for the index.

## Core Entities

### Submission

The row in `trip_submissions` that represents a lead's interest in a specific trip group. It carries both fixed traveler fields (`full_name`, `email`, `phone`, `party_size`, `notes`) and a JSON `custom` field for arbitrary answers to the trip's custom form. Always belongs to a trip group and to an agency.

Created from two sources:

- `public_form` — filled by the traveler on the trip's public form.
- `manual` — created by an agency member via the `manual-lead` flow.

A submission carries a single `status` (see Pipeline) and accumulates notes and status transitions over time.

### Traveler

The deduplicated person behind one or more submissions. Created or matched when a submission reaches `Ganho`. Lives in the `travelers` table; belongs to an agency; may be linked to many submissions. The traveler owns the contact info (email, phone, full name) that submissions display — submissions do not store their own copy in the long-lived sense, they reference the traveler.

### Lead / Submission

The terms are used interchangeably in the codebase to mean the same row in `trip_submissions`. UI surfaces favor "lead" (`Submissões`, `Novo lead`); schema and repository code favor "submission" (`SubmissionListItem`, `selectNotesBySubmission`). No data model difference.

## Pipeline

### SubmissionStatus

The 5-stage pipeline that every submission moves through:

```
new → contacted → negotiating → won | lost
```

`new`, `contacted`, and `negotiating` are non-terminal. `won` and `lost` are terminal — once a submission enters either, it is closed and counted (won → revenue, lost → funnel drop-off).

Declared as `SubmissionStatus = "new" | "contacted" | "negotiating" | "won" | "lost"` in `schemas/submission.ts`.

### LEAD_STAGES

The canonical array of pipeline stages in display order. Each entry carries `key`, `label` (pt-BR), `order`, and the boolean flags `isTerminal`, `isWon`, `isLost`. Drives UI labels, ordering, and gating of stage-conditional actions.

Source: `services/lead-pipeline.ts`.

### LeadStage / LeadStageKey

`LeadStage` is the per-stage record shape; `LeadStageKey` is the union of stage keys (`"new" | "contacted" | "negotiating" | "won" | "lost"`). Derived types from `LEAD_STAGES`.

### TerminalTransitionMetadata

The JSON metadata attached to a status transition that enters `won` or `lost`. Strict shapes per target status (see `STATUS_EXTRAS`):

- `won` → `{ closed_value_cents: number; notes?: string }`
- `lost` → `{ loss_reason: LossReason; notes?: string }`

Validation runs through `validateStatusMetadata(toStatus, metadata)` against the per-status `STATUS_EXTRAS` schema. Each extras schema is `.strict()`, so cross-status fields are rejected.

### WonTransitionMetadata / LostTransitionMetadata

Narrowed forms of `TerminalTransitionMetadata` returned by `validateStatusMetadata` overloads when the target status is known at the type level.

### Qualified Lead

A product milestone, not a stored pipeline status and not a new enum value. A submission counts as qualified when its status is `contacted` or `negotiating`; a `won` submission also counts as qualified because a won lead is a qualified lead that was then closed. The existing 5-value pipeline (`new | contacted | negotiating | won | lost`) is unchanged.

## Status Metadata

### STATUS_EXTRAS

The record of per-status metadata Zod schemas keyed by `LeadStageKey`. Each entry is a `.strict()` object that whitelists exactly the fields that target status accepts. Drives both single and bulk transition validation.

### LossReason

The enum for why a submission was lost: `"price" | "date" | "competitor" | "no_response" | "other"`. Required for any `lost` transition metadata.

### ContactMethod

The enum for how a lead was first reached: `"whatsapp" | "phone" | "email" | "in_person"`. Optional on `contacted` transition metadata.

### lossReasonLabel / contactMethodLabel

Pure lookups that map each enum value to its pt-BR label for UI rendering.

## Notes

### Note (Lead Note)

A free-form text observation attached to a submission. Stored in `lead_notes`. Properties:

- 1–2000 characters (enforced by `createLeadNoteSchema` / `updateLeadNoteSchema`).
- Owned by a submission, optionally written by a user (`author_user_id`).
- Shared across the agency that owns the submission — any agency member can create, edit, or delete.
- Not versioned — `updateLeadNoteSchema` only changes the body; there is no audit log of edits.

**`trip_submissions.notes` vs `lead_notes.body`:** The `trip_submissions` row carries a legacy `notes` column — a free-form observation frozen at submission time (often the same data as the public form's "Observações" textarea). The `lead_notes` table is the new agency-shared observation log: append-only timeline entries written and edited by agency members after the submission lands. When rendering "what was said about this lead", prefer `lead_notes` (shared, auditable) over `trip_submissions.notes` (frozen, single value).

### LeadNoteRow

The repository row type for a `lead_notes` entry. Carries the raw snake_case columns (`submission_id`, `author_user_id`, `created_at`, `updated_at`) consumed by the repositories and by `mergeActivity`.

### createLeadNoteSchema / updateLeadNoteSchema / deleteLeadNoteSchema

The three Zod schemas that gate the corresponding server actions. Each validates a UUID plus the relevant payload (`body: 1..2000` for create/update, `noteId` for delete).

## Activity Feed

### StatusHistoryRow

The repository row type for `submission_status_history`. Captures one transition event: `from_status`, `to_status`, `changed_by_user_id`, `changed_at`, `metadata`. Source of truth for the audit trail of stage moves.

### ActivityEntry

The discriminated union used by the activity feed UI to render a single timeline entry. Two variants:

- `{ kind: "note"; id; body; authorName; createdAt }`
- `{ kind: "transition"; id; fromStatus; toStatus; changedAt; changedByName; metadata }`

Notes and transitions share one ordering so the feed reads as one interleaved timeline per submission.

### mergeActivity

The pure function that turns `LeadNoteRow[]` and `StatusHistoryRow[]` into a single chronologically sorted `ActivityEntry[]`. Lives in `services/activity-feed.ts`. Takes an `authorLookup(userId) → name | null` callback so the merge never depends on a database client — the caller resolves names. Sorts by timestamp descending; ties put notes before transitions.

## Editing

### Lead Edit Schemas

Three Zod schemas that gate the editing server actions:

- `updateLeadContactSchema` — change the traveler's display name, email, and phone on a submission. Phone validated by `PHONE_CHARS_REGEX`.
- `updateCustomFieldValuesSchema` — replace the `custom` JSON map for a submission. Bounded by `customFieldLimits` (max 50 keys, max 102_400 serialized chars, each key matched by `CUSTOM_FIELD_KEY_REGEX`).
- Manual-lead schemas (`manual-lead.ts`) — used by the dedicated "manual lead" creation flow.

### customFieldLimits

The shared Zod `superRefine` used by both `updateCustomFieldValuesSchema` and the manual-lead schemas. Enforces key count, key shape, and total serialized size. Internal to the leads domain — consumers must call the schemas, not the refiners directly.

## Metrics

### emitBulkMetric

Server-side helper that emits a structured metric event with the `BULK_METRIC_PREFIX`. Used by bulk transition actions to report selection sizes and outcomes to the analytics pipeline.

### BulkMetricPayload

The shape of the payload accepted by `emitBulkMetric`. Documented as a public type so callers in other domains can construct metrics safely.

## Boundaries

- Public surface: `src/domains/leads/index.ts` (types, schemas, pure services, and lookups).
- Server-only: `repositories/*`, `services/*` action helpers, anything that imports `@/integrations/supabase/server`. Reached by other domains only through server actions or the public barrel.
- Cross-domain handoff: a submission reaching `Ganho` triggers the leads→travelers (record created or matched) and leads→payments (plan may be created) flows. See `CONTEXT-MAP.md`.
- **Submission plan lifecycle (payments):** status actions that touch payment plans must import only `@/domains/payments/server`. Leads owns pipeline facts (`isRevenueStatus`, `selectSubmissionContext`) and maps lifecycle error codes to user-facing copy. Payments owns plan field parse/validate, atomic won+plan commit, revenue-exit plan policy (`prepareRevenueExit`), archive-after-exit, and the bulk active-plan guard. Leads must not import payments `repositories/*` or internal `services/*`.
