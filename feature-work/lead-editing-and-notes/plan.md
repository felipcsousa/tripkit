# Lead Editing and Notes — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use `superpowers:executing-plans` to implement this plan task-by-task.

**Goal:** Add lead editing (contact + custom fields), a unified activity timeline (notes + status transitions), and remove `party_size` from the UI.

**Architecture:** New `lead_notes` table with full CRUD via actions+repositories (existing pattern). Client-side merge of `notes[]` and `history[]` into a unified `ActivityEntry[]` timeline. Inline edit on `ContactSection` and `FormAnswersList`. `ActivityTimeline` replaces `LeadDrawerTimeline`. Column `party_size` stays in DB; only UI/schema references are removed.

**Tech Stack:** Next 16 App Router, Supabase (Postgres + RLS + RPC), Zod, Vitest + Testing Library, shadcn/ui, Tailwind.

**Spec:** `docs/superpowers/specs/2026-07-07-lead-editing-and-notes-design.md` (Locked)

---

## Conventions (read before starting)

- `import "server-only"` is ALWAYS the first line of repositories, actions, and cache modules.
- `.max()` BEFORE `.regex()` on every Zod string (ReDoS policy).
- Repositories: `if (error) throw error` — never return null.
- Actions: wrap body in `runAction(label, async () => { ... })`. Catch blocks return static localized strings from an `ERRORS` map. Never leak `error.message`.
- Cache invalidation: `invalidateCustomerAffectedPaths({ tripId })` (not `revalidateTag`).
- Touch targets mobile: `min-h-11 min-w-11 md:min-h-9 md:min-w-9`.
- Test commands: `npm run test` (single run), `npm run lint`, `npm run build`.
- Commit style: `feat:`, `fix:`, `chore:`, `refactor:`, `docs:`, `test:`, `perf:` — one logical change per commit.
- Migration files live in `supabase/migrations/` and MUST be committed before `supabase db push`.

---

## Task 1: Database migration — `lead_notes` table

**Files:**
- Create: `supabase/migrations/<timestamp>_create_lead_notes.sql`
- Test: no unit test (RLS regression test is in Task 7)

**Step 1: Generate migration file**

Run: `supabase migration new create_lead_notes`
Expected: file `supabase/migrations/<timestamp>_create_lead_notes.sql` created.

**Step 2: Write the migration**

```sql
-- ============================================================================
-- lead_notes — free-form notes attached to a trip_submissions row.
-- ----------------------------------------------------------------------------
-- Design source: docs/superpowers/specs/2026-07-07-lead-editing-and-notes-design.md
-- Conventions inherited from 20260701150000_create_message_templates.sql.
-- Notes are shared across the agency (no per-user visibility), freely editable
-- and deletable, allowed in any submission status.
-- ============================================================================

-- 1. Table ------------------------------------------------------------------
create table if not exists public.lead_notes (
  id            uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.trip_submissions(id) on delete cascade,
  author_user_id uuid references public.profiles(id) on delete set null,
  body          text not null check (char_length(body) between 1 and 2000),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- 2. Index ------------------------------------------------------------------
create index if not exists idx_lead_notes_submission
  on public.lead_notes(submission_id, created_at desc);

-- 3. Row Level Security -----------------------------------------------------
alter table public.lead_notes enable row level security;

drop policy if exists "Agency members can read lead notes" on public.lead_notes;
create policy "Agency members can read lead notes"
  on public.lead_notes for select to authenticated
  using (submission_id in (
    select ts.id from public.trip_submissions ts
    join public.trip_groups tg on tg.id = ts.trip_group_id
    where tg.agency_id in (select agency_id from public.agency_members where user_id = auth.uid())
  ));

drop policy if exists "Agency members can insert lead notes" on public.lead_notes;
create policy "Agency members can insert lead notes"
  on public.lead_notes for insert to authenticated
  with check (submission_id in (
    select ts.id from public.trip_submissions ts
    join public.trip_groups tg on tg.id = ts.trip_group_id
    where tg.agency_id in (select agency_id from public.agency_members where user_id = auth.uid())
  ));

drop policy if exists "Agency members can update lead notes" on public.lead_notes;
create policy "Agency members can update lead notes"
  on public.lead_notes for update to authenticated
  using (submission_id in (
    select ts.id from public.trip_submissions ts
    join public.trip_groups tg on tg.id = ts.trip_group_id
    where tg.agency_id in (select agency_id from public.agency_members where user_id = auth.uid())
  ));

drop policy if exists "Agency members can delete lead notes" on public.lead_notes;
create policy "Agency members can delete lead notes"
  on public.lead_notes for delete to authenticated
  using (submission_id in (
    select ts.id from public.trip_submissions ts
    join public.trip_groups tg on tg.id = ts.trip_group_id
    where tg.agency_id in (select agency_id from public.agency_members where user_id = auth.uid())
  ));

-- 4. updated_at trigger (reuses public.set_updated_at) ----------------------
drop trigger if exists trg_lead_notes_updated_at on public.lead_notes;
create trigger trg_lead_notes_updated_at
  before update on public.lead_notes
  for each row execute function public.set_updated_at();
```

**Step 3: Commit the migration (before applying)**

```bash
git add supabase/migrations/<timestamp>_create_lead_notes.sql
git commit -m "feat: add lead_notes migration"
```

**Step 4: Apply the migration**

Run: `supabase db push` (or `supabase migration up`)
Expected: migration applies cleanly.

---

## Task 2: Schemas — lead-note + edit

**Files:**
- Create: `src/domains/leads/schemas/lead-note.ts`
- Create: `src/domains/leads/schemas/__tests__/lead-note.test.ts`

**Step 1: Write the failing test**

```typescript
// src/domains/leads/schemas/__tests__/lead-note.test.ts
import { describe, it, expect } from "vitest"
import {
  createLeadNoteSchema,
  updateLeadNoteSchema,
  deleteLeadNoteSchema,
  updateLeadContactSchema,
  updateCustomFieldValuesSchema,
} from "../lead-note"

describe("createLeadNoteSchema", () => {
  it("accepts a valid note", () => {
    const result = createLeadNoteSchema.safeParse({
      submissionId: "00000000-0000-4000-8000-000000000001",
      body: "Cliente perguntou sobre café da manhã.",
    })
    expect(result.success).toBe(true)
  })
  it("rejects empty body", () => {
    const result = createLeadNoteSchema.safeParse({
      submissionId: "00000000-0000-4000-8000-000000000001",
      body: "",
    })
    expect(result.success).toBe(false)
  })
  it("rejects body > 2000 chars", () => {
    const result = createLeadNoteSchema.safeParse({
      submissionId: "00000000-0000-4000-8000-000000000001",
      body: "x".repeat(2001),
    })
    expect(result.success).toBe(false)
  })
  it("rejects invalid submissionId", () => {
    const result = createLeadNoteSchema.safeParse({ submissionId: "not-a-uuid", body: "ok" })
    expect(result.success).toBe(false)
  })
})

describe("updateLeadContactSchema", () => {
  it("accepts valid contact", () => {
    const result = updateLeadContactSchema.safeParse({
      submissionId: "00000000-0000-4000-8000-000000000001",
      fullName: "Maria Silva",
      email: "maria@x.com",
      phone: "11988881234",
    })
    expect(result.success).toBe(true)
  })
  it("rejects phone with invalid chars", () => {
    const result = updateLeadContactSchema.safeParse({
      submissionId: "00000000-0000-4000-8000-000000000001",
      fullName: "Maria Silva",
      email: "maria@x.com",
      phone: "11#98888#1234",
    })
    expect(result.success).toBe(false)
  })
  it("rejects fullName < 2 chars", () => {
    const result = updateLeadContactSchema.safeParse({
      submissionId: "00000000-0000-4000-8000-000000000001",
      fullName: "M",
      email: "maria@x.com",
      phone: "11988881234",
    })
    expect(result.success).toBe(false)
  })
})

describe("updateCustomFieldValuesSchema", () => {
  it("rejects values with > 50 keys", () => {
    const values: Record<string, unknown> = {}
    for (let i = 0; i < 51; i++) values[`field_${i}`] = "x"
    const result = updateCustomFieldValuesSchema.safeParse({
      submissionId: "00000000-0000-4000-8000-000000000001",
      values,
    })
    expect(result.success).toBe(false)
  })
})
```

**Step 2: Run — verify it fails**

Run: `npm run test -- src/domains/leads/schemas/__tests__/lead-note.test.ts`
Expected: FAIL — module not found.

**Step 3: Implement**

```typescript
// src/domains/leads/schemas/lead-note.ts
import { z } from "zod"

const PHONE_CHARS_REGEX = /^[\d+\-\s()]+$/
const CUSTOM_FIELD_MAX_KEYS = 50
const CUSTOM_FIELD_MAX_CHARS = 102_400

export const createLeadNoteSchema = z.object({
  submissionId: z.string().uuid(),
  body: z.string().min(1).max(2000),
})

export const updateLeadNoteSchema = z.object({
  noteId: z.string().uuid(),
  body: z.string().min(1).max(2000),
})

export const deleteLeadNoteSchema = z.object({
  noteId: z.string().uuid(),
})

export const updateLeadContactSchema = z.object({
  submissionId: z.string().uuid(),
  fullName: z.string().min(2).max(120),
  email: z.string().max(255).email(),
  phone: z.string().min(8).max(20).regex(PHONE_CHARS_REGEX, "Telefone contém caracteres inválidos"),
})

function customFieldLimits(value: Record<string, unknown>, ctx: z.RefinementCtx): void {
  const keys = Object.keys(value)
  if (keys.length > CUSTOM_FIELD_MAX_KEYS) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: `Máximo de ${CUSTOM_FIELD_MAX_KEYS} campos.`,
      path: [],
    })
    return
  }
  if (JSON.stringify(value).length > CUSTOM_FIELD_MAX_CHARS) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: `Conteúdo dos campos excede o limite.`,
      path: [],
    })
  }
}

export const updateCustomFieldValuesSchema = z.object({
  submissionId: z.string().uuid(),
  values: z.record(z.string(), z.unknown()).superRefine(customFieldLimits),
})

export type CreateLeadNoteInput = z.infer<typeof createLeadNoteSchema>
export type UpdateLeadNoteInput = z.infer<typeof updateLeadNoteSchema>
export type DeleteLeadNoteInput = z.infer<typeof deleteLeadNoteSchema>
export type UpdateLeadContactInput = z.infer<typeof updateLeadContactSchema>
export type UpdateCustomFieldValuesInput = z.infer<typeof updateCustomFieldValuesSchema>
```

**Step 4: Run — verify it passes**

Run: `npm run test -- src/domains/leads/schemas/__tests__/lead-note.test.ts`
Expected: PASS.

**Step 5: Commit**

```bash
git add src/domains/leads/schemas/lead-note.ts src/domains/leads/schemas/__tests__/lead-note.test.ts
git commit -m "feat(leads): add lead-note and edit schemas"
```

---

## Task 3: Repository — `lead-notes.ts`

**Files:**
- Create: `src/domains/leads/repositories/lead-notes.ts`

**Step 1: Write the repository**

```typescript
// src/domains/leads/repositories/lead-notes.ts
import "server-only"
import { createClient } from "@/integrations/supabase/server"

export interface LeadNoteRow {
  id: string
  submission_id: string
  author_user_id: string | null
  body: string
  created_at: string
  updated_at: string
}

export async function selectNotesBySubmission(submissionId: string): Promise<LeadNoteRow[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("lead_notes")
    .select("*")
    .eq("submission_id", submissionId)
    .order("created_at", { ascending: false })
  if (error) throw error
  return (data ?? []) as LeadNoteRow[]
}

export async function insertLeadNote(
  submissionId: string,
  authorUserId: string,
  body: string,
): Promise<LeadNoteRow> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("lead_notes")
    .insert({ submission_id: submissionId, author_user_id: authorUserId, body })
    .select("*")
    .single()
  if (error) throw error
  return data as LeadNoteRow
}

export async function updateLeadNote(noteId: string, body: string): Promise<LeadNoteRow> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("lead_notes")
    .update({ body })
    .eq("id", noteId)
    .select("*")
    .single()
  if (error) throw error
  return data as LeadNoteRow
}

export async function deleteLeadNote(noteId: string): Promise<void> {
  const supabase = await createClient()
  const { error } = await supabase.from("lead_notes").delete().eq("id", noteId)
  if (error) throw error
}
```

No unit test for repositories (they are thin Supabase wrappers; integration coverage comes via the action tests in Task 5).

**Step 2: Commit**

```bash
git add src/domains/leads/repositories/lead-notes.ts
git commit -m "feat(leads): add lead-notes repository"
```

---

## Task 4: Repository extensions — `updateCustomFieldValues`, `updateTravelerContact`

**Files:**
- Modify: `src/domains/leads/repositories/submissions.ts`
- Modify: `src/domains/leads/repositories/travelers.ts`

**Step 1: Add `updateCustomFieldValues` to `submissions.ts`**

Append to `src/domains/leads/repositories/submissions.ts`:

```typescript
export async function updateCustomFieldValues(
  submissionId: string,
  values: Record<string, unknown>,
): Promise<void> {
  const supabase = await createClient()
  const { error } = await supabase
    .from("trip_submissions")
    .update({ custom_field_values: values })
    .eq("id", submissionId)
  if (error) throw error
}
```

**Step 2: Add `updateTravelerContact` to `travelers.ts`**

Append to `src/domains/leads/repositories/travelers.ts`:

```typescript
export async function updateTravelerContact(
  travelerId: string,
  agencyId: string,
  input: { fullName: string; email: string; phone: string },
): Promise<void> {
  const supabase = await createClient()
  const { data: existing, error: lookupErr } = await supabase
    .from("travelers")
    .select("id, agency_id")
    .eq("id", travelerId)
    .maybeSingle()
  if (lookupErr) throw lookupErr
  if (!existing) throw new Error("Traveler não encontrado para o id informado.")
  if (existing.agency_id !== agencyId) throw new Error("Traveler não pertence à agência.")

  const { error } = await supabase
    .from("travelers")
    .update({ full_name: input.fullName, email: input.email, phone: input.phone })
    .eq("id", travelerId)
    .eq("agency_id", agencyId)
  if (error) throw error
}
```

**Step 3: Run lint to verify**

Run: `npm run lint`
Expected: 0 errors.

**Step 4: Commit**

```bash
git add src/domains/leads/repositories/submissions.ts src/domains/leads/repositories/travelers.ts
git commit -m "feat(leads): add updateCustomFieldValues and updateTravelerContact"
```

---

## Task 5: Service — `mergeActivity` (pure function)

**Files:**
- Create: `src/domains/leads/services/activity-feed.ts`
- Create: `src/domains/leads/services/__tests__/activity-feed.test.ts`

**Step 1: Write the failing test**

```typescript
// src/domains/leads/services/__tests__/activity-feed.test.ts
import { describe, it, expect } from "vitest"
import { mergeActivity } from "../activity-feed"
import type { LeadNoteRow } from "@/domains/leads/repositories/lead-notes"

const note = (over: Partial<LeadNoteRow> = {}): LeadNoteRow => ({
  id: "n-1",
  submission_id: "s-1",
  author_user_id: "u-1",
  body: "hello",
  created_at: "2026-07-07T10:00:00Z",
  updated_at: "2026-07-07T10:00:00Z",
  ...over,
})

const transition = (over: Partial<Record<string, unknown>> = {}) => ({
  id: "h-1",
  from_status: "new" as const,
  to_status: "contacted" as const,
  changed_at: "2026-07-07T11:00:00Z",
  metadata: null,
  ...over,
})

describe("mergeActivity", () => {
  it("returns empty when both inputs are empty", () => {
    expect(mergeActivity([], [], () => null)).toEqual([])
  })

  it("returns only notes when history is empty", () => {
    const out = mergeActivity([note()], [], () => "Felipe")
    expect(out).toHaveLength(1)
    expect(out[0]).toMatchObject({ kind: "note", body: "hello", authorName: "Felipe" })
  })

  it("returns only transitions when notes is empty", () => {
    const out = mergeActivity([], [transition()], () => null)
    expect(out).toHaveLength(1)
    expect(out[0]).toMatchObject({ kind: "transition", toStatus: "contacted" })
  })

  it("merges and sorts DESC by date", () => {
    const out = mergeActivity(
      [note({ created_at: "2026-07-07T09:00:00Z" })],
      [transition({ changed_at: "2026-07-07T11:00:00Z" })],
      () => null,
    )
    expect(out[0]).toMatchObject({ kind: "transition" })
    expect(out[1]).toMatchObject({ kind: "note" })
  })

  it("resolves note author name via lookup", () => {
    const out = mergeActivity([note({ author_user_id: "u-9" })], [], (id) =>
      id === "u-9" ? "Maria" : null,
    )
    expect(out[0]).toMatchObject({ authorName: "Maria" })
  })

  it("returns null authorName when lookup misses or author is null", () => {
    const out = mergeActivity([note({ author_user_id: null })], [], () => "x")
    expect(out[0]).toMatchObject({ authorName: null })
  })

  it("places note before transition on a date tie (stable ordering)", () => {
    const ts = "2026-07-07T10:00:00Z"
    const out = mergeActivity(
      [note({ created_at: ts })],
      [transition({ changed_at: ts })],
      () => null,
    )
    expect(out[0]).toMatchObject({ kind: "note" })
    expect(out[1]).toMatchObject({ kind: "transition" })
  })
})
```

**Step 2: Run — verify it fails**

Run: `npm run test -- src/domains/leads/services/__tests__/activity-feed.test.ts`
Expected: FAIL — module not found.

**Step 3: Implement**

```typescript
// src/domains/leads/services/activity-feed.ts
import type { SubmissionStatus } from "../schemas/submission"
import type { LeadNoteRow } from "../repositories/lead-notes"

export interface StatusHistoryRow {
  id: string
  from_status: SubmissionStatus | null
  to_status: SubmissionStatus
  changed_at: string
  metadata: Record<string, unknown> | null
}

export type ActivityEntry =
  | {
      kind: "note"
      id: string
      body: string
      authorName: string | null
      createdAt: string
    }
  | {
      kind: "transition"
      id: string
      fromStatus: SubmissionStatus | null
      toStatus: SubmissionStatus
      changedAt: string
      metadata: Record<string, unknown> | null
    }

export function mergeActivity(
  notes: LeadNoteRow[],
  history: StatusHistoryRow[],
  authorLookup: (userId: string) => string | null,
): ActivityEntry[] {
  const noteEntries: ActivityEntry[] = notes.map((n) => ({
    kind: "note" as const,
    id: n.id,
    body: n.body,
    authorName: n.author_user_id ? authorLookup(n.author_user_id) : null,
    createdAt: n.created_at,
  }))
  const transitionEntries: ActivityEntry[] = history.map((h) => ({
    kind: "transition" as const,
    id: h.id,
    fromStatus: h.from_status,
    toStatus: h.to_status,
    changedAt: h.changed_at,
    metadata: h.metadata,
  }))
  // Sort DESC by date. On a tie, notes come first (stable, deterministic).
  return [...noteEntries, ...transitionEntries].sort((a, b) => {
    const aTs = a.kind === "note" ? a.createdAt : a.changedAt
    const bTs = b.kind === "note" ? b.createdAt : b.changedAt
    if (aTs === bTs) {
      // Notes first on ties
      if (a.kind === "note" && b.kind === "transition") return -1
      if (a.kind === "transition" && b.kind === "note") return 1
      return 0
    }
    return bTs.localeCompare(aTs)
  })
}
```

**Step 4: Run — verify it passes**

Run: `npm run test -- src/domains/leads/services/__tests__/activity-feed.test.ts`
Expected: PASS.

**Step 5: Commit**

```bash
git add src/domains/leads/services/activity-feed.ts src/domains/leads/services/__tests__/activity-feed.test.ts
git commit -m "feat(leads): add mergeActivity service"
```

---

## Task 6: Actions — five new server actions

**Files:**
- Modify: `src/domains/leads/actions.ts`
- Create: `src/domains/leads/__tests__/actions-notes.test.ts`
- Create: `src/domains/leads/__tests__/actions-edit.test.ts`

This task is large — split into three sub-tasks: notes actions, contact action, custom fields action. Each follows the same TDD pattern.

### Task 6a: Note actions (create / update / delete)

**Step 1: Write failing tests** in `src/domains/leads/__tests__/actions-notes.test.ts`

Use the action test pattern from `actions.test.ts` — `vi.hoisted` for Supabase mock + auth mock + cache invalidator mock. Mock `selectNotesBySubmission`, `insertLeadNote`, `updateLeadNote`, `deleteLeadNote` repositories.

Tests to write:
- `createLeadNoteAction` happy path — returns `{ ok: true }`, calls `insertLeadNote`.
- `createLeadNoteAction` rejects when submission not in agency.
- `createLeadNoteAction` rejects empty body.
- `createLeadNoteAction` returns localized error on DB failure.
- `updateLeadNoteAction` happy path.
- `updateLeadNoteAction` rejects when note not in agency.
- `deleteLeadNoteAction` happy path.

**Step 2: Run — verify FAIL**

Run: `npm run test -- src/domains/leads/__tests__/actions-notes.test.ts`

**Step 3: Implement** in `src/domains/leads/actions.ts`

Ownership check helper for submissions (refactor existing pattern in `updateSubmissionStatusAction`):

```typescript
async function requireSubmissionOwnership(
  submissionId: string,
  agencyId: string,
): Promise<{ travelerId: string; tripGroupId: string } | { error: string }> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("trip_submissions")
    .select("traveler_id, trip_groups!inner(agency_id)")
    .eq("id", submissionId)
    .maybeSingle()
  if (error) throw error
  if (!data) return { error: ERRORS.SUBMISSION_NOT_FOUND }
  const row = data as {
    traveler_id: string
    trip_groups: { agency_id: string } | Array<{ agency_id: string }>
  }
  const submissionAgencyId = Array.isArray(row.trip_groups)
    ? row.trip_groups[0]?.agency_id
    : row.trip_groups?.agency_id
  if (submissionAgencyId !== agencyId) return { error: ERRORS.CROSS_AGENCY }
  return { travelerId: row.traveler_id, tripGroupId: "" }
}
```

Three new actions (`createLeadNoteAction`, `updateLeadNoteAction`, `deleteLeadNoteAction`), each wrapped in `runAction`, parsing with Zod, checking ownership (for create: submission ownership; for update/delete: look up the note's submission_id first, then check ownership).

**Step 4: Run — verify PASS**

Run: `npm run test -- src/domains/leads/__tests__/actions-notes.test.ts`

**Step 5: Commit**

```bash
git add src/domains/leads/actions.ts src/domains/leads/__tests__/actions-notes.test.ts
git commit -m "feat(leads): add create/update/delete note actions"
```

### Task 6b: Contact edit action

Same TDD pattern. Tests in `src/domains/leads/__tests__/actions-edit.test.ts`:
- `updateLeadContactAction` happy path — calls `updateTravelerContact`.
- rejects when submission not in agency.
- rejects invalid email/phone/name.
- returns localized error on DB failure.

Implement `updateLeadContactAction` following the same structure: Zod parse → `requireAgencyContext` → `requireSubmissionOwnership` → `updateTravelerContact(travelerId, agencyId, input)` → `invalidateCustomerAffectedPaths`.

Commit: `feat(leads): add updateLeadContactAction`

### Task 6c: Custom fields edit action

Same pattern. Tests:
- `updateLeadCustomFieldsAction` happy path.
- rejects > 50 keys.
- rejects when submission not in agency.

Implement `updateLeadCustomFieldsAction`.

Commit: `feat(leads): add updateLeadCustomFieldsAction`

---

## Task 7: Barrel exports + CONTEXT.md

**Files:**
- Modify: `src/domains/leads/index.ts`
- Create: `src/domains/leads/CONTEXT.md`
- Modify: `CONTEXT-MAP.md` (if needed — confirm it already lists leads)

**Step 1: Add exports to `index.ts`**

Add:
```typescript
export type { LeadNoteRow } from "./repositories/lead-notes"
export type { ActivityEntry, StatusHistoryRow } from "./services/activity-feed"
export {
  createLeadNoteSchema,
  updateLeadNoteSchema,
  deleteLeadNoteSchema,
  updateLeadContactSchema,
  updateCustomFieldValuesSchema,
  type CreateLeadNoteInput,
  type UpdateLeadNoteInput,
  type DeleteLeadNoteInput,
  type UpdateLeadContactInput,
  type UpdateCustomFieldValuesInput,
} from "./schemas/lead-note"
```

**Step 2: Create `CONTEXT.md`**

Glossary for the leads domain (first time the file exists — domain-modeling skill triggered). Define: Lead/Submission, Traveler, Pipeline stages, Note, Activity Entry.

**Step 3: Run lint + test**

Run: `npm run lint && npm run test`
Expected: 0 errors, all tests pass.

**Step 4: Commit**

```bash
git add src/domains/leads/index.ts src/domains/leads/CONTEXT.md
git commit -m "docs(leads): export note/edit public types + create CONTEXT glossary"
```

---

## Task 8: API route — return `notes[]`

**Files:**
- Modify: `src/app/api/submissions/[submissionId]/route.ts`
- Modify: `src/app/api/submissions/__tests__/route.test.ts`

**Step 1: Write failing test**

Add to `route.test.ts`:
```typescript
it("includes notes[] in the response", async () => {
  mockSelectNotesBySubmission.mockResolvedValueOnce([
    { id: "n-1", submission_id: "s-1", author_user_id: null, body: "hello", created_at: "...", updated_at: "..." },
  ])
  const res = await GET(new Request("http://x"), { params: Promise.resolve({ submissionId: "s-1" }) })
  const json = await res.json()
  expect(json.notes).toHaveLength(1)
  expect(json.notes[0]).toMatchObject({ id: "n-1", body: "hello" })
})
```

Mock `selectNotesBySubmission` via `vi.mock("@/domains/leads/repositories/lead-notes", ...)`.

**Step 2: Run — verify FAIL**

Run: `npm run test -- src/app/api/submissions/__tests__/route.test.ts`

**Step 3: Modify the route**

In `route.ts`:
- Import `selectNotesBySubmission` from `@/domains/leads/repositories/lead-notes`.
- Add it to the `Promise.all([...])` parallel fetch.
- Add `notes` to the response JSON.

**Step 4: Run — verify PASS**

Run: `npm run test -- src/app/api/submissions/__tests__/route.test.ts`

**Step 5: Commit**

```bash
git add src/app/api/submissions/[submissionId]/route.ts src/app/api/submissions/__tests__/route.test.ts
git commit -m "feat(api): return notes[] in /api/submissions/[id]"
```

---

## Task 9: `ActivityTimeline` component (replaces `LeadDrawerTimeline`)

**Files:**
- Create: `src/components/trips/activity-timeline.tsx`
- Create: `src/components/trips/__tests__/activity-timeline.test.tsx`
- Keep `lead-drawer-timeline.tsx` for now (deleted in Task 12 when the drawer switches).

**Step 1: Write failing tests**

Tests in `activity-timeline.test.tsx`:
- Renders mixed note + transition entries sorted DESC.
- Note shows body, author (or "—" when null), relative time in mono.
- Transition shows `from → to` + colored dot + chips.
- New-note textarea has `aria-label="Adicionar nota"`.
- Click "Salvar nota" calls `createLeadNoteAction` (mocked) and `onMutate`.
- Click "Editar" on a note turns body into textarea.
- Click "Excluir" shows inline confirmation (`role="alertdialog"`).
- Confirm delete calls `deleteLeadNoteAction` and `onMutate`.

Use `userEvent.setup()`. Mock `@/domains/leads/actions` and `@/lib/feedback`.

**Step 2: Run — verify FAIL**

**Step 3: Implement `ActivityTimeline`**

Props: `{ activity: ActivityEntry[]; submissionId: string; onMutate: () => void }`.

Visual pattern (mirrors existing `LeadDrawerTimeline`):
- Container: `<section className="border-t border-border-hairline pt-4">`.
- Label: `<h3 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">Atividade</h3>` + count in mono.
- List: `<ol className="space-y-4">` with `pl-7` per item.
- Note dot: `bg-muted-foreground` (gray).
- Transition dot: existing `getStatusColor(toStatus).bg`.
- Vertical line: same pattern as timeline.
- New-note input at the bottom: textarea + Button.dark "Salvar nota".
- Inline edit: replaces body with textarea + "Salvar" / "Cancelar".
- Inline delete confirmation: `role="alertdialog"` with "Tem certeza?" + "Excluir" / "Cancelar".

**Step 4: Run — verify PASS**

**Step 5: Commit**

```bash
git add src/components/trips/activity-timeline.tsx src/components/trips/__tests__/activity-timeline.test.tsx
git commit -m "feat(trips): add ActivityTimeline component"
```

---

## Task 10: `ContactSection` inline edit

**Files:**
- Modify: `src/components/trips/contact-section.tsx`
- Modify or create: `src/components/trips/__tests__/contact-section.test.tsx`

**Step 1: Write failing tests**

- Click on email value reveals input with `aria-label="E-mail"`.
- Enter key calls `updateLeadContactAction` and `onMutate`.
- Esc key cancels edit without calling action.
- CopyButton hidden during edit.
- Editing one row does not put the other in edit mode.

**Step 2: Run — verify FAIL**

**Step 3: Implement**

Add local state `editingField: "email" | "phone" | null` and `draft: string`. On row click, set `editingField` and seed `draft`. On Enter, call `updateLeadContactAction` with both fields (the action updates the whole traveler record — send the unchanged field through unchanged). On Esc, reset.

Props gain: `travelerId: string; submissionId: string; onMutate: () => void`.

**Step 4: Run — verify PASS**

**Step 5: Commit**

```bash
git add src/components/trips/contact-section.tsx src/components/trips/__tests__/contact-section.test.tsx
git commit -m "feat(trips): inline edit on ContactSection"
```

---

## Task 11: `FormAnswersList` inline edit

**Files:**
- Modify: `src/components/trips/form-answers-list.tsx`
- Modify or create: `src/components/trips/__tests__/form-answers-list.test.tsx`

**Step 1: Write failing tests**

- Click on a value reveals an input (or select for choice fields).
- Save calls `updateLeadCustomFieldsAction` with `{ submissionId, values: { [fieldId]: newValue } }`.
- Cancel (Esc) reverts.

**Step 2: Run — verify FAIL**

**Step 3: Implement**

Add local state `editingFieldId: string | null` and `draft: unknown`. On click, set editing and seed draft with current value. Render input / select / textarea based on `field.type` from `fields` metadata. Save constructs a new `values` object merging the single changed key (keep others as-is from `answers`).

Props gain: `submissionId: string; onMutate: () => void`.

**Step 4: Run — verify PASS**

**Step 5: Commit**

```bash
git add src/components/trips/form-answers-list.tsx src/components/trips/__tests__/form-answers-list.test.tsx
git commit -m "feat(trips): inline edit on FormAnswersList"
```

---

## Task 12: Drawer composition

**Files:**
- Modify: `src/components/trips/submissions-drawer.tsx`
- Modify: `src/components/trips/__tests__/submissions-drawer.test.tsx`

**Step 1: Wire the new components**

In `submissions-drawer.tsx`:
- State gains `notes: LeadNoteRow[]`.
- Fetch payload destructures `notes` and stores it.
- Replace `<LeadDrawerTimeline history={history} />` with:
  ```tsx
  <ActivityTimeline
    activity={mergeActivity(notes, history, () => null)}
    submissionId={submission.id}
    onMutate={refetch}
  />
  ```
  (For now, author lookup returns null — we don't have a profile name lookup yet. Future enhancement.)
- Pass `submissionId`, `travelerId`, `onMutate` to `<ContactSection>` and `<FormAnswersList>`.
- Delete `src/components/trips/lead-drawer-timeline.tsx` (no longer imported).

**Step 2: Update existing drawer tests**

Update `submissions-drawer.test.tsx` fixtures to include `notes: []` in the mocked fetch response.

**Step 3: Run all tests**

Run: `npm run test`
Expected: PASS.

**Step 4: Commit**

```bash
git add src/components/trips/submissions-drawer.tsx src/components/trips/__tests__/submissions-drawer.test.tsx
git rm src/components/trips/lead-drawer-timeline.tsx
git commit -m "refactor(trips): wire ActivityTimeline + inline edits into drawer"
```

---

## Task 13: Remove `party_size` from the UI

**Files:**
- Modify: `src/components/leads/manual-lead-fixed-fields.tsx`
- Modify: `src/components/leads/use-manual-lead-form.ts`
- Modify: `src/components/trips/public-interest-form.tsx`
- Modify: `src/components/trips/submission-row.tsx`
- Modify: `src/components/customers/customer-submissions-panel.tsx`
- Modify: `src/components/customers/customer-detail-adapters.ts`
- Modify: `src/domains/leads/schemas/manual-lead.ts`
- Modify: `src/domains/leads/schemas/submission.ts` (public payload + SubmissionListItemSchema)
- Modify: `src/domains/dashboard/services/dashboard.ts` (UI display only — keep fallback math intact since the DB column still exists; only remove from list-item rendering)
- Modify: every test fixture that references `party_size` (replace with `party_size: 1` if the schema still requires it, or remove the assertion if the UI text is gone)

**Step 1: Remove from schemas**

- `manual-lead.ts`: delete the `party_size` line from `manualLeadFixedSchema`. Update `ManualLeadFixedFields` to drop the stepper input.
- `submission.ts`: delete `party_size` from `publicSubmissionSchema` and `SubmissionListItemSchema`. The DB column stays; the insert in `insertManualSubmission` still hardcodes `party_size: 1` (or reads from input default).

**Step 2: Remove from forms**

- `manual-lead-fixed-fields.tsx`: delete the JSX block for the stepper (lines ~77-103).
- `use-manual-lead-form.ts`: remove `partySize` from state and payload construction.
- `public-interest-form.tsx`: delete the `<input id="party_size">` block (lines ~149-153) and the `party_size` line in the `fixed` object (line 59).

**Step 3: Remove from displays**

- `submission-row.tsx`: delete the `{submission.party_size} pessoa{...}` block (line 124).
- `customer-submissions-panel.tsx`: delete the party-size display (line 54).
- `customer-detail-adapters.ts`: remove `partySize` from the view model (line 46) — confirm no consumer relies on it.

**Step 4: Update tests**

For each test file that references `party_size` in fixtures or assertions:
- If the assertion was about the singular/plural text ("pessoa" vs "pessoas") — delete the test.
- If `party_size: 1` appears in a fixture object passed to a schema that no longer requires it — delete the line.

**Step 5: Run lint + tests + build**

Run: `npm run lint && npm run test && npm run build`
Expected: 0 errors, all tests pass, build succeeds.

**Step 6: Commit**

```bash
git add -A
git commit -m "refactor: remove party_size from UI (column stays in DB)"
```

---

## Task 14: Accessibility tests

**Files:**
- Create: `src/components/trips/__tests__/activity-timeline.a11y.test.tsx`
- Create: `src/components/trips/__tests__/contact-section.a11y.test.tsx`

**Step 1: Write a11y tests**

- `ActivityTimeline`: textarea `aria-label`, Edit/Delete buttons with note-identifying `aria-label`, inline confirmation `role="alertdialog"` focus-trapped.
- `ContactSection`: edit inputs with `aria-label` matching field.

**Step 2: Run — verify PASS (fix issues if any)**

Run: `npm run test -- src/components/trips/__tests__/*.a11y.test.tsx`

**Step 3: Commit**

```bash
git add src/components/trips/__tests__/activity-timeline.a11y.test.tsx src/components/trips/__tests__/contact-section.a11y.test.tsx
git commit -m "test(trips): a11y coverage for ActivityTimeline and ContactSection"
```

---

## Task 15: Security regression tests

**Files:**
- Modify or create: `src/integrations/supabase/__tests__/rls-lead-notes.test.ts`

**Step 1: Write RLS regression tests**

These are integration-style tests that mock the Supabase client to assert that cross-agency SELECT/INSERT/UPDATE/DELETE on `lead_notes` are rejected. Pattern follows the existing `rls-recursion.test.ts` if present, otherwise documents the expected RLS behaviour via mock assertions.

Tests:
- Agent A cannot SELECT notes from agency B's submission.
- Agent A cannot INSERT a note into agency B's submission.
- Agent A cannot UPDATE/DELETE agency B's note.

**Step 2: Commit**

```bash
git add src/integrations/supabase/__tests__/rls-lead-notes.test.ts
git commit -m "test(security): RLS regression for lead_notes cross-agency"
```

---

## Task 16: Final verification + work journal

**Step 1: Run the full verification suite**

```bash
npm run lint
npm run test:coverage
npm run build
```

Expected:
- Lint: 0 errors.
- Tests: all pass, coverage thresholds met (lines/statements/functions ≥ 75%, branches ≥ 70%).
- Build: exit 0.

**Step 2: Append to `feature-work/lead-editing-and-notes/work.md`**

Document non-obvious decisions, dead-ends, scope cuts made during execution.

**Step 3: Commit**

```bash
git add feature-work/lead-editing-and-notes/work.md
git commit -m "docs: work journal for lead-editing-and-notes cycle"
```

---

## Done

When all 16 tasks are complete:
- Run `code-review` skill (Standards + Spec axes).
- Run `finishing-a-development-branch` skill to merge/PR.
- On PR merge, follow Phase 5 (Archive) of the Documentation Lifecycle.
