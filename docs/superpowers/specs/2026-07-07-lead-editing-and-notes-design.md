---
title: Lead editing and notes
status: Locked
date: 2026-07-07
author: brainstorm session
cycle: lead-editing-and-notes
---

# Lead Editing and Notes

## 1. Problem

After a lead is created, the agent cannot update any of its fields. Today the
only mutable data on `trip_submissions` is `status` (via the
`transition_submission_status` RPC). Common operational situations have no
remediation:

- Email or phone typed wrong at creation — must be re-typed from scratch via a
  new submission.
- Lead's `party_size` or custom field answers change after a WhatsApp
  conversation.
- Agent needs to record observations over time ("cliente perguntou sobre café
  da manhã", "ligar na sexta") without firing a status transition.

Notes today are fragmented and frozen. `trip_submissions.notes` is captured
once at creation. `submission_status_history.metadata.notes` is captured once
at transition and lives bound to that event. There is no free-form, evolving
note channel for agents.

## 2. Goals

- Allow agents to edit the traveler's contact data (name, email, phone) on a
  lead after creation.
- Allow agents to edit custom field answers on a lead after creation.
- Remove `party_size` from the user-facing forms and displays (column stays
  in the database with default 1 — no migration).
- Introduce a per-lead activity timeline that mixes status transitions with
  free-form notes, both rendered chronologically.
- Notes are plain text, max 2000 chars, shared across the agency, freely
  editable and deletable, allowed in any status (including terminal won/lost).

## 3. Non-goals

- No private notes per user. All notes are agency-scoped.
- No notification system for note creation or edits.
- No markdown / formatting in notes (plain text only).
- No migration of existing frozen notes (in `trip_submissions.notes` and in
  `submission_status_history.metadata.notes`). They stay where they are.
- No event-sourcing refactor. The activity feed is computed at read time by
  merging two sources on the client. Migration to event-sourcing remains an
  open path — see §11.
- No change to public form behavior beyond removing `party_size`.

## 4. Data model

### New table: `lead_notes`

```sql
CREATE TABLE lead_notes (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id uuid NOT NULL REFERENCES trip_submissions(id) ON DELETE CASCADE,
  author_user_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  body          text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 2000),
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_lead_notes_submission ON lead_notes(submission_id, created_at DESC);

-- RLS: gated by agency_members on the parent trip_submissions row.
-- SELECT/INSERT/UPDATE/DELETE: any agent of the same agency.

-- Trigger: set updated_at on row UPDATE (same pattern as other tables).
```

Notes:
- `author_user_id` is nullable with `ON DELETE SET NULL` so a deleted agent
  does not erase the note — only anonymizes authorship.
- `body` length is enforced both at the Zod layer (`.max(2000)`) and the CHECK
  constraint as a defense in depth.
- `ON DELETE CASCADE` on `submission_id` so deleting a lead removes its notes.
- No `deleted_by` / soft delete — the requirement is hard delete.

### No change to existing tables

`trip_submissions.party_size` stays with default 1. No migration. Only the
forms and display components stop referencing it.

## 5. Domain layer

### 5.1 Schemas (`src/domains/leads/schemas/lead-note.ts`)

```ts
export const createLeadNoteSchema = z.object({
  submissionId: z.uuid(),
  body: z.string().min(1).max(2000),
})

export const updateLeadNoteSchema = z.object({
  noteId: z.uuid(),
  body: z.string().min(1).max(2000),
})

export const deleteLeadNoteSchema = z.object({
  noteId: z.uuid(),
})

export const updateLeadContactSchema = z.object({
  submissionId: z.uuid(),
  fullName: z.string().min(2).max(120),
  email: z.string().max(255).email(),
  phone: z.string().min(8).max(20).regex(/^[\d+\-\s()]+$/),
})

export const updateCustomFieldValuesSchema = z.object({
  submissionId: z.uuid(),
  values: z.record(z.string(), z.unknown())
    .refine(maxKeys(50), "too many fields")
    .refine(maxTotalChars(102_400), "values too large"),
})
```

The `.max()` on `phone` precedes `.regex()` to fail fast on oversized input
and prevent ReDoS — per AGENTS.md security policy.

### 5.2 Repositories

**New** `src/domains/leads/repositories/lead-notes.ts`:
- `selectNotesBySubmission(submissionId): Promise<LeadNoteRow[]>`
  — ordered by `created_at DESC`.
- `insertLeadNote(submissionId, authorUserId, body): Promise<LeadNoteRow>`
- `updateLeadNote(noteId, body): Promise<LeadNoteRow>`
- `deleteLeadNote(noteId): Promise<void>`

**Extension** to `repositories/submissions.ts`:
- `updateCustomFieldValues(submissionId, values): Promise<void>` — direct
  UPDATE on `trip_submissions.custom_field_values`. The existing
  `validateRequiredCustomFields` is applied at the action layer before the
  write to ensure required fields stay satisfied.

**Extension** to `repositories/travelers.ts`:
- `updateTravelerContact(travelerId, agencyId, { fullName, email, phone }): Promise<void>`
  — wraps the existing sync path of `upsertTraveler`. Validates that the
  traveler belongs to the given agency before writing.

### 5.3 Actions (`src/domains/leads/actions.ts`)

Add five new server actions. Each follows the existing pattern
(`requireAgencyContext` + Zod validation + ownership check + repository
call + static localized error strings + `revalidateTag` on success).

- `createLeadNoteAction(rawInput): Promise<ActionResult>`
- `updateLeadNoteAction(rawInput): Promise<ActionResult>`
- `deleteLeadNoteAction(rawInput): Promise<ActionResult>`
- `updateLeadContactAction(rawInput): Promise<ActionResult>`
- `updateLeadCustomFieldsAction(rawInput): Promise<ActionResult>`

Ownership check pattern (same as `updateSubmissionStatusAction`):
resolve `submission.traveler_id` and `submission.trip_group.agency_id`,
reject if the caller's agency differs.

### 5.4 Public barrel (`src/domains/leads/index.ts`)

Add exports:
- Types: `LeadNoteRow`, `ActivityEntry`
- Schemas: `createLeadNoteSchema`, `updateLeadNoteSchema`,
  `deleteLeadNoteSchema`, `updateLeadContactSchema`,
  `updateCustomFieldValuesSchema`

Do NOT export actions or repositories (existing policy).

### 5.5 Service: activity merge

`src/domains/leads/services/activity-feed.ts`:

```ts
type ActivityEntry =
  | { kind: "note"; id: string; body: string;
      authorName: string | null; createdAt: string }
  | { kind: "transition"; id: string;
      fromStatus: SubmissionStatus | null; toStatus: SubmissionStatus;
      changedAt: string; metadata: Record<string, unknown> | null }

export function mergeActivity(
  notes: LeadNoteRow[],
  history: StatusHistoryRow[],
  authorLookup: (userId: string) => string | null,
): ActivityEntry[] // sorted DESC by date
```

A pure function. Unit-testable in isolation. The merge happens on the client
to keep the API surface simple and forward-compatible with a future
event-sourcing migration.

## 6. UI layer

### 6.1 ActivityTimeline (refactor of LeadDrawerTimeline)

`src/components/trips/activity-timeline.tsx` replaces
`lead-drawer-timeline.tsx`. Same visual pattern (dot + vertical line + text
+ meta), now rendering a discriminated union:

- **Note entry:** muted-gray dot, body in `text-sm`, author name + relative
  time in `font-mono text-xs`, actions "Editar" / "Excluir" in
  `text-xs text-muted-foreground`.
- **Transition entry:** colored dot by status (existing `getStatusColor`),
  `from → to` body, relative time, metadata chips (existing).

Inline editing for a note turns the body into a textarea + "Salvar" /
"Cancelar" buttons. Inline delete uses an inline confirmation
("Tem certeza? Excluir / Cancelar") — not a modal — matching the existing
form-builder pattern.

New-note input lives at the bottom of the section: textarea
(`min-h-15 border-border rounded-lg`) + "Salvar nota" button (Button.dark,
matching the existing primary-reactive CTA convention).

### 6.2 ContactSection (edit inline)

`src/components/trips/contact-section.tsx` gains an edit mode per row:

- Default: icon + value (linked for mailto:/tel:) + CopyButton.
- Hover state reveals a small "editar" affordance.
- Click on the value (or the edit affordance) → input replaces the value,
  CopyButton is hidden.
- Enter saves (`updateLeadContactAction`). Esc cancels.
- On success, the parent drawer refetches and the row returns to read mode.

Editing one row does not put the other row in edit mode (single-row edit).

### 6.3 FormAnswersList (edit inline)

`src/components/trips/form-answers-list.tsx` (or a new sibling) gains an
edit mode per answer:

- Default: label + value (read-only).
- Click → input / select / textarea matching the field type (from
  `formFields` metadata).
- Save → `updateLeadCustomFieldsAction`.

### 6.4 Party size removal

Remove the `party_size` input from:
- `src/components/leads/manual-lead-fixed-fields.tsx`
- `src/components/trips/public-interest-form` (server component)

Remove the `party_size` display from:
- `src/components/trips/submission-row.tsx`
- `src/components/trips/contact-section.tsx` (if applicable)
- Dashboard metrics that sum party_size (`src/domains/dashboard/`) — switch
  to count of submissions instead.

Remove `party_size` from:
- `src/domains/leads/schemas/manual-lead.ts`
- `src/domains/leads/schemas/submission.ts` (public payload)

The `trip_submissions.party_size` column stays in the DB with default 1.
`insertManualSubmission` still passes `party_size: 1`. No data migration.

### 6.5 Drawer composition

`src/components/trips/submissions-drawer.tsx`:

- Fetch payload gains `notes: LeadNoteRow[]` alongside `history`.
- A new local helper `mergeActivity(...)` produces `ActivityEntry[]`.
- The `<LeadDrawerTimeline history={history} />` becomes
  `<ActivityTimeline activity={activity} onMutate={refetch} />`.
- `<ContactSection>` becomes interactive with the new edit props.
- `<FormAnswersList>` becomes interactive with the new edit props.

No change to Sheet size, side, or layout primitives. Hairline section
separators preserved. Mono dates preserved. Fraunces only on hero name (no
change).

## 7. API contract

### `GET /api/submissions/[id]`

Extended response:
```ts
{
  submission: SubmissionWithTraveler
  notes: LeadNoteRow[]
  others: OtherSubmission[]
  history: StatusHistoryRow[]
  formFields?: FormFieldRef[]
  paymentPlan?: PaymentPlanBundle
}
```

No change to HTTP status codes. No new endpoints — all mutations go through
server actions to keep the existing pattern (auth + agency scoping +
revalidation centralized).

## 8. Failure modes

- **Action throws / network error:** server action's catch returns a static
  localized string (`"Não foi possível salvar a nota."`). Never
  `error.message`. Log raw error server-side only.
- **Zod validation fails:** action returns `{ error: localized }` from a
  static `ERRORS` map, mirroring `createManualLeadAction`.
- **Ownership check fails:** `"Esta submissão não pertence à sua agência."`
- **Body exceeds 2000 chars:** rejected by Zod before reaching the DB. The
  CHECK constraint is a belt-and-suspenders fallback.
- **Note edited after author deletion:** `author_user_id` becomes NULL. The
  timeline shows the author as "—" (or hides the author chip if NULL).
- **Stale UI after refetch:** on every mutation success, the drawer calls
  its existing `refetch()` to reload `submission`, `notes`, `history`,
  `paymentPlan`.

## 9. Testing

### Domain (unit, no mocks)
- Schemas reject empty body, body > 2000 chars, phone without `.max()`,
  values with > 50 keys or > 102 400 chars.
- `mergeActivity` correctly interleaves notes and transitions by date DESC;
  ties resolve note-before-transition; missing author handled.

### Server actions (mock Supabase + auth)
- Each of the five actions:
  - Validates input via Zod (rejects bad input).
  - Rejects when caller is not in the submission's agency.
  - Returns localized error on DB failure (no raw error.message leaked).
- `createLeadNoteAction`: rejects when `submissionId` doesn't exist.
- `updateLeadNoteAction`: rejects when note belongs to another agency's
  submission.
- `updateLeadContactAction`: calls `updateTravelerContact` with the
  resolved `agencyId`.

### API route
- `GET /api/submissions/[id]` returns `notes[]` in the payload.
- Returns 404 for unknown submission.

### React components (Testing Library)
- `ActivityTimeline` renders mixed entries; new-note input; inline edit;
  inline delete with confirmation.
- `ContactSection` toggles edit mode; Enter saves; Esc cancels; CopyButton
  hidden during edit.
- `FormAnswersList` toggles edit per row; type-appropriate input.
- `ManualLeadFixedFields` and `public-interest-form` do not render
  `party_size`.

### Accessibility (`.a11y.test.tsx`)
- `ActivityTimeline` textarea has `aria-label`. Edit / Delete buttons carry
  `aria-label` identifying the note ("Editar nota de há 2h"). Inline
  confirmation has `role="alertdialog"` and is focus-trapped.
- `ContactSection` edit inputs have `aria-label` matching the field
  (email / phone).

### Security (regression)
- RLS test: an agent from agency B cannot SELECT, INSERT, UPDATE, or DELETE
  rows in `lead_notes` whose parent submission belongs to agency A.
- `updateLeadContactAction`: an agent from agency B cannot update a
  traveler that belongs to agency A's submission.

## 10. Rollout

Single PR. Migration committed first (per AGENTS.md database policy).
The migration is reversible (`DROP TABLE lead_notes CASCADE;`). UI changes
are gated behind the same drawer that already exists, so the blast radius is
limited to the lead detail surface. The party_size removal is purely UI —
no data shape change.

## 11. Future migration path (event-sourcing)

The current design intentionally keeps `submission_status_history` and
`lead_notes` as two distinct tables, merged at read time on the client.
Migrating to a single `submission_events` table later is a contained change:

- `submission_events(event_type, event_data, occurred_at, actor_user_id)`
- `event_type` in `{ status_changed, note_added, note_edited, note_deleted,
  contact_updated }`.
- `lead_notes` and the note metadata inside `submission_status_history` get
  folded into the unified table.
- The `ActivityTimeline` component does not change — it already accepts a
  discriminated union.
- The action signatures do not change.
- Only the repositories and the data fetch path change.

This is the reason for the union type `ActivityEntry` and the
`mergeActivity` service in §5.5: they give us a clean seam to swap the data
source later.

## 12. Open questions

None at spec time. All clarifying questions resolved during brainstorming:

- ✅ Edit contact + custom fields + notes in the same cycle.
- ✅ Remove `party_size` from UI only (column stays).
- ✅ Timeline of accumulative notes, freely editable/deletable.
- ✅ Notes shared across the agency.
- ✅ Notes allowed in any status (including terminal).
- ✅ Plain text, max 2000 chars.
- ✅ Inline edit (click to edit in place).
- ✅ Unified "Atividade" timeline (notes + status transitions).
- ✅ Architectural approach: A (client-side merge, forward-compatible with C).