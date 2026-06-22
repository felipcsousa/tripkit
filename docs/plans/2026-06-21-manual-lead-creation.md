# Manual Lead Creation — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Allow agency owner/admin to register a lead manually inside an already-created trip, with deduplication against existing travelers and full integration into existing lead drawer / metrics / pipeline.

**Architecture:** Extend `trip_submissions` with `source` (default `public_form`) + `created_by_user_id` (null for public). Server action `createManualLeadAction` performs ownership checks, traveler match by email OR phone (scoped to agency), and returns `{ needs_confirmation, candidate }` when a match is found OR creates the submission. UI is a 2-step Drawer (Sheet from shadcn, side via `useMediaQuery`): step 1 = contact info, step 2 = optional custom form fields if the trip has any. Cache invalidation via Next.js `revalidatePath` + `revalidateTag` (project does NOT use TanStack Query).

**Tech Stack:** React 19, Next.js 16 app router, Supabase SSR + RLS, Zod, Vitest 4 + jsdom + @testing-library/react 16, Tailwind v4 + shadcn/ui (Sheet, Badge, Tooltip, Table, EmptyState, RequiredIndicator), `useMediaQuery` hook, `useTransition`.

**Reference:** `docs/superpowers/specs/2026-06-21-manual-lead-creation-design.md` is the design doc — read it first.

**Branch:** `feat/manual-lead-creation` in worktree `.worktrees/manual-lead-creation`.

---

## Task 1: Migration — `add_source_to_trip_submissions`

**Files:**
- Create: `supabase/migrations/<timestamp>_add_source_to_trip_submissions.sql`
- Modify: `docs/superpowers/specs/2026-06-21-manual-lead-creation-design.md` (replace `<timestamp>` placeholder reference if needed)

### Step 1: Get the timestamp

Run: `date -u +"%Y%m%d%H%M%S"`
Expected: a 14-digit UTC timestamp like `20260621120000`. Use this in the filename.

### Step 2: Create migration file

```sql
-- supabase/migrations/<TIMESTAMP>_add_source_to_trip_submissions.sql

ALTER TABLE public.trip_submissions
  ADD COLUMN source text NOT NULL DEFAULT 'public_form'
    CHECK (source IN ('public_form', 'manual')),
  ADD COLUMN created_by_user_id uuid
    REFERENCES public.profiles(id) ON DELETE SET NULL;

CREATE INDEX idx_trip_submissions_trip_source
  ON public.trip_submissions(trip_group_id, source);

CREATE INDEX IF NOT EXISTS idx_travelers_agency_phone
  ON public.travelers(agency_id, phone);

COMMENT ON COLUMN public.trip_submissions.source IS
  'Origem da submission: public_form (default, formulário público) ou manual (registrado por agency member)';
COMMENT ON COLUMN public.trip_submissions.created_by_user_id IS
  'Profile do agency member que criou a submission. NULL para submissions do form público.';
```

### Step 3: Apply migration locally

Run: `supabase db reset` (or `supabase migration up` if a remote dev DB exists)
Expected: migration applies cleanly. Existing rows get `source = 'public_form'` and `created_by_user_id = NULL` via the DEFAULT clause.

### Step 4: Regenerate Supabase types

Run: `npx supabase gen types typescript --local > src/integrations/supabase/types.ts`
Expected: types updated; `trip_submissions` row now has `source: 'public_form' | 'manual'` and `created_by_user_id: string | null`.

### Step 5: Commit

```bash
git add supabase/migrations/ src/integrations/supabase/types.ts
git commit -m "feat(db): add source + created_by_user_id to trip_submissions

- source defaults to 'public_form' (CHECK in 'public_form'|'manual')
- created_by_user_id NULL for public submissions
- idx_trip_submissions_trip_source for per-trip filtering
- idx_travelers_agency_phone for dedup lookup by phone
  (email already covered by UNIQUE (agency_id, email))"
```

---

## Task 2: Update `SubmissionRow` with `source` + `created_by_user_id`

**Files:**
- Modify: `src/domains/leads/repositories/submissions.ts:8-18`

### Step 1: Update the interface

Find the `SubmissionRow` interface in `src/domains/leads/repositories/submissions.ts`:

```ts
interface SubmissionRow {
  id: string
  trip_group_id: string
  traveler_id: string
  party_size: number
  notes: string | null
  status: string
  custom_field_values: Record<string, unknown>
  submitted_at: string
  created_at: string
  updated_at: string
}
```

Add the two new fields:

```ts
interface SubmissionRow {
  id: string
  trip_group_id: string
  traveler_id: string
  party_size: number
  notes: string | null
  status: string
  custom_field_values: Record<string, unknown>
  submitted_at: string
  created_at: string
  updated_at: string
  source: "public_form" | "manual"
  created_by_user_id: string | null
}
```

### Step 2: Run typecheck

Run: `npx tsc --noEmit`
Expected: no errors (the new columns are now in the regenerated Supabase types).

### Step 3: Commit

```bash
git add src/domains/leads/repositories/submissions.ts
git commit -m "refactor(leads): extend SubmissionRow with source + created_by_user_id"
```

---

## Task 3: Schema `manualLeadSchema` (TDD)

**Files:**
- Create: `src/domains/leads/schemas/manual-lead.ts`
- Create: `src/domains/leads/schemas/__tests__/manual-lead.test.ts`

### Step 1: Write the failing test

```ts
// src/domains/leads/schemas/__tests__/manual-lead.test.ts
import { describe, it, expect } from "vitest"
import { manualLeadSchema } from "../manual-lead"

describe("manualLeadSchema", () => {
  const validBase = {
    trip_group_id: "00000000-0000-0000-0000-000000000001",
    fixed: {
      full_name: "Maria Silva",
      email: "maria@example.com",
      phone: "11988881234",
      party_size: 1,
      notes: "Veio do WhatsApp",
    },
  }

  it("accepts a minimal valid payload (contact only)", () => {
    const result = manualLeadSchema.parse(validBase)
    expect(result.custom).toEqual({})
    expect(result.confirm_reuse_traveler_id).toBeUndefined()
    expect(result.sync_traveler_fields).toBe(false)
  })

  it("defaults party_size to 1 when omitted", () => {
    const result = manualLeadSchema.parse({
      ...validBase,
      fixed: { ...validBase.fixed, party_size: undefined },
    })
    expect(result.fixed.party_size).toBe(1)
  })

  it("rejects full_name shorter than 2 chars", () => {
    expect(() =>
      manualLeadSchema.parse({
        ...validBase,
        fixed: { ...validBase.fixed, full_name: "M" },
      })
    ).toThrow()
  })

  it("rejects full_name longer than 120 chars (defense-in-depth)", () => {
    expect(() =>
      manualLeadSchema.parse({
        ...validBase,
        fixed: { ...validBase.fixed, full_name: "x".repeat(121) },
      })
    ).toThrow()
  })

  it("rejects invalid email", () => {
    expect(() =>
      manualLeadSchema.parse({
        ...validBase,
        fixed: { ...validBase.fixed, email: "not-an-email" },
      })
    ).toThrow()
  })

  it("rejects phone shorter than 8 chars", () => {
    expect(() =>
      manualLeadSchema.parse({
        ...validBase,
        fixed: { ...validBase.fixed, phone: "1234567" },
      })
    ).toThrow()
  })

  it("rejects party_size over 99", () => {
    expect(() =>
      manualLeadSchema.parse({
        ...validBase,
        fixed: { ...validBase.fixed, party_size: 100 },
      })
    ).toThrow()
  })

  it("rejects notes over 1000 chars", () => {
    expect(() =>
      manualLeadSchema.parse({
        ...validBase,
        fixed: { ...validBase.fixed, notes: "x".repeat(1001) },
      })
    ).toThrow()
  })

  it("accepts a custom record", () => {
    const result = manualLeadSchema.parse({
      ...validBase,
      custom: { origem_pais: "Portugal" },
    })
    expect(result.custom).toEqual({ origem_pais: "Portugal" })
  })

  it("requires sync_traveler_fields when confirm_reuse_traveler_id is present (refine)", () => {
    expect(() =>
      manualLeadSchema.parse({
        ...validBase,
        confirm_reuse_traveler_id: "00000000-0000-0000-0000-000000000002",
      })
    ).toThrow(/sync_traveler_fields/)
  })

  it("accepts sync_traveler_fields=false with confirm_reuse_traveler_id", () => {
    const result = manualLeadSchema.parse({
      ...validBase,
      confirm_reuse_traveler_id: "00000000-0000-0000-0000-000000000002",
      sync_traveler_fields: false,
    })
    expect(result.sync_traveler_fields).toBe(false)
  })

  it("accepts sync_traveler_fields=true with confirm_reuse_traveler_id", () => {
    const result = manualLeadSchema.parse({
      ...validBase,
      confirm_reuse_traveler_id: "00000000-0000-0000-0000-000000000002",
      sync_traveler_fields: true,
    })
    expect(result.sync_traveler_fields).toBe(true)
  })
})
```

### Step 2: Run test to verify it fails

Run: `npm test -- src/domains/leads/schemas/__tests__/manual-lead.test.ts`
Expected: FAIL — `manual-lead` module does not exist.

### Step 3: Write minimal implementation

```ts
// src/domains/leads/schemas/manual-lead.ts
import { z } from "zod"

export const manualLeadFixedSchema = z.object({
  full_name: z.string().min(2).max(120),
  email: z.string().email().max(255),
  phone: z.string().min(8).max(20),
  party_size: z.number().int().min(1).max(99).default(1),
  notes: z.string().max(1000).optional(),
})

export const manualLeadSchema = z
  .object({
    trip_group_id: z.string().uuid(),
    fixed: manualLeadFixedSchema,
    custom: z.record(z.string(), z.unknown()).default({}),
    confirm_reuse_traveler_id: z.string().uuid().optional(),
    sync_traveler_fields: z.boolean().default(false),
  })
  .refine(
    (data) =>
      data.confirm_reuse_traveler_id == null ||
      data.sync_traveler_fields !== undefined,
    {
      message: "sync_traveler_fields é obrigatório quando confirm_reuse_traveler_id é enviado",
      path: ["sync_traveler_fields"],
    }
  )

export type ManualLeadInput = z.infer<typeof manualLeadSchema>
export type ManualLeadFixed = z.infer<typeof manualLeadFixedSchema>
```

### Step 4: Run test to verify it passes

Run: `npm test -- src/domains/leads/schemas/__tests__/manual-lead.test.ts`
Expected: PASS — all 11 tests green.

### Step 5: Commit

```bash
git add src/domains/leads/schemas/manual-lead.ts src/domains/leads/schemas/__tests__/manual-lead.test.ts
git commit -m "feat(leads): add manualLeadSchema with .max() before email regex + refine for reuse"
```

---

## Task 4: Repository `findTravelerByEmailOrPhone` (TDD)

**Files:**
- Create: `src/domains/leads/repositories/travelers.ts`
- Create: `src/domains/leads/repositories/__tests__/travelers-find.test.ts`

### Step 1: Write the failing test

```ts
// src/domains/leads/repositories/__tests__/travelers-find.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest"

vi.mock("@/integrations/supabase/server", () => ({
  createClient: vi.fn(),
}))

import { createClient } from "@/integrations/supabase/server"
import { findTravelerByEmailOrPhone } from "../travelers"

const mockClient = (matched: { id: string; full_name: string; email: string; phone: string; submission_count: number } | null) => {
  const orChain = {
    eq: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue({ data: matched, error: null }),
  }
  const from = vi.fn().mockReturnValue(orChain)
  ;(createClient as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({ from })
  return { from, orChain }
}

describe("findTravelerByEmailOrPhone", () => {
  beforeEach(() => vi.clearAllMocks())

  it("returns null when no traveler matches", async () => {
    mockClient(null)
    const result = await findTravelerByEmailOrPhone("agency-1", "x@y.com", "12345678")
    expect(result).toBeNull()
  })

  it("returns the matched traveler with submission_count", async () => {
    mockClient({
      id: "trav-1",
      full_name: "Maria Silva",
      email: "maria@x.com",
      phone: "11988881234",
      submission_count: 3,
    })
    const result = await findTravelerByEmailOrPhone("agency-1", "maria@x.com", "11988881234")
    expect(result).toEqual({
      id: "trav-1",
      full_name: "Maria Silva",
      email: "maria@x.com",
      phone: "11988881234",
      submission_count: 3,
    })
  })

  it("scopes the query to agency_id", async () => {
    const { from, orChain } = mockClient(null)
    await findTravelerByEmailOrPhone("agency-1", "x@y.com", "12345678")
    expect(from).toHaveBeenCalledWith("travelers")
    expect(orChain.eq).toHaveBeenCalledWith("agency_id", "agency-1")
  })

  it("throws when supabase returns an error", async () => {
    const errorChain = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({ data: null, error: { message: "boom" } }),
    }
    ;(createClient as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
      from: vi.fn().mockReturnValue(errorChain),
    })
    await expect(
      findTravelerByEmailOrPhone("agency-1", "x@y.com", "12345678")
    ).rejects.toThrow()
  })
})
```

### Step 2: Run test to verify it fails

Run: `npm test -- src/domains/leads/repositories/__tests__/travelers-find.test.ts`
Expected: FAIL — `travelers` module does not exist.

### Step 3: Write minimal implementation

```ts
// src/domains/leads/repositories/travelers.ts
import "server-only"
import { createClient } from "@/integrations/supabase/server"

export interface TravelerMatchCandidate {
  id: string
  full_name: string
  email: string
  phone: string
  submission_count: number
}

export async function findTravelerByEmailOrPhone(
  agencyId: string,
  email: string,
  phone: string
): Promise<TravelerMatchCandidate | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("travelers")
    .select(
      "id, full_name, email, phone, trip_submissions(count)"
    )
    .eq("agency_id", agencyId)
    .or(`email.eq.${email},phone.eq.${phone}`)
    .maybeSingle()
  if (error) throw error
  if (!data) return null
  const row = data as unknown as {
    id: string
    full_name: string
    email: string
    phone: string
    trip_submissions: Array<{ count: number }> | { count: number } | null
  }
  const submission_count = Array.isArray(row.trip_submissions)
    ? (row.trip_submissions[0]?.count ?? 0)
    : (row.trip_submissions?.count ?? 0)
  return {
    id: row.id,
    full_name: row.full_name,
    email: row.email,
    phone: row.phone,
    submission_count,
  }
}
```

### Step 4: Run test to verify it passes

Run: `npm test -- src/domains/leads/repositories/__tests__/travelers-find.test.ts`
Expected: PASS — all 4 tests green.

If the test for `submission_count` fails because the shape from Supabase is different (it can be an array or a single object depending on the FK direction), check the actual response and adjust the type narrowing.

### Step 5: Commit

```bash
git add src/domains/leads/repositories/travelers.ts src/domains/leads/repositories/__tests__/travelers-find.test.ts
git commit -m "feat(leads): findTravelerByEmailOrPhone — agency-scoped dedup with submission_count"
```

---

## Task 5: Repository `upsertTraveler` (TDD)

**Files:**
- Modify: `src/domains/leads/repositories/travelers.ts`
- Create: `src/domains/leads/repositories/__tests__/travelers-upsert.test.ts`

### Step 1: Write the failing test

```ts
// src/domains/leads/repositories/__tests__/travelers-upsert.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest"

vi.mock("@/integrations/supabase/server", () => ({
  createClient: vi.fn(),
}))

import { createClient } from "@/integrations/supabase/server"
import { upsertTraveler } from "../travelers"

const mockUpsertSingle = (returned: unknown) => {
  const chain = {
    upsert: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue({ data: returned, error: null }),
  }
  ;(createClient as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
    from: vi.fn().mockReturnValue(chain),
  })
  return chain
}

describe("upsertTraveler", () => {
  beforeEach(() => vi.clearAllMocks())

  it("inserts when no id is provided (no conflict)", async () => {
    const chain = mockUpsertSingle({ id: "new-1", full_name: "Maria", email: "m@x.com", phone: "12345678" })
    await upsertTraveler({ agency_id: "a-1", full_name: "Maria", email: "m@x.com", phone: "12345678" })
    expect(chain.upsert).toHaveBeenCalledWith(
      { agency_id: "a-1", full_name: "Maria", email: "m@x.com", phone: "12345678" },
      { onConflict: "agency_id,email" }
    )
  })

  it("updates when an id is provided", async () => {
    const chain = mockUpsertSingle({ id: "trav-1", full_name: "Maria S.", email: "m@x.com", phone: "12345678" })
    await upsertTraveler({ id: "trav-1", agency_id: "a-1", full_name: "Maria S.", email: "m@x.com", phone: "12345678" })
    expect(chain.upsert).toHaveBeenCalledWith(
      { id: "trav-1", agency_id: "a-1", full_name: "Maria S.", email: "m@x.com", phone: "12345678" },
      { onConflict: "agency_id,email" }
    )
  })

  it("throws when supabase returns an error", async () => {
    const chain = {
      upsert: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data: null, error: { message: "boom" } }),
    }
    ;(createClient as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
      from: vi.fn().mockReturnValue(chain),
    })
    await expect(
      upsertTraveler({ agency_id: "a-1", full_name: "Maria", email: "m@x.com", phone: "12345678" })
    ).rejects.toThrow()
  })
})
```

### Step 2: Run test to verify it fails

Run: `npm test -- src/domains/leads/repositories/__tests__/travelers-upsert.test.ts`
Expected: FAIL — `upsertTraveler` does not exist.

### Step 3: Append to `travelers.ts`

```ts
export interface TravelerRow {
  id: string
  agency_id: string
  full_name: string
  email: string
  phone: string
  created_at: string
  updated_at: string
}

export interface UpsertTravelerInput {
  id?: string
  agency_id: string
  full_name: string
  email: string
  phone: string
}

export async function upsertTraveler(
  input: UpsertTravelerInput
): Promise<TravelerRow> {
  const supabase = await createClient()
  const payload = {
    ...(input.id ? { id: input.id } : {}),
    agency_id: input.agency_id,
    full_name: input.full_name,
    email: input.email,
    phone: input.phone,
  }
  const { data, error } = await supabase
    .from("travelers")
    .upsert(payload, { onConflict: "agency_id,email" })
    .select()
    .single()
  if (error) throw error
  return data as TravelerRow
}
```

### Step 4: Run test to verify it passes

Run: `npm test -- src/domains/leads/repositories/__tests__/travelers-upsert.test.ts`
Expected: PASS.

### Step 5: Commit

```bash
git add src/domains/leads/repositories/travelers.ts src/domains/leads/repositories/__tests__/travelers-upsert.test.ts
git commit -m "feat(leads): upsertTraveler — onConflict (agency_id,email) covers concurrent email race"
```

---

## Task 6: Repository `insertManualSubmission` (TDD)

**Files:**
- Modify: `src/domains/leads/repositories/submissions.ts`
- Create: `src/domains/leads/repositories/__tests__/submissions-manual.test.ts`

### Step 1: Write the failing test

```ts
// src/domains/leads/repositories/__tests__/submissions-manual.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest"

vi.mock("@/integrations/supabase/server", () => ({
  createClient: vi.fn(),
}))

import { createClient } from "@/integrations/supabase/server"
import { insertManualSubmission } from "../submissions"

const mockInsert = (returned: unknown) => {
  const chain = {
    insert: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue({ data: returned, error: null }),
  }
  ;(createClient as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
    from: vi.fn().mockReturnValue(chain),
  })
  return chain
}

describe("insertManualSubmission", () => {
  beforeEach(() => vi.clearAllMocks())

  it("inserts with source='manual' and created_by_user_id", async () => {
    const chain = mockInsert({ id: "sub-1" })
    await insertManualSubmission({
      trip_group_id: "tg-1",
      traveler_id: "trav-1",
      party_size: 2,
      notes: "WhatsApp",
      custom_field_values: {},
      created_by_user_id: "user-1",
    })
    expect(chain.insert).toHaveBeenCalledWith({
      trip_group_id: "tg-1",
      traveler_id: "trav-1",
      party_size: 2,
      notes: "WhatsApp",
      custom_field_values: {},
      source: "manual",
      created_by_user_id: "user-1",
    })
  })

  it("throws on supabase error", async () => {
    const chain = {
      insert: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data: null, error: { message: "boom" } }),
    }
    ;(createClient as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
      from: vi.fn().mockReturnValue(chain),
    })
    await expect(
      insertManualSubmission({
        trip_group_id: "tg-1",
        traveler_id: "trav-1",
        party_size: 1,
        notes: null,
        custom_field_values: {},
        created_by_user_id: "user-1",
      })
    ).rejects.toThrow()
  })
})
```

### Step 2: Run test to verify it fails

Run: `npm test -- src/domains/leads/repositories/__tests__/submissions-manual.test.ts`
Expected: FAIL — `insertManualSubmission` not exported.

### Step 3: Append to `submissions.ts`

```ts
export interface InsertManualSubmissionInput {
  trip_group_id: string
  traveler_id: string
  party_size: number
  notes: string | null
  custom_field_values: Record<string, unknown>
  created_by_user_id: string
}

export async function insertManualSubmission(
  input: InsertManualSubmissionInput
): Promise<SubmissionWithTraveler> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("trip_submissions")
    .insert({
      trip_group_id: input.trip_group_id,
      traveler_id: input.traveler_id,
      party_size: input.party_size,
      notes: input.notes,
      custom_field_values: input.custom_field_values,
      source: "manual",
      created_by_user_id: input.created_by_user_id,
    })
    .select("*, travelers(id, full_name, email, phone)")
    .single()
  if (error) throw error
  return data as SubmissionWithTraveler
}
```

### Step 4: Run test to verify it passes

Run: `npm test -- src/domains/leads/repositories/__tests__/submissions-manual.test.ts`
Expected: PASS.

### Step 5: Commit

```bash
git add src/domains/leads/repositories/submissions.ts src/domains/leads/repositories/__tests__/submissions-manual.test.ts
git commit -m "feat(leads): insertManualSubmission — sets source='manual' + created_by_user_id"
```

---

## Task 7: Error constants for `manual-lead`

**Files:**
- Modify: `src/domains/leads/schemas/errors.ts` (create if absent) OR inline in `actions.ts`

### Step 1: Check existing errors location

Run: `ls src/domains/leads/schemas/`
Expected: `submission.ts`, `status-extras.ts`, `manual-lead.ts` (just created).

If `errors.ts` exists, append to it. Otherwise create:

### Step 2: Create errors file (if absent)

```ts
// src/domains/leads/schemas/errors.ts
export const MANUAL_LEAD_ERRORS = {
  FORBIDDEN: "Sem permissão para criar leads manuais.",
  TRIP_NOT_FOUND: "Viagem não encontrada.",
  CROSS_AGENCY: "Você não pode adicionar leads a esta viagem.",
  CLOSED: "Viagem fechada. Leads não podem ser adicionados.",
  TRAVELER_MISMATCH: "Traveler não encontrado ou não pertence à sua agência.",
  VALIDATION: "Verifique os dados informados.",
  GENERIC: "Não foi possível adicionar o lead. Tente novamente.",
} as const
```

### Step 3: Commit

```bash
git add src/domains/leads/schemas/errors.ts
git commit -m "feat(leads): MANUAL_LEAD_ERRORS — localized static messages for action failures"
```

---

## Task 8: Server action `createManualLeadAction` (TDD)

**Files:**
- Modify: `src/domains/leads/actions.ts`
- Create: `src/domains/leads/__tests__/actions-manual.test.ts`

### Step 1: Write the failing test

This is the longest test in the plan. It mocks `getCurrentUserId`, `requireAgencyAdminRole`, the trip-groups query, the travelers repository, and the submissions repository.

```ts
// src/domains/leads/__tests__/actions-manual.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest"

vi.mock("@/domains/_shared/current-agency", () => ({
  getCurrentUserId: vi.fn(),
  requireAgencyAdminRole: vi.fn(),
}))

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}))

vi.mock("@/integrations/supabase/server", () => ({
  createClient: vi.fn(),
}))

vi.mock("../repositories/travelers", () => ({
  findTravelerByEmailOrPhone: vi.fn(),
  upsertTraveler: vi.fn(),
}))

vi.mock("../repositories/submissions", () => ({
  insertManualSubmission: vi.fn(),
}))

vi.mock("@/domains/trips/repositories/trip-groups", () => ({
  selectTripGroupById: vi.fn(),
}))

import { getCurrentUserId, requireAgencyAdminRole } from "@/domains/_shared/current-agency"
import { revalidatePath, revalidateTag } from "next/cache"
import { createClient } from "@/integrations/supabase/server"
import { findTravelerByEmailOrPhone, upsertTraveler } from "../repositories/travelers"
import { insertManualSubmission } from "../repositories/submissions"
import { selectTripGroupById } from "@/domains/trips/repositories/trip-groups"
import { createManualLeadAction } from "../actions"

const validInput = {
  trip_group_id: "00000000-0000-0000-0000-000000000001",
  fixed: {
    full_name: "Maria Silva",
    email: "maria@x.com",
    phone: "11988881234",
    party_size: 1,
  },
}

describe("createManualLeadAction", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    ;(getCurrentUserId as ReturnType<typeof vi.fn>).mockResolvedValue("user-1")
    ;(requireAgencyAdminRole as ReturnType<typeof vi.fn>).mockResolvedValue("agency-1")
    ;(selectTripGroupById as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: validInput.trip_group_id,
      agency_id: "agency-1",
      status: "capturing",
    })
    ;(insertManualSubmission as ReturnType<typeof vi.fn>).mockResolvedValue({ id: "sub-1" })
  })

  it("creates a new traveler + new submission when no match exists", async () => {
    ;(findTravelerByEmailOrPhone as ReturnType<typeof vi.fn>).mockResolvedValue(null)
    ;(upsertTraveler as ReturnType<typeof vi.fn>).mockResolvedValue({ id: "new-trav", agency_id: "agency-1", full_name: "Maria Silva", email: "maria@x.com", phone: "11988881234", created_at: "", updated_at: "" })

    const result = await createManualLeadAction(validInput)

    expect(result).toEqual({ ok: true, was_new_traveler: true })
    expect(upsertTraveler).toHaveBeenCalledWith({
      agency_id: "agency-1",
      full_name: "Maria Silva",
      email: "maria@x.com",
      phone: "11988881234",
    })
    expect(insertManualSubmission).toHaveBeenCalledWith(
      expect.objectContaining({ source: "manual", created_by_user_id: "user-1", traveler_id: "new-trav" })
    )
    expect(revalidatePath).toHaveBeenCalledWith(`/trips/${validInput.trip_group_id}`, "layout")
    expect(revalidateTag).toHaveBeenCalledWith(`metrics:trip:${validInput.trip_group_id}`, "max")
  })

  it("returns needs_confirmation when a match is found and no confirm_reuse_traveler_id is sent", async () => {
    ;(findTravelerByEmailOrPhone as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: "existing-trav",
      full_name: "Maria Silva",
      email: "maria@x.com",
      phone: "11988881234",
      submission_count: 3,
    })

    const result = await createManualLeadAction(validInput)

    expect(result).toEqual({
      needs_confirmation: true,
      candidate: {
        id: "existing-trav",
        full_name: "Maria Silva",
        email: "maria@x.com",
        phone: "11988881234",
        submission_count: 3,
      },
    })
    expect(insertManualSubmission).not.toHaveBeenCalled()
  })

  it("reuses traveler without syncing when sync_traveler_fields=false", async () => {
    ;(findTravelerByEmailOrPhone as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: "existing-trav", full_name: "Maria", email: "maria@x.com", phone: "11988881234", submission_count: 0,
    })

    await createManualLeadAction({
      ...validInput,
      confirm_reuse_traveler_id: "existing-trav",
      sync_traveler_fields: false,
    })

    expect(upsertTraveler).not.toHaveBeenCalled()
    expect(insertManualSubmission).toHaveBeenCalledWith(
      expect.objectContaining({ traveler_id: "existing-trav" })
    )
  })

  it("reuses and syncs traveler when sync_traveler_fields=true", async () => {
    ;(findTravelerByEmailOrPhone as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: "existing-trav", full_name: "Maria", email: "maria@x.com", phone: "11988881234", submission_count: 0,
    })
    ;(upsertTraveler as ReturnType<typeof vi.fn>).mockResolvedValue({ id: "existing-trav", agency_id: "agency-1", full_name: "Maria Silva", email: "maria@x.com", phone: "11988881234", created_at: "", updated_at: "" })

    await createManualLeadAction({
      ...validInput,
      confirm_reuse_traveler_id: "existing-trav",
      sync_traveler_fields: true,
    })

    expect(upsertTraveler).toHaveBeenCalledWith({
      id: "existing-trav",
      agency_id: "agency-1",
      full_name: "Maria Silva",
      email: "maria@x.com",
      phone: "11988881234",
    })
  })

  it("throws MANUAL_LEAD_TRAVELER_MISMATCH on race (confirm id != candidate id)", async () => {
    ;(findTravelerByEmailOrPhone as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: "other-trav", full_name: "Maria", email: "maria@x.com", phone: "11988881234", submission_count: 0,
    })

    await expect(
      createManualLeadAction({
        ...validInput,
        confirm_reuse_traveler_id: "stale-trav",
        sync_traveler_fields: false,
      })
    ).rejects.toThrow(/não encontrado/)
  })

  it("throws MANUAL_LEAD_FORBIDDEN when user is not admin", async () => {
    ;(requireAgencyAdminRole as ReturnType<typeof vi.fn>).mockRejectedValue(new Error("Sem permissão para criar leads manuais."))
    await expect(createManualLeadAction(validInput)).rejects.toThrow(/Sem permissão/)
    expect(insertManualSubmission).not.toHaveBeenCalled()
  })

  it("throws MANUAL_LEAD_CROSS_AGENCY when trip belongs to another agency", async () => {
    ;(selectTripGroupById as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: validInput.trip_group_id, agency_id: "other-agency", status: "capturing",
    })
    await expect(createManualLeadAction(validInput)).rejects.toThrow(/não pode adicionar/)
    expect(insertManualSubmission).not.toHaveBeenCalled()
  })

  it("throws MANUAL_LEAD_CLOSED when trip is closed", async () => {
    ;(selectTripGroupById as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: validInput.trip_group_id, agency_id: "agency-1", status: "closed",
    })
    await expect(createManualLeadAction(validInput)).rejects.toThrow(/fechada/)
    expect(insertManualSubmission).not.toHaveBeenCalled()
  })

  it("throws MANUAL_LEAD_TRIP_NOT_FOUND when trip does not exist", async () => {
    ;(selectTripGroupById as ReturnType<typeof vi.fn>).mockResolvedValue(null)
    await expect(createManualLeadAction(validInput)).rejects.toThrow(/não encontrada/)
  })
})
```

### Step 2: Run test to verify it fails

Run: `npm test -- src/domains/leads/__tests__/actions-manual.test.ts`
Expected: FAIL — `createManualLeadAction` not exported.

### Step 3: Append to `actions.ts`

```ts
// src/domains/leads/actions.ts (append at the bottom, after existing actions)

import { manualLeadSchema, type ManualLeadInput } from "./schemas/manual-lead"
import { MANUAL_LEAD_ERRORS } from "./schemas/errors"
import { findTravelerByEmailOrPhone, upsertTraveler } from "./repositories/travelers"
import { insertManualSubmission } from "./repositories/submissions"
import { selectTripGroupById } from "@/domains/trips/repositories/trip-groups"

export type CreateManualLeadResult =
  | { ok: true; submission: unknown; traveler: { id: string; was_new: boolean } }
  | {
      needs_confirmation: true
      candidate: {
        id: string
        full_name: string
        email: string
        phone: string
        submission_count: number
      }
    }

export async function createManualLeadAction(
  rawInput: unknown
): Promise<CreateManualLeadResult> {
  const input = manualLeadSchema.parse(rawInput)

  // 1. Auth + role
  const userId = await getCurrentUserId()
  const agencyId = await requireAgencyAdminRole(MANUAL_LEAD_ERRORS.FORBIDDEN)

  // 2. Trip ownership + status
  const trip = await selectTripGroupById(input.trip_group_id)
  if (!trip) throw new Error(MANUAL_LEAD_ERRORS.TRIP_NOT_FOUND)
  if (trip.agency_id !== agencyId) throw new Error(MANUAL_LEAD_ERRORS.CROSS_AGENCY)
  if (trip.status === "closed") throw new Error(MANUAL_LEAD_ERRORS.CLOSED)

  // 3. Traveler match
  const candidate = await findTravelerByEmailOrPhone(
    agencyId,
    input.fixed.email,
    input.fixed.phone
  )

  // Path A: match found, no confirmation yet → ask the UI
  if (candidate && !input.confirm_reuse_traveler_id) {
    return { needs_confirmation: true, candidate }
  }

  // Path B: confirm_reuse sent but candidate mismatched → race
  if (input.confirm_reuse_traveler_id && candidate?.id !== input.confirm_reuse_traveler_id) {
    throw new Error(MANUAL_LEAD_ERRORS.TRAVELER_MISMATCH)
  }

  // Resolve traveler_id
  let travelerId: string
  let wasNewTraveler = false
  if (candidate && input.confirm_reuse_traveler_id) {
    travelerId = candidate.id
    if (input.sync_traveler_fields) {
      await upsertTraveler({
        id: candidate.id,
        agency_id: agencyId,
        full_name: input.fixed.full_name,
        email: input.fixed.email,
        phone: input.fixed.phone,
      })
    }
  } else if (input.confirm_reuse_traveler_id && !candidate) {
    // Race: another operator deleted the traveler between match and confirm
    throw new Error(MANUAL_LEAD_ERRORS.TRAVELER_MISMATCH)
  } else {
    const created = await upsertTraveler({
      agency_id: agencyId,
      full_name: input.fixed.full_name,
      email: input.fixed.email,
      phone: input.fixed.phone,
    })
    travelerId = created.id
    wasNewTraveler = true
  }

  // 4. Submission
  const submission = await insertManualSubmission({
    trip_group_id: input.trip_group_id,
    traveler_id: travelerId,
    party_size: input.fixed.party_size,
    notes: input.fixed.notes ?? null,
    custom_field_values: input.custom,
    created_by_user_id: userId,
  })

  // 5. Cache invalidation
  revalidatePath(`/trips/${input.trip_group_id}`, "layout")
  revalidateTag(`metrics:trip:${input.trip_group_id}`, "max")
  revalidateTag(`metrics:agency:${agencyId}`, "max")

  return { ok: true, submission, traveler: { id: travelerId, was_new: wasNewTraveler } }
}
```

### Step 4: Run test to verify it passes

Run: `npm test -- src/domains/leads/__tests__/actions-manual.test.ts`
Expected: PASS — all 9 tests green.

If the `supabase.from("trip_groups")` chain is needed elsewhere (the `selectTripGroupById` is already called), the mock setup is fine.

### Step 5: Commit

```bash
git add src/domains/leads/actions.ts src/domains/leads/__tests__/actions-manual.test.ts
git commit -m "feat(leads): createManualLeadAction with dedup round-trip + revalidation"
```

---

## Task 9: Component `TravelerMatchWarning` (TDD)

**Files:**
- Create: `src/components/leads/traveler-match-warning.tsx`
- Create: `src/components/leads/__tests__/traveler-match-warning.test.tsx`

### Step 1: Write the failing test

```tsx
// src/components/leads/__tests__/traveler-match-warning.test.tsx
import { describe, it, expect, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { TravelerMatchWarning } from "../traveler-match-warning"

const candidate = {
  id: "trav-1",
  full_name: "Maria Silva",
  email: "maria@x.com",
  phone: "11988881234",
  submission_count: 3,
}

const draft = {
  full_name: "Maria Silva",
  email: "maria@x.com",
  phone: "11988881234",
}

describe("TravelerMatchWarning", () => {
  it("renders the dedup header", () => {
    render(<TravelerMatchWarning candidate={candidate} draft={draft} onReuse={vi.fn()} onReuseAndSync={vi.fn()} onEdit={vi.fn()} />)
    expect(screen.getByText(/encontramos um traveler/i)).toBeInTheDocument()
    expect(screen.getByText(/maria@x\.com/)).toBeInTheDocument()
  })

  it("shows 'Sem diferenças' when all fields match", () => {
    render(<TravelerMatchWarning candidate={candidate} draft={draft} onReuse={vi.fn()} onReuseAndSync={vi.fn()} onEdit={vi.fn()} />)
    expect(screen.getByText(/sem diferenças/i)).toBeInTheDocument()
  })

  it("renders both reuse buttons and edit button", () => {
    render(<TravelerMatchWarning candidate={candidate} draft={draft} onReuse={vi.fn()} onReuseAndSync={vi.fn()} onEdit={vi.fn()} />)
    expect(screen.getByRole("button", { name: /reutilizar \(manter/i })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /reutilizar e atualizar/i })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /editar dados/i })).toBeInTheDocument()
  })

  it("calls onReuse when reuse button clicked", async () => {
    const onReuse = vi.fn()
    render(<TravelerMatchWarning candidate={candidate} draft={draft} onReuse={onReuse} onReuseAndSync={vi.fn()} onEdit={vi.fn()} />)
    await userEvent.click(screen.getByRole("button", { name: /reutilizar \(manter/i }))
    expect(onReuse).toHaveBeenCalled()
  })

  it("shows submission_count with link text", () => {
    render(<TravelerMatchWarning candidate={candidate} draft={draft} onReuse={vi.fn()} onReuseAndSync={vi.fn()} onEdit={vi.fn()} />)
    expect(screen.getByText(/3 leads anteriores/i)).toBeInTheDocument()
  })
})
```

### Step 2: Run test to verify it fails

Run: `npm test -- src/components/leads/__tests__/traveler-match-warning.test.tsx`
Expected: FAIL — component does not exist.

### Step 3: Write minimal implementation

```tsx
// src/components/leads/traveler-match-warning.tsx
"use client"

import { AlertTriangle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

export interface TravelerCandidate {
  id: string
  full_name: string
  email: string
  phone: string
  submission_count: number
}

export interface TravelerDraft {
  full_name: string
  email: string
  phone: string
}

interface Props {
  candidate: TravelerCandidate
  draft: TravelerDraft
  onReuse: () => void
  onReuseAndSync: () => void
  onEdit: () => void
}

function fieldMatches(a: string, b: string) {
  return a.trim().toLowerCase() === b.trim().toLowerCase()
}

export function TravelerMatchWarning({ candidate, draft, onReuse, onReuseAndSync, onEdit }: Props) {
  const nameDiff = !fieldMatches(candidate.full_name, draft.full_name)
  const emailDiff = !fieldMatches(candidate.email, draft.email)
  const phoneDiff = !fieldMatches(candidate.phone, draft.phone)
  const hasDiff = nameDiff || emailDiff || phoneDiff

  return (
    <section
      role="alert"
      className="rounded-md border border-warning bg-warning-container text-warning-foreground p-4 space-y-3"
    >
      <header className="flex items-start gap-2">
        <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" aria-hidden />
        <p className="text-sm font-medium">
          Encontramos um traveler com este {fieldMatches(candidate.email, draft.email) ? "email" : "telefone"}
        </p>
      </header>

      <Table>
        <caption className="sr-only">Comparação entre traveler existente e dados digitados</caption>
        <TableHeader>
          <TableRow>
            <TableHead>Campo</TableHead>
            <TableHead>Cadastrado</TableHead>
            <TableHead>Novo</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <Row label="Nome" oldValue={candidate.full_name} newValue={draft.full_name} diff={nameDiff} />
          <Row label="Email" oldValue={candidate.email} newValue={draft.email} diff={emailDiff} />
          <Row label="Telefone" oldValue={candidate.phone} newValue={draft.phone} diff={phoneDiff} />
        </TableBody>
      </Table>

      <p className="text-sm">
        {hasDiff ? "Há diferenças acima — escolha como prosseguir." : (
          <>
            <span aria-hidden>✓ </span>
            <span>Sem diferenças.</span>
          </>
        )}
      </p>

      <p className="text-sm text-muted-foreground">
        {candidate.submission_count} {candidate.submission_count === 1 ? "lead anterior" : "leads anteriores"}{" "}
        <a href={`/leads?traveler=${candidate.id}`} className="underline">ver leads →</a>
      </p>

      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <Button type="button" variant="default" onClick={onReuse}>
          Reutilizar (manter dados cadastrais)
        </Button>
        <Button type="button" variant="secondary" onClick={onReuseAndSync}>
          Reutilizar e atualizar dados cadastrais
        </Button>
        <Button type="button" variant="ghost" onClick={onEdit}>
          Editar dados
        </Button>
      </div>
    </section>
  )
}

function Row({ label, oldValue, newValue, diff }: { label: string; oldValue: string; newValue: string; diff: boolean }) {
  return (
    <TableRow className={diff ? "bg-warning-container text-warning" : undefined}>
      <TableCell className="font-medium">{label}</TableCell>
      <TableCell>{oldValue}</TableCell>
      <TableCell>{newValue}</TableCell>
    </TableRow>
  )
}
```

### Step 4: Run test to verify it passes

Run: `npm test -- src/components/leads/__tests__/traveler-match-warning.test.tsx`
Expected: PASS — all 5 tests green.

### Step 5: Commit

```bash
git add src/components/leads/traveler-match-warning.tsx src/components/leads/__tests__/traveler-match-warning.test.tsx
git commit -m "feat(leads): TravelerMatchWarning — diff table + reuse/sync/edit actions"
```

---

## Task 10: Component `ManualLeadDrawer` (TDD — basic structure)

**Files:**
- Create: `src/components/leads/manual-lead-drawer.tsx`
- Create: `src/components/leads/__tests__/manual-lead-drawer.test.tsx`

This task covers the entire drawer in one go because the steps are tightly coupled: state machine for step 1 → step 2 → dedup → submit. Splitting would force multiple prop interfaces without adding test value.

### Step 1: Write the failing test

```tsx
// src/components/leads/__tests__/manual-lead-drawer.test.tsx
import { describe, it, expect, vi, beforeEach } from "vitest"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"

// Mock the server action
vi.mock("@/domains/leads/actions", () => ({
  createManualLeadAction: vi.fn(),
}))

vi.mock("@/hooks/use-media-query", () => ({
  useMediaQuery: vi.fn().mockReturnValue([false, true]), // desktop by default
}))

import { createManualLeadAction } from "@/domains/leads/actions"
import { ManualLeadDrawer } from "../manual-lead-drawer"

describe("ManualLeadDrawer", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("renders nothing when closed", () => {
    const { container } = render(
      <ManualLeadDrawer open={false} onOpenChange={vi.fn()} tripGroupId="tg-1" hasFormFields={false} />
    )
    expect(container).toBeEmptyDOMElement()
  })

  it("renders step 1 with contact fields when open", () => {
    render(<ManualLeadDrawer open={true} onOpenChange={vi.fn()} tripGroupId="tg-1" hasFormFields={false} />)
    expect(screen.getByLabelText(/nome completo/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/telefone/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/pessoas/i)).toBeInTheDocument()
  })

  it("renders 'Próximo' button in step 1", () => {
    render(<ManualLeadDrawer open={true} onOpenChange={vi.fn()} tripGroupId="tg-1" hasFormFields={true} />)
    expect(screen.getByRole("button", { name: /próximo/i })).toBeInTheDocument()
  })

  it("renders 'Criar lead' button when there are no form_fields (step 2 skipped)", () => {
    render(<ManualLeadDrawer open={true} onOpenChange={vi.fn()} tripGroupId="tg-1" hasFormFields={false} />)
    expect(screen.getByRole("button", { name: /criar lead/i })).toBeInTheDocument()
  })

  it("shows traveler match warning when action returns needs_confirmation", async () => {
    ;(createManualLeadAction as ReturnType<typeof vi.fn>).mockResolvedValue({
      needs_confirmation: true,
      candidate: {
        id: "trav-1", full_name: "Maria Silva", email: "maria@x.com", phone: "11988881234", submission_count: 3,
      },
    })

    render(<ManualLeadDrawer open={true} onOpenChange={vi.fn()} tripGroupId="tg-1" hasFormFields={false} />)
    await userEvent.type(screen.getByLabelText(/nome completo/i), "Maria Silva")
    await userEvent.type(screen.getByLabelText(/email/i), "maria@x.com")
    await userEvent.type(screen.getByLabelText(/telefone/i), "11988881234")
    await userEvent.click(screen.getByRole("button", { name: /criar lead/i }))

    expect(await screen.findByText(/encontramos um traveler/i)).toBeInTheDocument()
  })

  it("calls onOpenChange(false) after successful create", async () => {
    ;(createManualLeadAction as ReturnType<typeof vi.fn>).mockResolvedValue({ ok: true, submission: {}, traveler: { id: "trav-1", was_new: true } })
    const onOpenChange = vi.fn()
    render(<ManualLeadDrawer open={true} onOpenChange={onOpenChange} tripGroupId="tg-1" hasFormFields={false} />)
    await userEvent.type(screen.getByLabelText(/nome completo/i), "Maria Silva")
    await userEvent.type(screen.getByLabelText(/email/i), "maria@x.com")
    await userEvent.type(screen.getByLabelText(/telefone/i), "11988881234")
    await userEvent.click(screen.getByRole("button", { name: /criar lead/i }))

    await vi.waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
  })
})
```

### Step 2: Run test to verify it fails

Run: `npm test -- src/components/leads/__tests__/manual-lead-drawer.test.tsx`
Expected: FAIL — component does not exist.

### Step 3: Write implementation

```tsx
// src/components/leads/manual-lead-drawer.tsx
"use client"

import { useEffect, useState, useTransition } from "react"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { RequiredIndicator } from "@/components/ui/required-indicator"
import { useMediaQuery } from "@/hooks/use-media-query"
import { createManualLeadAction } from "@/domains/leads/actions"
import { TravelerMatchWarning, type TravelerCandidate, type TravelerDraft } from "./traveler-match-warning"

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  tripGroupId: string
  hasFormFields: boolean
}

type Phase = "contact" | "fields" | "reviewing-dedup"

export function ManualLeadDrawer({ open, onOpenChange, tripGroupId, hasFormFields }: Props) {
  const [isDesktop] = useMediaQuery("(min-width: 768px)")
  const [phase, setPhase] = useState<Phase>("contact")
  const [fullName, setFullName] = useState("")
  const [email, setEmail] = useState("")
  const [phone, setPhone] = useState("")
  const [partySize, setPartySize] = useState(1)
  const [notes, setNotes] = useState("")
  const [candidate, setCandidate] = useState<TravelerCandidate | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  // Reset state when drawer reopens
  useEffect(() => {
    if (open) {
      setPhase("contact")
      setFullName("")
      setEmail("")
      setPhone("")
      setPartySize(1)
      setNotes("")
      setCandidate(null)
      setError(null)
    }
  }, [open])

  const draft: TravelerDraft = { full_name: fullName, email, phone }

  function buildPayload(overrides: { confirm_reuse_traveler_id?: string; sync_traveler_fields?: boolean } = {}) {
    return {
      trip_group_id: tripGroupId,
      fixed: { full_name: fullName, email, phone, party_size: partySize, notes: notes || undefined },
      custom: {},
      ...overrides,
    }
  }

  function handleSubmit() {
    setError(null)
    startTransition(async () => {
      try {
        const result = await createManualLeadAction(buildPayload())
        if ("needs_confirmation" in result) {
          setCandidate(result.candidate)
          setPhase("reviewing-dedup")
        } else {
          onOpenChange(false)
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Não foi possível adicionar o lead. Tente novamente.")
      }
    })
  }

  function handleReuse(sync: boolean) {
    if (!candidate) return
    startTransition(async () => {
      try {
        await createManualLeadAction(
          buildPayload({ confirm_reuse_traveler_id: candidate.id, sync_traveler_fields: sync })
        )
        onOpenChange(false)
      } catch (err) {
        setError(err instanceof Error ? err.message : "Não foi possível adicionar o lead. Tente novamente.")
      }
    })
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side={isDesktop ? "right" : "bottom"} className="flex flex-col gap-4 p-6">
        <SheetHeader>
          <SheetTitle>Adicionar lead</SheetTitle>
          <SheetDescription>
            {phase === "contact" && "Dados de contato"}
            {phase === "fields" && "Respostas do formulário"}
            {phase === "reviewing-dedup" && "Confirmação de traveler"}
          </SheetDescription>
        </SheetHeader>

        {phase === "reviewing-dedup" && candidate ? (
          <TravelerMatchWarning
            candidate={candidate}
            draft={draft}
            onReuse={() => handleReuse(false)}
            onReuseAndSync={() => handleReuse(true)}
            onEdit={() => setPhase("contact")}
          />
        ) : phase === "contact" ? (
          <div className="space-y-4">
            <Field label="Nome completo" required>
              <Input value={fullName} onChange={(e) => setFullName(e.target.value)} maxLength={120} />
            </Field>
            <Field label="Email" required>
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={255} />
            </Field>
            <Field label="Telefone / WhatsApp" required>
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={20} inputMode="tel" />
            </Field>
            <Field label="Pessoas">
              <div className="flex items-center gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setPartySize((p) => Math.max(1, p - 1))} aria-label="Diminuir">−</Button>
                <span className="w-8 text-center">{partySize}</span>
                <Button type="button" variant="outline" size="sm" onClick={() => setPartySize((p) => Math.min(99, p + 1))} aria-label="Aumentar">+</Button>
              </div>
            </Field>
            <Field label="Observação">
              <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={1000} rows={3} />
            </Field>
          </div>
        ) : null}

        {error && (
          <p role="alert" className="text-sm text-destructive">{error}</p>
        )}

        <footer className="flex items-center justify-between gap-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
          {phase === "contact" ? (
            <>
              <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
              {hasFormFields ? (
                <Button type="button" onClick={() => setPhase("fields")} disabled={!fullName || !email || !phone || pending}>
                  Próximo
                </Button>
              ) : (
                <Button type="button" onClick={handleSubmit} disabled={!fullName || !email || !phone || pending}>
                  {pending ? "Criando..." : "Criar lead"}
                </Button>
              )}
            </>
          ) : phase === "fields" ? (
            <>
              <Button type="button" variant="ghost" onClick={() => setPhase("contact")}>Voltar</Button>
              <div className="flex gap-2">
                <Button type="button" variant="outline" onClick={handleSubmit} disabled={pending}>Pular</Button>
                <Button type="button" onClick={handleSubmit} disabled={pending}>
                  {pending ? "Criando..." : "Criar lead"}
                </Button>
              </div>
            </>
          ) : null}
        </footer>
      </SheetContent>
    </Sheet>
  )
}

function Field({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="flex items-center gap-1">
        {label}
        {required && <RequiredIndicator />}
      </Label>
      {children}
    </div>
  )
}
```

### Step 4: Run test to verify it passes

Run: `npm test -- src/components/leads/__tests__/manual-lead-drawer.test.tsx`
Expected: PASS — all 6 tests green.

### Step 5: Commit

```bash
git add src/components/leads/manual-lead-drawer.tsx src/components/leads/__tests__/manual-lead-drawer.test.tsx
git commit -m "feat(leads): ManualLeadDrawer — 2-step Sheet with dedup round-trip"
```

---

## Task 11: Add "Manual" badge to existing `submissions-drawer.tsx`

**Files:**
- Modify: `src/components/trips/submissions-drawer.tsx`

### Step 1: Locate the traveler name in the drawer

Run: `grep -n "full_name\|travelers" src/components/trips/submissions-drawer.tsx | head -10`
Expected: a line where the traveler name is rendered.

### Step 2: Add badge conditional

Find the JSX where the traveler name is rendered (likely a heading or near a `<h2>`). Add a `Badge` next to it when `submission.source === 'manual'`:

```tsx
import { Badge } from "@/components/ui/badge"

// ...inside the drawer JSX, near the traveler name:
<div className="flex items-center gap-2">
  <h2 className="text-lg font-semibold">{submission.travelers.full_name}</h2>
  {submission.source === "manual" && (
    <Badge variant="secondary">Manual</Badge>
  )}
</div>
```

Adjust the exact JSX to match the existing structure (find by inspecting the file).

### Step 3: Verify the existing drawer file does not crash

Run: `npx tsc --noEmit`
Expected: no errors.

### Step 4: Commit

```bash
git add src/components/trips/submissions-drawer.tsx
git commit -m "feat(leads): show 'Manual' badge in submissions-drawer when source='manual'"
```

---

## Task 12: Add "Origem" filter chip to leads panel

**Files:**
- Modify: location of the leads list panel on the trip overview page

### Step 1: Locate the leads list

Run: `grep -rn "selectSubmissionsByTrip\|submissions.*trip" src/components/trips --include="*.tsx" | head -10`
Expected: a component that renders the leads list for a trip.

### Step 2: Add filter state

Add URL-based filter state. Pattern: read `?source=` from `useSearchParams()`, pass to the query.

If the existing list uses `selectSubmissionsByTrip(tripGroupId)` directly without filter, add an optional `source?: 'all' | 'public_form' | 'manual'` argument to the query and use it in the WHERE clause. If the query lives in a service, add the argument there too.

### Step 3: Render chip group

In the panel header, render:

```tsx
<div className="flex gap-1" role="tablist" aria-label="Origem do lead">
  <FilterChip current={source} value="all" label="Todos" />
  <FilterChip current={source} value="public_form" label="Público" />
  <FilterChip current={source} value="manual" label="Manual" />
</div>
```

Where `FilterChip` is a small client component that updates the URL search param.

### Step 4: Verify

Run: `npm run lint && npx tsc --noEmit`
Expected: no errors.

### Step 5: Commit

```bash
git add src/components/trips/.../leads-panel.tsx  # adjust path
git commit -m "feat(leads): 'Origem' filter chip on trip overview leads panel"
```

---

## Task 13: Wire button + tooltip + hidden states on overview page

**Files:**
- Modify: trip overview page (where the leads panel lives)

### Step 1: Render the button conditionally

In the panel header, after the title and before the filter chip:

```tsx
{!isClosed && isOwnerOrAdmin && (
  <Button type="button" variant="outline" size="sm" onClick={() => setCreateOpen(true)}>
    + Adicionar lead
  </Button>
)}
```

Where `isClosed` comes from `tripGroup.status === 'closed'` and `isOwnerOrAdmin` comes from the role query already used elsewhere (check `use-current-agency-role` if exists, or pass it down as prop).

### Step 2: Mount the drawer

```tsx
<ManualLeadDrawer
  open={createOpen}
  onOpenChange={setCreateOpen}
  tripGroupId={tripGroupId}
  hasFormFields={formFieldsCount > 0}
/>
```

### Step 3: First-use tooltip

Use `Tooltip` from shadcn around the button. Show only when `localStorage.getItem('manual_lead_tooltip_seen') !== 'true'`. On click, set the flag.

```tsx
<Tooltip open={showTooltip}>
  <TooltipTrigger asChild>
    <Button ...>...</Button>
  </TooltipTrigger>
  <TooltipContent>Para leads que vieram por WhatsApp, telefone ou outras fontes</TooltipContent>
</Tooltip>
```

### Step 4: Verify

Run: `npm run lint && npx tsc --noEmit`
Expected: no errors.

### Step 5: Commit

```bash
git add src/.../overview-page.tsx  # adjust path
git commit -m "feat(leads): wire '+ Adicionar lead' button + drawer + first-use tooltip"
```

---

## Task 14: A11y tests for drawer

**Files:**
- Create: `src/components/leads/__tests__/manual-lead-drawer.a11y.test.tsx`

### Step 1: Write the a11y test

```tsx
// src/components/leads/__tests__/manual-lead-drawer.a11y.test.tsx
import { describe, it, expect, vi } from "vitest"
import { render } from "@testing-library/react"
import { axe, toHaveNoViolations } from "vitest-axe"
import { ManualLeadDrawer } from "../manual-lead-drawer"

expect.extend(toHaveNoViolations)

vi.mock("@/domains/leads/actions", () => ({ createManualLeadAction: vi.fn() }))
vi.mock("@/hooks/use-media-query", () => ({ useMediaQuery: vi.fn().mockReturnValue([false, true]) }))

describe("ManualLeadDrawer a11y", () => {
  it("has no axe violations in step 1", async () => {
    const { container } = render(
      <ManualLeadDrawer open={true} onOpenChange={vi.fn()} tripGroupId="tg-1" hasFormFields={false} />
    )
    const results = await axe(container)
    expect(results).toHaveNoViolations()
  })

  it("has no axe violations when dedup warning shown", async () => {
    const { rerender, container } = render(
      <ManualLeadDrawer open={true} onOpenChange={vi.fn()} tripGroupId="tg-1" hasFormFields={false} />
    )
    rerender(
      <ManualLeadDrawer open={true} onOpenChange={vi.fn()} tripGroupId="tg-1" hasFormFields={false} initialCandidate={...} />
    )
    const results = await axe(container)
    expect(results).toHaveNoViolations()
  })
})
```

Note: the second test requires extending the component to accept `initialCandidate` for testing purposes. Alternatively, simulate the dedup state by mocking the action.

### Step 2: Run test

Run: `npm test -- src/components/leads/__tests__/manual-lead-drawer.a11y.test.tsx`
Expected: PASS (or fix any axe violations found).

### Step 3: Commit

```bash
git add src/components/leads/__tests__/manual-lead-drawer.a11y.test.tsx
git commit -m "test(leads): a11y tests for ManualLeadDrawer (axe clean)"
```

---

## Task 15: Final verification

### Step 1: Lint

Run: `npm run lint`
Expected: 0 errors. Fix any warnings about new files.

### Step 2: Typecheck + build

Run: `npm run build`
Expected: build succeeds.

### Step 3: Coverage

Run: `npm run test:coverage`
Expected: lines/statements/functions ≥ 75%, branches ≥ 70%. If below, add tests for the missing branches (mainly in `createManualLeadAction`).

### Step 4: Dogfood (manual smoke test)

- Start dev server: `npm run dev`
- Log in as agency owner
- Navigate to a trip with status `capturing`
- Click `+ Adicionar lead`
- Fill in contact info for a NEW traveler
- Submit → drawer closes, lead appears in list, badge "Manual" shows in submission drawer
- Click `+ Adicionar lead` again with SAME email
- Submit → dedup warning appears with diff
- Click "Reutilizar (manter)" → drawer closes, second submission linked to same traveler
- Verify in submissions drawer: only one traveler row, but two submissions in the timeline

### Step 5: Update AGENTS.md

If the feature introduces a new pattern worth documenting (e.g., the dedup round-trip shape), add a brief note to AGENTS.md under the "Definition of Done" section. Otherwise skip.

### Step 6: Final commit (if any docs updated)

```bash
git add AGENTS.md
git commit -m "docs(agents): note manual lead creation pattern"
```

### Step 7: Open PR

Push branch and open PR. Use the PR template structure (objective, test steps, screenshots, links).

---

## Definition of Done

- [ ] All 15 tasks completed and committed
- [ ] Migration applied to dev DB + Supabase types regenerated
- [ ] `npm run lint` passes
- [ ] `npm run build` passes
- [ ] `npm run test:coverage` meets thresholds
- [ ] Dogfood smoke test passes
- [ ] PR opened with screenshots of: (1) drawer step 1, (2) dedup warning with diff, (3) submissions drawer showing "Manual" badge

## Out of scope (v1 — do NOT implement)

- Editing or deleting manual leads after creation
- Backfill with custom `submitted_at`
- Auto-save during the form
- Undo on toast
- Group bookings (multiple travelers per submission)
- Real-time dedup as user types (debounced query)
- Rate limiting (deferred until infra exists)
- CSV import / API integration for other `source` values
