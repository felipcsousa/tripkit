# Lead Detail + Status Extras + Metrics Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Capture per-status transition context on the lead pipeline (how the lead was contacted, what was quoted, what it closed at, why it was lost) and surface it as first-class metrics on the dashboard and trip overview, while refining the lead detail drawer IA and fixing the custom field UUID bug.

**Architecture:** A new `metadata jsonb` column on `submission_status_history` plus a `submission_current_state` view carry the transition context. A per-status Zod schema (`STATUS_EXTRAS`) is the single source of truth for shape and validation. The action accepts metadata and revalidates metric tags. New services `getAgencyMetrics` and `getTripMetrics` aggregate the view. The existing dashboard's `loadDashboardData` and the trip overview's `OverviewTab` are **augmented**, not replaced — they grow new sections that consume the new services. The drawer is rebuilt on top of the existing `Sheet` shell with proper section Panels, copy buttons, inline status expansion, and history with metadata chips. Single PR.

**Tech Stack:** Next.js 16 App Router, TypeScript, Tailwind, shadcn/ui (Button, Sheet, Panel), Zod, lucide-react, Supabase (`@supabase/ssr` + `@supabase/supabase-js`), Vitest + Testing Library, `unstable_cache` from `next/cache`.

**Pre-flight reading for the implementer:**

- `docs/plans/2026-06-17-lead-detail-and-metrics-design.md` — full design (read this first)
- `docs/design.md` — design system composition rules (Panel, EmptyState, no `href="#"`, no emoji)
- `AGENTS.md` — project rules (Zod `.max()` before `.regex()`, no `error.message` to client, security headers, RLS)
- `supabase/migrations/20260605194722_create_trip_groups_ecosystem.sql` — current schema baseline

**Important context the implementer must know up front:**

1. The worktree is `feat/lead-detail-and-metrics` based on `main`. The main branch has:
   - An existing dashboard with `MetricCards` (4 cards: `newLeads`, `pendingFollowUps`, `closedClients`, `monthlyRevenueCents`), a `Pipeline` panel, a `PaymentsTable` panel, and a `GroupsTable` — wired by `loadDashboardData` at `src/domains/trips/services/dashboard.ts:48`.
   - An existing trip overview `OverviewTab` at `src/views/trips/manage/overview/OverviewTab.tsx:17` with a "Métricas" card showing `stats` from `getStats(trip.id)`.
   - Routes in **PT-BR** (`dashboard`, `trips`, `clientes`, etc.). The English-IA migration is a separate refactor; **do not change route paths in this PR**.
   - Existing `metric-cards.tsx` derives `monthlyRevenueCents` from `trip.price_per_person_cents × party_size` for closed submissions. This is an **approximation**; the new per-status metadata (`metadata->>'closed_value_cents'`) is the authoritative value. The implementation must **prefer the metadata when present** and fall back to the old calculation for legacy data.
2. The submissions drawer in this branch (`src/components/trips/submissions-drawer.tsx:122`) uses raw `<button>` elements instead of the shadcn `Button`. The refined drawer in this PR should migrate to `Button` (matching `buttonVariants` patterns from `src/components/ui/button.tsx`) and follow the `Panel` shape (`rounded-xl border border-border-subtle bg-card p-4`) for sections.
3. `lead-pipeline.ts` already exports `LEAD_STAGES` and `statusLabel`. We add `STATUS_EXTRAS`, `lossReasonLabel`, and `contactMethodLabel` next to them.
4. `submission_status_history.metadata` is `jsonb` and `null` for rows written before this PR. All readers must handle `null` gracefully.
5. `unstable_cache` + `revalidateTag` is the caching story. Tags are `metrics:agency:{id}` and `metrics:trip:{id}`. TTL 300s as safety net.
6. The `submission_current_state` view uses `security_invoker = on`; RLS is inherited from `trip_submissions` and `trip_groups`.

---

## Phases Overview

- **Phase 1 — Data foundation**: 2 migrations (column + view + index), 1 RPC migration, 1 repository helper, 1 format helper (`formatDateTime`). 5 tasks.
- **Phase 2 — Domain schemas and labels**: `STATUS_EXTRAS` (with required fields on won/lost), label maps, unit tests. 1 task.
- **Phase 3 — Action update**: `updateSubmissionStatusAction` calls the atomic RPC, validates metadata per-status (not union), revalidates tags. 1 task.
- **Phase 4 — API fix**: `/api/submissions/[id]` returns `formFields`, fixes the UUID bug. 1 task.
- **Phase 5 — Metrics services**: `getAgencyMetrics`, `getTripMetrics`, repositories, unit tests. 2 tasks.
- **Phase 6 — Drawer refinement**: 7-section IA, copy buttons (sonner), inline status expansion (required fields), history chips, a11y + component tests. 6 tasks.
- **Phase 7 — Dashboard integration**: extend `loadDashboardData` with metadata-derived fields (clean up dead `closed` branch), add new cards + loss breakdown. 2 tasks.
- **Phase 8 — Trip overview integration**: replace mock revenue with metadata, add "Distribuição por status" + new cards + health row. 1 task.
- **Phase 9 — Verification and push**: lint, test:coverage, build, push, PR. 1 task.

Total: ~20 tasks across 9 phases.

---

## Known tech debt (deferred, documented)

- **Mobile drawer**: `Sheet side="right"` on all viewports. The `AGENTS.md` says mobile should use bottom sheet. Deferred — revisit the AGENTS.md rules and the drawer together.
- **EmptyState / PageHeader / PanelActionLink primitives**: referenced in `AGENTS.md` as locked, but don't exist on `main` yet (they're in `feat/form-builder-public-refinement`). This plan uses inline empty-state divs and raw panels to stay buildable.
- **Public submission cache invalidation**: `submit_public_interest` RPC doesn't call `revalidateTag`. Metrics can be stale up to 5 min (TTL safety net) after a public submission. Acceptable for v1.
- **Currency**: hardcoded BRL everywhere (`formatCurrency`). `trip_groups.currency` exists in the schema but is always `BRL`. Revisit if multi-currency is ever needed.

---

# Phase 1 — Data Foundation

## Task 1.1: Add `metadata` column migration

**Files:**
- Create: `supabase/migrations/20260617120000_add_status_transition_metadata.sql`

**Step 1: Create the migration file**

Use `supabase migration new add_status_transition_metadata` if the CLI is available, otherwise create the file directly. Per AGENTS.md, **commit the migration to git before applying to the database**.

```sql
-- supabase/migrations/20260617120000_add_status_transition_metadata.sql
-- Adds per-transition context to the lead pipeline audit log.
--
-- Why jsonb: the metadata shape varies per status (Fechado has
-- closed_value_cents + booking_confirmed; Perdido has loss_reason;
-- etc). Validated per status in the application layer via Zod.
-- Pre-existing rows get metadata = null; the history renderer and
-- metric services handle that gracefully.

alter table public.submission_status_history
  add column if not exists metadata jsonb;
```

**Step 2: Verify the file is committed (do NOT apply yet)**

Run from the worktree root:
```bash
git -C .worktrees/lead-detail-and-metrics status
```
Expected: the new file is listed as untracked. Do not `supabase db push` in this PR — the implementer should run migrations manually after the PR is merged, per AGENTS.md "Database Migrations" rule.

**Step 3: Commit**

```bash
git -C .worktrees/lead-detail-and-metrics add supabase/migrations/20260617120000_add_status_transition_metadata.sql
git -C .worktrees/lead-detail-and-metrics commit -m "chore(db): add metadata column to submission_status_history"
```

---

## Task 1.2: Add `submission_current_state` view migration

**Files:**
- Create: `supabase/migrations/20260617120001_add_submission_current_state_view.sql`

**Step 1: Create the migration file**

```sql
-- supabase/migrations/20260617120001_add_submission_current_state_view.sql
-- Materializes a submission's current status plus the metadata from
-- its most recent transition. Used by getAgencyMetrics and
-- getTripMetrics so we don't run a window function per query.
--
-- security_invoker = on means the view inherits RLS from the
-- underlying tables; no separate policies required.
--
-- Includes s.submitted_at so totalLeadsLast7d counts leads by CREATION
-- date, not by last-transition date (which would miss old leads or
-- over-count recently-touched ones).

create or replace view public.submission_current_state
  with (security_invoker = on) as
select distinct on (s.id)
  s.id as submission_id,
  s.trip_group_id,
  t.agency_id,
  s.status,
  s.submitted_at,
  s.party_size,
  h.metadata,
  h.changed_at as last_transition_at
from public.trip_submissions s
join public.trip_groups t on t.id = s.trip_group_id
left join public.submission_status_history h
  on h.submission_id = s.id
order by s.id, h.changed_at desc;

grant select on public.submission_current_state to authenticated;

-- Index to support the distinct on (... order by changed_at desc) pattern.
create index if not exists idx_submission_status_history_submission_changed_at
  on public.submission_status_history(submission_id, changed_at desc);
```

**Step 2: Commit**

```bash
git -C .worktrees/lead-detail-and-metrics add supabase/migrations/20260617120001_add_submission_current_state_view.sql
git -C .worktrees/lead-detail-and-metrics commit -m "chore(db): add submission_current_state view"
```

---

## Task 1.3: Add repository helper for the view

**Files:**
- Create: `src/domains/leads/repositories/current-state.ts`
- Create: `src/domains/leads/repositories/__tests__/current-state.test.ts`

**Step 1: Write the failing test**

```ts
// src/domains/leads/repositories/__tests__/current-state.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest"

const mockChain = {
  select: vi.fn().mockReturnThis(),
  eq: vi.fn().mockReturnThis(),
  gte: vi.fn().mockReturnThis(),
  in: vi.fn().mockReturnThis(),
  order: vi.fn().mockReturnThis(),
  then: vi.fn(),
}

vi.mock("@/integrations/supabase/server", () => ({
  createClient: () => Promise.resolve({ from: () => mockChain }),
}))

import { selectAgencyCurrentState, selectTripCurrentState } from "../current-state"

describe("current-state repository", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockChain.select.mockReturnThis()
    mockChain.eq.mockReturnThis()
    mockChain.gte.mockReturnThis()
    mockChain.in.mockReturnThis()
    mockChain.order.mockReturnThis()
    mockChain.then = vi.fn((resolve) => Promise.resolve({ data: [], error: null }).then(resolve))
  })

  it("selectAgencyCurrentState filters by agency_id and since date", async () => {
    await selectAgencyCurrentState("agency-1", new Date("2026-06-01T00:00:00Z"))
    expect(mockChain.eq).toHaveBeenCalledWith("agency_id", "agency-1")
    expect(mockChain.gte).toHaveBeenCalledWith("last_transition_at", "2026-06-01T00:00:00.000Z")
  })

  it("selectTripCurrentState filters by trip_group_id", async () => {
    await selectTripCurrentState("trip-1")
    expect(mockChain.eq).toHaveBeenCalledWith("trip_group_id", "trip-1")
  })
})
```

**Step 2: Run the test to verify it fails**

```bash
npm --prefix .worktrees/lead-detail-and-metrics run test -- src/domains/leads/repositories/__tests__/current-state.test.ts
```
Expected: FAIL (file not found).

**Step 3: Implement the repository**

```ts
// src/domains/leads/repositories/current-state.ts
import "server-only"
import { createClient } from "@/integrations/supabase/server"

export interface CurrentStateRow {
  submission_id: string
  trip_group_id: string
  agency_id: string
  status: string
  submitted_at: string
  party_size: number
  metadata: Record<string, unknown> | null
  last_transition_at: string | null
}

async function selectWhere(filters: { agency_id?: string; trip_group_id?: string; since?: Date }): Promise<CurrentStateRow[]> {
  const supabase = await createClient()
  let q = supabase.from("submission_current_state").select("*")
  if (filters.agency_id) q = q.eq("agency_id", filters.agency_id)
  if (filters.trip_group_id) q = q.eq("trip_group_id", filters.trip_group_id)
  if (filters.since) q = q.gte("last_transition_at", filters.since.toISOString())
  const { data, error } = await q
  if (error) throw error
  return (data ?? []) as CurrentStateRow[]
}

export async function selectAgencyCurrentState(agencyId: string, since?: Date): Promise<CurrentStateRow[]> {
  return selectWhere({ agency_id: agencyId, since })
}

export async function selectTripCurrentState(tripGroupId: string): Promise<CurrentStateRow[]> {
  return selectWhere({ trip_group_id: tripGroupId })
}
```

**Step 4: Run the test to verify it passes**

```bash
npm --prefix .worktrees/lead-detail-and-metrics run test -- src/domains/leads/repositories/__tests__/current-state.test.ts
```
Expected: PASS.

**Step 5: Commit**

```bash
git -C .worktrees/lead-detail-and-metrics add src/domains/leads/repositories/current-state.ts src/domains/leads/repositories/__tests__/current-state.test.ts
git -C .worktrees/lead-detail-and-metrics commit -m "feat(leads): add repository for submission_current_state view"
```

---

## Task 1.4: Add `transition_submission_status` RPC migration

The current action does `UPDATE trip_submissions` then `INSERT INTO submission_status_history` as two separate calls. With metadata carrying business data (closed_value_cents, loss_reason), losing the insert means losing revenue/loss data. This RPC makes both writes atomic with an ownership check.

**Files:**
- Create: `supabase/migrations/20260617120002_add_transition_submission_status_rpc.sql`

**Step 1: Create the migration file**

```sql
-- supabase/migrations/20260617120002_add_transition_submission_status_rpc.sql
-- Atomic status transition: updates trip_submissions.status AND inserts
-- the audit row (with metadata) in a single transaction. Verifies the
-- caller owns the submission's agency BEFORE writing (security definer
-- bypasses RLS, so the ownership check is explicit).
--
-- Mirrors the submit_public_interest pattern already in the codebase.

create or replace function public.transition_submission_status(
  p_submission_id uuid,
  p_to_status text,
  p_metadata jsonb,
  p_user_id uuid
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_current_status text;
  v_agency_id uuid;
  v_owner_agency_id uuid;
begin
  -- Lock the submission row and read its current state + agency.
  select ts.status, tg.agency_id
    into v_current_status, v_agency_id
  from public.trip_submissions ts
  join public.trip_groups tg on tg.id = ts.trip_group_id
  where ts.id = p_submission_id
  for update;

  if not found then
    raise exception 'Submission not found' using errcode = 'P0002';
  end if;

  -- Ownership check: the caller must be a member of the submission's agency.
  select am.agency_id
    into v_owner_agency_id
  from public.agency_members am
  where am.user_id = p_user_id and am.agency_id = v_agency_id;

  if not found then
    raise exception 'Not authorized to transition this submission' using errcode = '42501';
  end if;

  -- Atomic update + history insert.
  update public.trip_submissions
    set status = p_to_status, updated_at = now()
    where id = p_submission_id;

  insert into public.submission_status_history (
    submission_id, from_status, to_status, changed_by_user_id, metadata
  ) values (
    p_submission_id, v_current_status, p_to_status, p_user_id, p_metadata
  );
end;
$$;

revoke execute on public.transition_submission_status from public;
grant execute on public.transition_submission_status to authenticated;
```

**Step 2: Commit**

```bash
git -C .worktrees/lead-detail-and-metrics add supabase/migrations/20260617120002_add_transition_submission_status_rpc.sql
git -C .worktrees/lead-detail-and-metrics commit -m "chore(db): add transition_submission_status RPC for atomic status change"
```

---

## Task 1.5: Add `formatDateTime` to `@/lib/format`

The drawer needs date+time formatting (`17 de jun, 19:14`). The existing `format.ts` only has `formatDate` (date-only). This adds the missing helper.

**Files:**
- Modify: `src/lib/format.ts`
- Modify: `src/lib/__tests__/format.test.ts` (create if missing)

**Step 1: Write the failing test**

```ts
// Append to src/lib/__tests__/format.test.ts (or create)
import { formatDateTime } from "../format"

describe("formatDateTime", () => {
  it("formats ISO timestamp as 'dd MMM, HH:mm' in pt-BR", () => {
    expect(formatDateTime("2026-06-17T19:14:00Z")).toMatch(/\d{2} \w{3}, \d{2}:\d{2}/)
  })
})
```

**Step 2: Run the test to verify it fails**

```bash
npm --prefix .worktrees/lead-detail-and-metrics run test -- src/lib/__tests__/format.test.ts
```
Expected: FAIL (function not exported).

**Step 3: Append the function to `format.ts`**

```ts
// Append to src/lib/format.ts

/** Format an ISO timestamp as `dd MMM, HH:mm` in pt-BR. */
export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  })
}
```

**Step 4: Run the test to verify it passes**

```bash
npm --prefix .worktrees/lead-detail-and-metrics run test -- src/lib/__tests__/format.test.ts
```
Expected: PASS.

**Step 5: Commit**

```bash
git -C .worktrees/lead-detail-and-metrics add src/lib/format.ts src/lib/__tests__/format.test.ts
git -C .worktrees/lead-detail-and-metrics commit -m "feat(lib): add formatDateTime helper"
```

---

# Phase 2 — Domain Schemas and Labels

## Task 2.1: `STATUS_EXTRAS` schemas + label maps

**Files:**
- Modify: `src/domains/leads/services/lead-pipeline.ts` (add exports at the bottom)
- Create: `src/domains/leads/services/__tests__/lead-pipeline.test.ts`
- Modify: `src/domains/leads/index.ts` (re-export the new symbols)

**Step 1: Write the failing test**

```ts
// src/domains/leads/services/__tests__/lead-pipeline.test.ts
import { describe, it, expect } from "vitest"
import { STATUS_EXTRAS, lossReasonLabel, contactMethodLabel } from "../lead-pipeline"

describe("STATUS_EXTRAS", () => {
  it("new accepts empty object only", () => {
    expect(STATUS_EXTRAS.new.safeParse({}).success).toBe(true)
    expect(STATUS_EXTRAS.new.safeParse({ foo: "bar" }).success).toBe(false)
  })

  it("contacted accepts contact_method enum and notes", () => {
    expect(STATUS_EXTRAS.contacted.safeParse({ contact_method: "whatsapp" }).success).toBe(true)
    expect(STATUS_EXTRAS.contacted.safeParse({ contact_method: "fax" }).success).toBe(false)
  })

  it("notes is bounded by .max(2000)", () => {
    const long = "a".repeat(2001)
    expect(STATUS_EXTRAS.contacted.safeParse({ notes: long }).success).toBe(false)
  })

  it("won REQUIRES closed_value_cents", () => {
    expect(STATUS_EXTRAS.won.safeParse({ closed_value_cents: 100, booking_confirmed: true }).success).toBe(true)
    expect(STATUS_EXTRAS.won.safeParse({ closed_value_cents: -1 }).success).toBe(false)
    expect(STATUS_EXTRAS.won.safeParse({ booking_confirmed: true }).success).toBe(false) // missing required
  })

  it("lost REQUIRES loss_reason", () => {
    expect(STATUS_EXTRAS.lost.safeParse({ loss_reason: "price" }).success).toBe(true)
    expect(STATUS_EXTRAS.lost.safeParse({ loss_reason: "unknown" }).success).toBe(false)
    expect(STATUS_EXTRAS.lost.safeParse({ notes: "x" }).success).toBe(false) // missing required
  })

  it("rejects unknown keys via .strict()", () => {
    expect(STATUS_EXTRAS.won.safeParse({ closed_value_cents: 100, sneaky: true }).success).toBe(false)
  })
})

describe("lossReasonLabel", () => {
  it("maps every enum value to PT-BR", () => {
    expect(lossReasonLabel("price")).toBe("Preço")
    expect(lossReasonLabel("date")).toBe("Data")
    expect(lossReasonLabel("competitor")).toBe("Concorrente")
    expect(lossReasonLabel("no_response")).toBe("Sem resposta")
    expect(lossReasonLabel("other")).toBe("Outro")
  })
})

describe("contactMethodLabel", () => {
  it("maps every enum value to PT-BR", () => {
    expect(contactMethodLabel("whatsapp")).toBe("WhatsApp")
    expect(contactMethodLabel("phone")).toBe("Telefone")
    expect(contactMethodLabel("email")).toBe("E-mail")
    expect(contactMethodLabel("in_person")).toBe("Pessoalmente")
  })
})
```

**Step 2: Run the test to verify it fails**

```bash
npm --prefix .worktrees/lead-detail-and-metrics run test -- src/domains/leads/services/__tests__/lead-pipeline.test.ts
```
Expected: FAIL (symbols not exported).

**Step 3: Append the new exports to `lead-pipeline.ts`**

Read the current file first, then append (do not duplicate the existing exports):

```ts
// Append to src/domains/leads/services/lead-pipeline.ts
import { z } from "zod"

export type LossReason = "price" | "date" | "competitor" | "no_response" | "other"
export type ContactMethod = "whatsapp" | "phone" | "email" | "in_person"

export const STATUS_EXTRAS = {
  new: z.object({}).strict(),
  contacted: z.object({
    contact_method: z.enum(["whatsapp", "phone", "email", "in_person"]).optional(),
    notes: z.string().max(2000).optional(),
  }).strict(),
  negotiating: z.object({
    quoted_value_cents: z.number().int().nonnegative().optional(),
    notes: z.string().max(2000).optional(),
  }).strict(),
  won: z.object({
    closed_value_cents: z.number().int().nonnegative(),  // REQUIRED — metric integrity
    booking_confirmed: z.boolean().optional(),
    notes: z.string().max(2000).optional(),
  }).strict(),
  lost: z.object({
    loss_reason: z.enum(["price", "date", "competitor", "no_response", "other"]),  // REQUIRED
    notes: z.string().max(2000).optional(),
  }).strict(),
} as const

const LOSS_REASON_LABELS: Record<LossReason, string> = {
  price: "Preço",
  date: "Data",
  competitor: "Concorrente",
  no_response: "Sem resposta",
  other: "Outro",
}

const CONTACT_METHOD_LABELS: Record<ContactMethod, string> = {
  whatsapp: "WhatsApp",
  phone: "Telefone",
  email: "E-mail",
  in_person: "Pessoalmente",
}

export function lossReasonLabel(reason: LossReason): string {
  return LOSS_REASON_LABELS[reason] ?? reason
}

export function contactMethodLabel(method: ContactMethod): string {
  return CONTACT_METHOD_LABELS[method] ?? method
}
```

**Step 4: Re-export from the domain barrel**

Append to `src/domains/leads/index.ts` (do not re-export actions, repositories, or Supabase clients per AGENTS.md):

```ts
export {
  STATUS_EXTRAS,
  lossReasonLabel,
  contactMethodLabel,
  type LossReason,
  type ContactMethod,
} from "./services/lead-pipeline"
```

**Step 5: Run the test to verify it passes**

```bash
npm --prefix .worktrees/lead-detail-and-metrics run test -- src/domains/leads/services/__tests__/lead-pipeline.test.ts
```
Expected: PASS.

**Step 6: Commit**

```bash
git -C .worktrees/lead-detail-and-metrics add src/domains/leads/services/lead-pipeline.ts src/domains/leads/services/__tests__/lead-pipeline.test.ts src/domains/leads/index.ts
git -C .worktrees/lead-detail-and-metrics commit -m "feat(leads): STATUS_EXTRAS schemas and PT-BR label maps"
```

---

# Phase 3 — Action Update

## Task 3.1: `updateSubmissionStatusAction` accepts metadata

**Files:**
- Modify: `src/domains/leads/actions.ts`
- Modify: `src/domains/leads/schemas/submission.ts` (add metadata schema)
- Create: `src/domains/leads/__tests__/actions.test.ts`

**Step 1: Add the metadata validation helper to `submission.ts`**

The action validates metadata against the **specific** target status schema (`STATUS_EXTRAS[toStatus]`), NOT a union. A `won` metadata with `loss_reason` must be rejected. Append:

```ts
// Append to src/domains/leads/schemas/submission.ts
import { STATUS_EXTRAS } from "@/domains/leads/services/lead-pipeline"

/**
 * Validates metadata against the schema for the SPECIFIC target status.
 * Not a union — cross-status fields are rejected. Returns the parsed
 * metadata or throws ZodError.
 */
export function validateStatusMetadata(toStatus: string, metadata: unknown): Record<string, unknown> {
  const schema = (STATUS_EXTRAS as Record<string, z.ZodType>)[toStatus]
  if (!schema) throw new Error(`Unknown status: ${toStatus}`)
  return schema.parse(metadata)
}
```

**Step 2: Write the failing test**

```ts
// src/domains/leads/__tests__/actions.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest"

const mockRpc = vi.fn()
const supabase = {
  rpc: mockRpc,
  from: vi.fn(() => ({
    select: () => ({ eq: () => ({ single: vi.fn(() => Promise.resolve({ data: { agency_id: "a-1" }, error: null })) }) }),
  })),
  auth: { getClaims: () => Promise.resolve({ claims: { sub: "u-1" } }) },
}

vi.mock("@/integrations/supabase/server", () => ({ createClient: () => Promise.resolve(supabase) }))
vi.mock("@/domains/_shared/current-agency", () => ({ getCurrentUserId: () => Promise.resolve("u-1") }))
vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
  unstable_cache: (fn: any) => fn,
}))

import { updateSubmissionStatusAction } from "../actions"

describe("updateSubmissionStatusAction", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockRpc.mockResolvedValue({ error: null })
  })

  it("calls the transition_submission_status RPC with parsed metadata", async () => {
    const fd = new FormData()
    fd.set("toStatus", "won")
    fd.set("metadata", JSON.stringify({ closed_value_cents: 120000, booking_confirmed: true }))
    await updateSubmissionStatusAction("sub-1", fd)
    expect(mockRpc).toHaveBeenCalledWith("transition_submission_status", {
      p_submission_id: "sub-1",
      p_to_status: "won",
      p_metadata: { closed_value_cents: 120000, booking_confirmed: true },
      p_user_id: "u-1",
    })
  })

  it("rejects metadata that doesn't match the status schema", async () => {
    const fd = new FormData()
    fd.set("toStatus", "won")
    fd.set("metadata", JSON.stringify({ loss_reason: "price" })) // wrong shape for won
    await expect(updateSubmissionStatusAction("sub-1", fd)).rejects.toThrow()
  })

  it("rejects won without required closed_value_cents", async () => {
    const fd = new FormData()
    fd.set("toStatus", "won")
    fd.set("metadata", JSON.stringify({ booking_confirmed: true }))
    await expect(updateSubmissionStatusAction("sub-1", fd)).rejects.toThrow()
  })

  it("treats missing metadata as empty object (valid for new/contacted/negotiating)", async () => {
    const fd = new FormData()
    fd.set("toStatus", "new")
    await updateSubmissionStatusAction("sub-1", fd)
    expect(mockRpc).toHaveBeenCalledWith("transition_submission_status", expect.objectContaining({
      p_metadata: {},
    }))
  })
})
```

**Step 3: Run the test to verify it fails**

```bash
npm --prefix .worktrees/lead-detail-and-metrics run test -- src/domains/leads/__tests__/actions.test.ts
```
Expected: FAIL (the action doesn't call the RPC yet).

**Step 4: Rewrite `updateSubmissionStatusAction` to use the RPC**

```ts
// src/domains/leads/actions.ts (replace updateSubmissionStatusAction)
import { revalidatePath, revalidateTag } from "next/cache"
import { validateStatusMetadata } from "./schemas/submission"
import { updateSubmissionStatusSchema } from "./schemas/submission"

export async function updateSubmissionStatusAction(submissionId: string, formData: FormData): Promise<void> {
  const toStatus = String(formData.get("toStatus") ?? "")
  const rawMetadata = formData.get("metadata")
  const metadataJson = typeof rawMetadata === "string" && rawMetadata.length > 0 ? rawMetadata : "{}"

  // Validate the status itself first.
  const parsed = updateSubmissionStatusSchema.parse({ submissionId, toStatus })

  // Validate metadata against the SPECIFIC status schema (not a union).
  // Cross-status fields are rejected here.
  let metadata: Record<string, unknown>
  try {
    metadata = validateStatusMetadata(parsed.toStatus, JSON.parse(metadataJson))
  } catch (err) {
    if (err instanceof ZodError) console.error("updateSubmissionStatusAction metadata validation failed:", err.issues)
    throw new Error("Dados invalidos para a transicao.")
  }

  const supabase = await createClient()
  const userId = await getCurrentUserId()

  // Single atomic RPC call: ownership check + status update + history insert.
  const { error: rpcErr } = await supabase.rpc("transition_submission_status", {
    p_submission_id: parsed.submissionId,
    p_to_status: parsed.toStatus,
    p_metadata: metadata,
    p_user_id: userId,
  })
  if (rpcErr) {
    console.error("updateSubmissionStatusAction RPC failed:", rpcErr)
    throw new Error("Nao foi possivel atualizar o status.")
  }

  // Fetch the agency_id + trip_group_id for cache invalidation.
  // The RPC doesn't return them; a cheap follow-up read avoids a bigger RPC signature.
  const { data: ctx } = await supabase
    .from("trip_submissions")
    .select("trip_group_id, trip_groups(agency_id)")
    .eq("id", parsed.submissionId)
    .single()
  const agencyId = (ctx as unknown as { trip_groups: { agency_id: string } } | null)?.trip_groups?.agency_id
  const tripId = ctx?.trip_group_id

  if (agencyId) revalidateTag(`metrics:agency:${agencyId}`)
  if (tripId) revalidateTag(`metrics:trip:${tripId}`)
  if (tripId) revalidatePath(`/trips/${tripId}`, "layout")
}
```

`bulkUpdateSubmissionStatusAction` keeps its current loop shape (no metadata) but adds:
1. A single `agency_id` lookup at the top (read from the first row's `trip_groups.agency_id`).
2. `revalidateTag(\`metrics:agency:${agencyId}\`)` and `revalidateTag(\`metrics:trip:${parsed.tripId}\`)` at the end.

**Step 5: Run the test to verify it passes**

```bash
npm --prefix .worktrees/lead-detail-and-metrics run test -- src/domains/leads/__tests__/actions.test.ts
```
Expected: PASS.

**Step 6: Commit**

```bash
git -C .worktrees/lead-detail-and-metrics add src/domains/leads/actions.ts src/domains/leads/schemas/submission.ts src/domains/leads/__tests__/actions.test.ts
git -C .worktrees/lead-detail-and-metrics commit -m "feat(leads): updateSubmissionStatusAction accepts metadata + revalidates metric tags"
```

---

# Phase 4 — API Fix

## Task 4.1: `/api/submissions/[id]` returns `formFields`

**Files:**
- Modify: `src/app/api/submissions/[submissionId]/route.ts`
- Create: `src/app/api/submissions/__tests__/route.test.ts`

**Step 1: Write the failing test**

```ts
// src/app/api/submissions/__tests__/route.test.ts
import { describe, it, expect, vi } from "vitest"

const mockSelectFormFieldsByTrip = vi.fn()
vi.mock("@/domains/trips/repositories/form-fields", () => ({
  selectFormFieldsByTrip: mockSelectFormFieldsByTrip,
}))

const { GET } = await import("../[submissionId]/route")

describe("GET /api/submissions/[id]", () => {
  it("includes formFields in the response", async () => {
    mockSelectFormFieldsByTrip.mockResolvedValue([{ id: "f1", label: "Telefone", type: "phone", options: null }])
    const res = await GET(new Request("http://x"), { params: Promise.resolve({ submissionId: "s-1" }) })
    const json = await res.json()
    expect(json.formFields).toEqual([{ id: "f1", label: "Telefone", type: "phone", options: null }])
  })
})
```

**Step 2: Run the test to verify it fails**

```bash
npm --prefix .worktrees/lead-detail-and-metrics run test -- src/app/api/submissions/__tests__/route.test.ts
```
Expected: FAIL.

**Step 3: Modify the route**

```ts
// src/app/api/submissions/[submissionId]/route.ts
import { NextResponse } from "next/server"
import { createClient } from "@/integrations/supabase/server"
import {
  getSubmission,
  getOtherSubmissionsForTraveler,
  getStatusHistory,
} from "@/domains/leads/services/submissions"
import { selectFormFieldsByTrip } from "@/domains/trips/repositories/form-fields"

export async function GET(_req: Request, { params }: { params: Promise<{ submissionId: string }> }) {
  const { submissionId } = await params
  const supabase = await createClient()
  const { data: claims } = await supabase.auth.getClaims()
  if (!claims?.claims) return NextResponse.json({ error: "unauthenticated" }, { status: 401 })

  try {
    const submission = await getSubmission(submissionId)
    const [others, history, formFields] = await Promise.all([
      getOtherSubmissionsForTraveler(submission.traveler_id, submission.trip_group_id),
      getStatusHistory(submissionId),
      selectFormFieldsByTrip(submission.trip_group_id).then((rows) =>
        rows.map((r) => ({ id: r.id, label: r.label, type: r.type, options: r.options ?? null }))
      ),
    ])
    return NextResponse.json({ submission, others, history, formFields })
  } catch {
    return NextResponse.json({ error: "not_found" }, { status: 404 })
  }
}
```

If the existing `FormFieldRow` type doesn't expose `options`, the implementer should add it to the type at `src/domains/trips/types.ts` (or wherever the type is defined) — a one-line change.

**Step 4: Run the test to verify it passes**

```bash
npm --prefix .worktrees/lead-detail-and-metrics run test -- src/app/api/submissions/__tests__/route.test.ts
```
Expected: PASS.

**Step 5: Commit**

```bash
git -C .worktrees/lead-detail-and-metrics add src/app/api/submissions/[submissionId]/route.ts src/app/api/submissions/__tests__/route.test.ts
git -C .worktrees/lead-detail-and-metrics commit -m "feat(api): submissions endpoint returns formFields for label resolution"
```

---

# Phase 5 — Metrics Services

## Task 5.1: `getAgencyMetrics` service

**Files:**
- Create: `src/domains/leads/services/metrics.ts`
- Create: `src/domains/leads/services/__tests__/metrics.test.ts`

**Step 1: Write the failing test**

```ts
// src/domains/leads/services/__tests__/metrics.test.ts
import { describe, it, expect, vi } from "vitest"

const mockSelectAgencyCurrentState = vi.fn()

vi.mock("../repositories/current-state", () => ({
  selectAgencyCurrentState: mockSelectAgencyCurrentState,
  selectTripCurrentState: vi.fn(),
}))

import { getAgencyMetrics } from "../metrics"

describe("getAgencyMetrics", () => {
  it("aggregates pipeline, revenue, conversion, and loss breakdown", async () => {
    mockSelectAgencyCurrentState.mockResolvedValue([
      { submission_id: "s1", status: "negotiating", metadata: { quoted_value_cents: 100000 }, last_transition_at: "2026-06-15T00:00:00Z" },
      { submission_id: "s2", status: "negotiating", metadata: { quoted_value_cents: 50000 }, last_transition_at: "2026-06-16T00:00:00Z" },
      { submission_id: "s3", status: "won", metadata: { closed_value_cents: 80000 }, last_transition_at: "2026-06-10T00:00:00Z" },
      { submission_id: "s4", status: "lost", metadata: { loss_reason: "price" }, last_transition_at: "2026-06-12T00:00:00Z" },
      { submission_id: "s5", status: "lost", metadata: { loss_reason: "price" }, last_transition_at: "2026-06-13T00:00:00Z" },
      { submission_id: "s6", status: "lost", metadata: { loss_reason: "competitor" }, last_transition_at: "2026-06-14T00:00:00Z" },
    ])

    const m = await getAgencyMetrics("a-1")
    expect(m.pipelineValueCents).toBe(150000)
    expect(m.revenueLast30dCents).toBe(80000)
    expect(m.conversionRate).toBe(0.2) // 1 won / 5 non-pipeline
    expect(m.totalLeadsLast7d).toBeGreaterThanOrEqual(0)
    expect(m.lossBreakdown).toEqual([
      { reason: "price", count: 2 },
      { reason: "competitor", count: 1 },
    ])
  })

  it("returns null conversionRate when no leads", async () => {
    mockSelectAgencyCurrentState.mockResolvedValue([])
    const m = await getAgencyMetrics("a-1")
    expect(m.conversionRate).toBeNull()
    expect(m.pipelineValueCents).toBe(0)
    expect(m.revenueLast30dCents).toBe(0)
    expect(m.lossBreakdown).toEqual([])
  })
})
```

**Step 2: Run the test to verify it fails**

```bash
npm --prefix .worktrees/lead-detail-and-metrics run test -- src/domains/leads/services/__tests__/metrics.test.ts
```
Expected: FAIL.

**Step 3: Implement the service**

```ts
// src/domains/leads/services/metrics.ts
import "server-only"
import { unstable_cache } from "next/cache"
import { selectAgencyCurrentState, selectTripCurrentState, type CurrentStateRow } from "../repositories/current-state"
import type { LossReason } from "./lead-pipeline"

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000

export interface AgencyMetrics {
  pipelineValueCents: number
  revenueLast30dCents: number
  conversionRate: number | null
  lossBreakdown: Array<{ reason: LossReason; count: number }>
  totalLeadsLast7d: number
}

export interface TripMetrics {
  funnel: Record<string, number>
  closedRevenueCents: number
  averageTicketCents: number | null
  pipelineQuotedCents: number
  bookingConfirmed: { confirmed: number; total: number } | null
  topContactMethod: { method: string; count: number } | null
  topLossReason: { reason: LossReason; count: number } | null
}

function readNumber(metadata: Record<string, unknown> | null, key: string): number {
  if (!metadata) return 0
  const v = metadata[key]
  return typeof v === "number" && Number.isFinite(v) ? v : 0
}

function readString(metadata: Record<string, unknown> | null, key: string): string | null {
  if (!metadata) return null
  const v = metadata[key]
  return typeof v === "string" ? v : null
}

function readBoolean(metadata: Record<string, unknown> | null, key: string): boolean {
  if (!metadata) return false
  return metadata[key] === true
}

function withinLast(rows: CurrentStateRow[], ms: number, now = Date.now()): CurrentStateRow[] {
  const cutoff = new Date(now - ms).toISOString()
  return rows.filter((r) => r.last_transition_at !== null && r.last_transition_at >= cutoff)
}

export async function getAgencyMetrics(agencyId: string): Promise<AgencyMetrics> {
  // NOTE: no "use server" inside the closure — unstable_cache wraps a
  // plain async function. "use server" is only for marking server
  // actions / server-only modules, not for closures.
  const cached = unstable_cache(
    async () => selectAgencyCurrentState(agencyId),
    [`agency-metrics:${agencyId}`],
    { tags: [`metrics:agency:${agencyId}`], revalidate: 300 }
  )
  const rows = await cached()

  let pipelineValueCents = 0
  let revenueLast30dCents = 0
  const lossCounts = new Map<LossReason, number>()
  let wonLast30d = 0
  let totalLast30d = 0

  for (const r of rows) {
    if (r.status === "negotiating") {
      pipelineValueCents += readNumber(r.metadata, "quoted_value_cents")
    }
    if (r.last_transition_at && Date.now() - Date.parse(r.last_transition_at) <= THIRTY_DAYS_MS) {
      totalLast30d += 1
      if (r.status === "won") {
        wonLast30d += 1
        revenueLast30dCents += readNumber(r.metadata, "closed_value_cents")
      }
      if (r.status === "lost") {
        const reason = readString(r.metadata, "loss_reason") as LossReason | null
        if (reason) lossCounts.set(reason, (lossCounts.get(reason) ?? 0) + 1)
      }
    }
  }

  const lossBreakdown = Array.from(lossCounts.entries())
    .map(([reason, count]) => ({ reason, count }))
    .sort((a, b) => b.count - a.count)

  return {
    pipelineValueCents,
    revenueLast30dCents,
    conversionRate: totalLast30d > 0 ? wonLast30d / totalLast30d : null,
    lossBreakdown,
    // totalLeadsLast7d counts by CREATION date (submitted_at), not by
    // last transition — a 30-day-old lead touched today is not a "new lead".
    const sevenDaysAgo = new Date(Date.now() - SEVEN_DAYS_MS).toISOString()
    totalLeadsLast7d: rows.filter((r) => r.submitted_at >= sevenDaysAgo).length,
  }
}
```

**Step 4: Run the test to verify it passes**

```bash
npm --prefix .worktrees/lead-detail-and-metrics run test -- src/domains/leads/services/__tests__/metrics.test.ts
```
Expected: PASS.

**Step 5: Commit**

```bash
git -C .worktrees/lead-detail-and-metrics add src/domains/leads/services/metrics.ts src/domains/leads/services/__tests__/metrics.test.ts
git -C .worktrees/lead-detail-and-metrics commit -m "feat(leads): getAgencyMetrics service with metadata-derived aggregates"
```

---

## Task 5.2: `getTripMetrics` service

**Files:**
- Modify: `src/domains/leads/services/metrics.ts` (append)
- Modify: `src/domains/leads/services/__tests__/metrics.test.ts` (add tests)

**Step 1: Append tests to the existing test file**

```ts
// Append to src/domains/leads/services/__tests__/metrics.test.ts
import { selectTripCurrentState } from "../repositories/current-state"
import { getTripMetrics } from "../metrics"

describe("getTripMetrics", () => {
  it("aggregates funnel, revenue, ticket, pipeline, booking, top method/reason", async () => {
    ;(selectTripCurrentState as ReturnType<typeof vi.fn>).mockResolvedValue([
      { submission_id: "s1", status: "new", metadata: {}, last_transition_at: "2026-06-15T00:00:00Z" },
      { submission_id: "s2", status: "new", metadata: {}, last_transition_at: "2026-06-15T00:00:00Z" },
      { submission_id: "s3", status: "contacted", metadata: { contact_method: "whatsapp" }, last_transition_at: "2026-06-16T00:00:00Z" },
      { submission_id: "s4", status: "negotiating", metadata: { quoted_value_cents: 100000 }, last_transition_at: "2026-06-16T00:00:00Z" },
      { submission_id: "s5", status: "won", metadata: { closed_value_cents: 80000, booking_confirmed: true }, last_transition_at: "2026-06-17T00:00:00Z" },
      { submission_id: "s6", status: "won", metadata: { closed_value_cents: 120000, booking_confirmed: false }, last_transition_at: "2026-06-17T00:00:00Z" },
      { submission_id: "s7", status: "lost", metadata: { loss_reason: "price" }, last_transition_at: "2026-06-17T00:00:00Z" },
    ])

    const m = await getTripMetrics("t-1")
    expect(m.funnel).toMatchObject({ new: 2, contacted: 1, negotiating: 1, won: 2, lost: 1 })
    expect(m.closedRevenueCents).toBe(200000)
    expect(m.averageTicketCents).toBe(100000)
    expect(m.pipelineQuotedCents).toBe(100000)
    expect(m.bookingConfirmed).toEqual({ confirmed: 1, total: 2 })
    expect(m.topContactMethod).toEqual({ method: "whatsapp", count: 1 })
    expect(m.topLossReason).toEqual({ reason: "price", count: 1 })
  })

  it("handles empty trip gracefully", async () => {
    ;(selectTripCurrentState as ReturnType<typeof vi.fn>).mockResolvedValue([])
    const m = await getTripMetrics("t-empty")
    expect(m.closedRevenueCents).toBe(0)
    expect(m.averageTicketCents).toBeNull()
    expect(m.bookingConfirmed).toBeNull()
    expect(m.topContactMethod).toBeNull()
    expect(m.topLossReason).toBeNull()
  })
})
```

**Step 2: Run the new tests to verify they fail**

```bash
npm --prefix .worktrees/lead-detail-and-metrics run test -- src/domains/leads/services/__tests__/metrics.test.ts
```
Expected: FAIL (getTripMetrics not exported).

**Step 3: Append `getTripMetrics` to the service**

```ts
// Append to src/domains/leads/services/metrics.ts
import { selectFormFieldsByTrip } from "@/domains/trips/repositories/form-fields" // not needed here, see below

// Move this near the top with the other imports if not already:
// import { selectFormFieldsByTrip } from "@/domains/trips/repositories/form-fields" — NOT needed for metrics

export async function getTripMetrics(tripGroupId: string): Promise<TripMetrics> {
  // NOTE: no "use server" inside the closure — see getAgencyMetrics.
  const cached = unstable_cache(
    async () => selectTripCurrentState(tripGroupId),
    [`trip-metrics:${tripGroupId}`],
    { tags: [`metrics:trip:${tripGroupId}`], revalidate: 300 }
  )
  const rows = await cached()

  const funnel: Record<string, number> = {}
  let closedRevenueCents = 0
  const closedValues: number[] = []
  let pipelineQuotedCents = 0
  let bookingConfirmedCount = 0
  let bookingConfirmedTotal = 0
  const contactCounts = new Map<string, number>()
  const lossCounts = new Map<LossReason, number>()

  for (const r of rows) {
    funnel[r.status] = (funnel[r.status] ?? 0) + 1
    if (r.status === "negotiating") {
      pipelineQuotedCents += readNumber(r.metadata, "quoted_value_cents")
    }
    if (r.status === "won") {
      const v = readNumber(r.metadata, "closed_value_cents")
      if (v > 0) closedValues.push(v)
      closedRevenueCents += v
      bookingConfirmedTotal += 1
      if (readBoolean(r.metadata, "booking_confirmed")) bookingConfirmedCount += 1
    }
    if (r.status === "contacted") {
      const m = readString(r.metadata, "contact_method")
      if (m) contactCounts.set(m, (contactCounts.get(m) ?? 0) + 1)
    }
    if (r.status === "lost") {
      const reason = readString(r.metadata, "loss_reason") as LossReason | null
      if (reason) lossCounts.set(reason, (lossCounts.get(reason) ?? 0) + 1)
    }
  }

  const topEntry = <K, V>(m: Map<K, V & { count: number }>) =>
    Array.from(m.entries()).sort((a, b) => b[1].count - a[1].count)[0]

  const topMethodEntry = Array.from(contactCounts.entries()).sort((a, b) => b[1] - a[1])[0]
  const topLossEntry = Array.from(lossCounts.entries()).sort((a, b) => b[1] - a[1])[0]

  return {
    funnel,
    closedRevenueCents,
    averageTicketCents: closedValues.length > 0 ? Math.round(closedValues.reduce((a, b) => a + b, 0) / closedValues.length) : null,
    // closedValues excludes zeros (legacy wins without metadata read as 0).
    // New wins always have closed_value_cents (hard-required schema).
    pipelineQuotedCents,
    bookingConfirmed: bookingConfirmedTotal > 0 ? { confirmed: bookingConfirmedCount, total: bookingConfirmedTotal } : null,
    topContactMethod: topMethodEntry ? { method: topMethodEntry[0], count: topMethodEntry[1] } : null,
    topLossReason: topLossEntry ? { reason: topLossEntry[0], count: topLossEntry[1] } : null,
  }
}
```

Note: the `topEntry` helper above is dead code (the sort is done inline) — remove it. Keep this implementation tight.

**Step 4: Run the tests**

```bash
npm --prefix .worktrees/lead-detail-and-metrics run test -- src/domains/leads/services/__tests__/metrics.test.ts
```
Expected: PASS.

**Step 5: Commit**

```bash
git -C .worktrees/lead-detail-and-metrics add src/domains/leads/services/metrics.ts src/domains/leads/services/__tests__/metrics.test.ts
git -C .worktrees/lead-detail-and-metrics commit -m "feat(leads): getTripMetrics service with funnel and aggregates"
```

---

# Phase 6 — Drawer Refinement

## Task 6.1: Add `CopyButton` primitive

**Files:**
- Create: `src/components/ui/copy-button.tsx`
- Create: `src/components/ui/__tests__/copy-button.test.tsx`

**Step 1: Write the failing test**

```tsx
// src/components/ui/__tests__/copy-button.test.tsx
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, it, expect, vi } from "vitest"

const writeText = vi.fn().mockResolvedValue(undefined)
Object.assign(navigator, { clipboard: { writeText } })

vi.mock("@/components/ui/button", () => ({ Button: (props: any) => <button {...props} /> }))
vi.mock("sonner", () => ({ toast: { success: vi.fn() } }))

import { CopyButton } from "../copy-button"

describe("CopyButton", () => {
  it("copies the value to clipboard and shows a success toast", async () => {
    const user = userEvent.setup()
    render(<CopyButton value="(34) 99795-5422" label="Copiar telefone" />)
    await user.click(screen.getByRole("button", { name: /copiar telefone/i }))
    expect(writeText).toHaveBeenCalledWith("(34) 99795-5422")
  })
})
```

**Step 2: Run the test to verify it fails**

```bash
npm --prefix .worktrees/lead-detail-and-metrics run test -- src/components/ui/__tests__/copy-button.test.tsx
```
Expected: FAIL.

**Step 3: Implement**

```tsx
// src/components/ui/copy-button.tsx
"use client"
import { Copy } from "lucide-react"
import { toast } from "sonner"
import { Button } from "./button"

interface CopyButtonProps {
  value: string
  label: string
}

export function CopyButton({ value, label }: CopyButtonProps) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className="min-h-11 min-w-11 md:min-h-9 md:min-w-9"
      aria-label={label}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value)
          toast.success("Copiado")
        } catch {
          // clipboard API unavailable — silent fallback
        }
      }}
    >
      <Copy className="size-3.5" />
    </Button>
  )
}
```

**Step 4: Run the test**

```bash
npm --prefix .worktrees/lead-detail-and-metrics run test -- src/components/ui/__tests__/copy-button.test.tsx
```
Expected: PASS.

**Step 5: Commit**

```bash
git -C .worktrees/lead-detail-and-metrics add src/components/ui/copy-button.tsx src/components/ui/__tests__/copy-button.test.tsx
git -C .worktrees/lead-detail-and-metrics commit -m "feat(ui): CopyButton primitive"
```

---

## Task 6.2: Add `MetricCard` primitive

**Files:**
- Create: `src/components/metrics/metric-card.tsx`
- Create: `src/components/metrics/__tests__/metric-card.test.tsx`

**Step 1: Write the failing test**

```tsx
// src/components/metrics/__tests__/metric-card.test.tsx
import { render, screen } from "@testing-library/react"
import { describe, it, expect } from "vitest"
import { MetricCard } from "../metric-card"

describe("MetricCard", () => {
  it("renders label, value, and helper", () => {
    render(<MetricCard label="Pipeline" value="R$ 18.400" helper="8 em negociação" />)
    expect(screen.getByText("Pipeline")).toBeInTheDocument()
    expect(screen.getByText("R$ 18.400")).toBeInTheDocument()
    expect(screen.getByText("8 em negociação")).toBeInTheDocument()
  })
})
```

**Step 2: Run the test to verify it fails**

```bash
npm --prefix .worktrees/lead-detail-and-metrics run test -- src/components/metrics/__tests__/metric-card.test.tsx
```
Expected: FAIL.

**Step 3: Implement**

```tsx
// src/components/metrics/metric-card.tsx
interface MetricCardProps {
  label: string
  value: string
  helper?: string
}

export function MetricCard({ label, value, helper }: MetricCardProps) {
  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-2 text-2xl font-semibold tabular-nums text-foreground">{value}</p>
      {helper && <p className="mt-1 text-xs text-muted-foreground">{helper}</p>}
    </div>
  )
}
```

**Step 4: Run the test**

```bash
npm --prefix .worktrees/lead-detail-and-metrics run test -- src/components/metrics/__tests__/metric-card.test.tsx
```
Expected: PASS.

**Step 5: Commit**

```bash
git -C .worktrees/lead-detail-and-metrics add src/components/metrics/metric-card.tsx src/components/metrics/__tests__/metric-card.test.tsx
git -C .worktrees/lead-detail-and-metrics commit -m "feat(ui): MetricCard primitive"
```

---

## Task 6.3: `LossBreakdown` and `FunnelChart` primitives

**Files:**
- Create: `src/components/metrics/loss-breakdown.tsx`
- Create: `src/components/metrics/funnel-chart.tsx`
- Create: `src/components/metrics/__tests__/loss-breakdown.test.tsx`
- Create: `src/components/metrics/__tests__/funnel-chart.test.tsx`

**Step 1: Write tests for `LossBreakdown`**

```tsx
// src/components/metrics/__tests__/loss-breakdown.test.tsx
import { render, screen } from "@testing-library/react"
import { describe, it, expect } from "vitest"
import { LossBreakdown } from "../loss-breakdown"

describe("LossBreakdown", () => {
  it("renders each reason with count, percentage, and bar", () => {
    render(<LossBreakdown breakdown={[
      { reason: "price", count: 4 },
      { reason: "competitor", count: 2 },
    ]} />)
    expect(screen.getByText("Preço")).toBeInTheDocument()
    expect(screen.getByText("Concorrente")).toBeInTheDocument()
    expect(screen.getByText("4")).toBeInTheDocument()
    expect(screen.getByText("67%")).toBeInTheDocument() // 4/6
    expect(screen.getByText("33%")).toBeInTheDocument()
  })

  it("renders empty state when breakdown is empty", () => {
    render(<LossBreakdown breakdown={[]} />)
    expect(screen.getByText(/sem perdas registradas/i)).toBeInTheDocument()
  })
})
```

**Step 2: Write tests for `FunnelChart`**

```tsx
// src/components/metrics/__tests__/funnel-chart.test.tsx
import { render, screen } from "@testing-library/react"
import { describe, it, expect } from "vitest"
import { FunnelChart } from "../funnel-chart"

describe("FunnelChart", () => {
  it("renders each stage with count and bar", () => {
    render(<FunnelChart funnel={{ new: 10, contacted: 6, negotiating: 4, won: 2, lost: 1 }} />)
    expect(screen.getByText("Novo")).toBeInTheDocument()
    expect(screen.getByText("Contactado")).toBeInTheDocument()
    expect(screen.getByText("Em negociação")).toBeInTheDocument()
    expect(screen.getByText("Fechado")).toBeInTheDocument()
    expect(screen.getByText("Perdido")).toBeInTheDocument()
    expect(screen.getByText("10")).toBeInTheDocument()
  })

  it("renders empty state when funnel is all zero", () => {
    render(<FunnelChart funnel={{ new: 0, contacted: 0, negotiating: 0, won: 0, lost: 0 }} />)
    expect(screen.getByText(/sem submissões nesta viagem/i)).toBeInTheDocument()
  })
})
```

**Step 3: Run both tests to verify they fail**

```bash
npm --prefix .worktrees/lead-detail-and-metrics run test -- src/components/metrics/__tests__/loss-breakdown.test.tsx src/components/metrics/__tests__/funnel-chart.test.tsx
```
Expected: FAIL (files don't exist).

**Step 4: Implement `LossBreakdown`**

```tsx
// src/components/metrics/loss-breakdown.tsx
import { lossReasonLabel, type LossReason } from "@/domains/leads"

interface Props {
  breakdown: Array<{ reason: LossReason; count: number }>
}

export function LossBreakdown({ breakdown }: Props) {
  if (breakdown.length === 0) {
    // Inline empty state — EmptyState primitive doesn't exist on main yet.
    return (
      <div className="rounded-lg border border-dashed border-border bg-surface-secondary px-6 py-10 text-center">
        <p className="text-sm font-medium text-foreground">Sem perdas registradas</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Quando você move leads para Perdido com motivo, a distribuição aparece aqui.
        </p>
      </div>
    )
  }
  const total = breakdown.reduce((acc, b) => acc + b.count, 0)
  return (
    <div className="space-y-2.5">
      {breakdown.map((b) => {
        const pct = Math.round((b.count / total) * 100)
        return (
          <div key={b.reason} className="space-y-1">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium text-foreground">{lossReasonLabel(b.reason)}</span>
              <span className="tabular-nums text-muted-foreground">
                {b.count} · {pct}%
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-muted">
              <div className="h-full bg-destructive/30" style={{ width: `${pct}%` }} />
            </div>
          </div>
        )
      })}
    </div>
  )
}
```

**Step 5: Implement `FunnelChart`**

```tsx
// src/components/metrics/funnel-chart.tsx
import { statusLabel, type LeadStage } from "@/domains/leads"

interface Props {
  funnel: Record<string, number>
}

const STAGE_ORDER: LeadStage["key"][] = ["new", "contacted", "negotiating", "won", "lost"]

export function FunnelChart({ funnel }: Props) {
  const max = Math.max(0, ...STAGE_ORDER.map((s) => funnel[s] ?? 0))
  const total = STAGE_ORDER.reduce((acc, s) => acc + (funnel[s] ?? 0), 0)
  if (total === 0) {
    // Inline empty state — EmptyState primitive doesn't exist on main yet.
    return (
      <div className="rounded-lg border border-dashed border-border bg-surface-secondary px-6 py-10 text-center">
        <p className="text-sm font-medium text-foreground">Sem submissões nesta viagem</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Quando o formulário público receber manifestações, a distribuição aparece aqui.
        </p>
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-4 md:flex-row md:items-end md:gap-2">
      {STAGE_ORDER.map((stage, i) => {
        const count = funnel[stage] ?? 0
        const pct = max > 0 ? Math.round((count / max) * 100) : 0
        return (
          <div key={stage} className="flex flex-1 flex-col gap-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground">{statusLabel(stage)}</span>
              <span className="text-sm font-semibold tabular-nums text-foreground">{count}</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-muted">
              <div className="h-full bg-primary" style={{ width: `${pct}%` }} />
            </div>
          </div>
        )
      })}
    </div>
  )
}
```

**Step 6: Run the tests**

```bash
npm --prefix .worktrees/lead-detail-and-metrics run test -- src/components/metrics/__tests__/loss-breakdown.test.tsx src/components/metrics/__tests__/funnel-chart.test.tsx
```
Expected: PASS.

**Step 7: Commit**

```bash
git -C .worktrees/lead-detail-and-metrics add src/components/metrics/loss-breakdown.tsx src/components/metrics/funnel-chart.tsx src/components/metrics/__tests__/
git -C .worktrees/lead-detail-and-metrics commit -m "feat(ui): LossBreakdown and FunnelChart primitives"
```

---

## Task 6.4: Submissions drawer — refactor sections and fix UUID bug

This is the big one. The current drawer at `src/components/trips/submissions-drawer.tsx:122` shows `k.slice(0, 8)` as the custom field label. We rewrite the drawer to:

- Use `Button` (shadcn) for status pills, not raw `<button>`.
- Use `Panel` shape for sections.
- Resolve `custom_field_values` keys via the new `formFields` returned by the API.
- Add `CopyButton` next to email and phone.
- Change WhatsApp from `outline` to `default` (yellow) — primary CTA.
- Show a hero block (name + status + submitted_at).
- Hide the entire status section if the user can't see it (we keep it visible; the inline expansion lives there).

**Files:**
- Modify: `src/components/trips/submissions-drawer.tsx`
- Modify: `src/components/trips/__tests__/submissions-drawer.test.tsx` (extend existing test or add new one)
- Create: `src/components/trips/__tests__/submissions-drawer.a11y.test.tsx`

**Step 1: Write the failing test**

```tsx
// Append to / extend src/components/trips/__tests__/submissions-drawer.test.tsx
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { SubmissionsDrawer } from "../submissions-drawer"

const baseSubmission = {
  id: "s-1",
  trip_group_id: "t-1",
  traveler_id: "tr-1",
  status: "new",
  party_size: 2,
  notes: null,
  custom_field_values: { "f-uuid-1": "valor livre" },
  submitted_at: "2026-06-15T19:14:00Z",
  created_at: "2026-06-15T19:14:00Z",
  updated_at: "2026-06-15T19:14:00Z",
  travelers: { id: "tr-1", full_name: "Felipe", email: "f@x.com", phone: "(34) 99795-5422" },
}

beforeEach(() => {
  global.fetch = vi.fn(() =>
    Promise.resolve({
      ok: true,
      json: () => Promise.resolve({
        submission: baseSubmission,
        others: [],
        history: [],
        formFields: [{ id: "f-uuid-1", label: "Restrição alimentar", type: "short_text", options: null }],
      }),
    })
  ) as any
})

it("renders custom field with the field label, not a UUID", async () => {
  render(<SubmissionsDrawer tripId="t-1" submissionId="s-1" onClose={() => {}} />)
  await waitFor(() => {
    expect(screen.getByText("Restrição alimentar")).toBeInTheDocument()
  })
  expect(screen.queryByText(/f-uuid-…/i)).not.toBeInTheDocument()
})
```

**Step 2: Run the test to verify it fails**

```bash
npm --prefix .worktrees/lead-detail-and-metrics run test -- src/components/trips/__tests__/submissions-drawer.test.tsx
```
Expected: FAIL.

**Step 3: Rewrite the drawer**

The new `src/components/trips/submissions-drawer.tsx`:

```tsx
"use client"
import { useEffect, useMemo, useState } from "react"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { CopyButton } from "@/components/ui/copy-button"
import { ExternalLink, MessageCircle } from "lucide-react"
import {
  LEAD_STAGES, statusLabel, contactMethodLabel, lossReasonLabel, type SubmissionWithTraveler,
} from "@/domains/leads"
import { updateSubmissionStatusAction } from "@/domains/leads/actions"
import { formatDateTime } from "@/lib/format"
import { StatusExpansionForm } from "./status-expansion-form"

interface OtherSubmission { id: string; trip_group_id: string; status: string; submitted_at: string; trip_groups: { name: string; slug: string; agency_id: string } }
interface StatusHistoryRow { id: string; from_status: string | null; to_status: string; changed_at: string; changed_by_user_id: string | null; metadata: Record<string, unknown> | null }
interface FormFieldRef { id: string; label: string; type: string; options: Array<{ value: string; label: string }> | null }

interface Props { tripId: string; submissionId: string | null; onClose: () => void }

function whatsappLink(phone: string, name: string) {
  const digits = phone.replace(/\D/g, "")
  return `https://wa.me/55${digits}?text=${encodeURIComponent(`Oi ${name.split(" ")[0]}, tudo bem?`)}`
}

export function SubmissionsDrawer({ submissionId, onClose }: Props) {
  const [submission, setSubmission] = useState<SubmissionWithTraveler | null>(null)
  const [others, setOthers] = useState<OtherSubmission[]>([])
  const [history, setHistory] = useState<StatusHistoryRow[]>([])
  const [formFields, setFormFields] = useState<FormFieldRef[]>([])
  const [expandedStatus, setExpandedStatus] = useState<string | null>(null)

  useEffect(() => {
    if (!submissionId) return
    let cancelled = false
    setSubmission(null); setOthers([]); setHistory([]); setFormFields([]); setExpandedStatus(null)
    fetch(`/api/submissions/${submissionId}`)
      .then((r) => r.ok ? r.json() : Promise.reject(r))
      .then((data: { submission: SubmissionWithTraveler; others: OtherSubmission[]; history: StatusHistoryRow[]; formFields: FormFieldRef[] }) => {
        if (cancelled) return
        setSubmission(data.submission)
        setOthers(data.others)
        setHistory(data.history)
        setFormFields(data.formFields)
      })
      .catch(() => { /* swallow */ })
    return () => { cancelled = true }
  }, [submissionId])

  const fieldLabelById = useMemo(() => {
    const m = new Map<string, FormFieldRef>()
    for (const f of formFields) m.set(f.id, f)
    return m
  }, [formFields])

  const open = !!submissionId
  const loading = open && !submission

  async function handleStatusClick(target: string) {
    if (!submission) return
    if (target === submission.status) return
    if (target === "new") {
      const fd = new FormData()
      fd.set("toStatus", target)
      await updateSubmissionStatusAction(submission.id, fd)
      setExpandedStatus(null)
      // Re-fetch the drawer
      const res = await fetch(`/api/submissions/${submission.id}`)
      if (res.ok) {
        const data = await res.json()
        setSubmission(data.submission)
        setHistory(data.history)
      }
      return
    }
    setExpandedStatus(target)
  }

  async function handleStatusSave(target: string, metadata: Record<string, unknown>) {
    if (!submission) return
    const fd = new FormData()
    fd.set("toStatus", target)
    fd.set("metadata", JSON.stringify(metadata))
    await updateSubmissionStatusAction(submission.id, fd)
    setExpandedStatus(null)
    const res = await fetch(`/api/submissions/${submission.id}`)
    if (res.ok) {
      const data = await res.json()
      setSubmission(data.submission)
      setHistory(data.history)
    }
  }

  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>Detalhes do lead</SheetTitle>
        </SheetHeader>
        {loading && <p className="mt-4 text-sm text-muted-foreground">Carregando…</p>}
        {submission && (
          <div className="mt-4 space-y-6">
            {/* Hero */}
            <section>
              <h2 className="text-2xl font-semibold tracking-tight">{submission.travelers.full_name}</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Status: <span className="font-medium text-foreground">{statusLabel(submission.status)}</span> · manifestou em {formatDateTime(submission.submitted_at)}
              </p>
              <div className="mt-3">
                <Button
                  render={<a href={whatsappLink(submission.travelers.phone, submission.travelers.full_name)} target="_blank" rel="noreferrer" />}
                  size="default"
                >
                  <MessageCircle className="size-4" /> Abrir conversa no WhatsApp
                </Button>
              </div>
            </section>

            {/* Contato */}
            <section className="space-y-2 rounded-xl border border-border-subtle bg-card p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Contato</h3>
              <Row label="Nome" value={submission.travelers.full_name} copyLabel="Copiar nome" />
              <Row label="E-mail" value={submission.travelers.email} copyLabel="Copiar e-mail" />
              <Row label="Telefone" value={submission.travelers.phone} copyLabel="Copiar telefone" />
            </section>

            {/* Viagem */}
            <section className="space-y-2 rounded-xl border border-border-subtle bg-card p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Viagem</h3>
              <p className="text-sm">{submission.party_size} pessoa{submission.party_size === 1 ? "" : "s"}</p>
              {submission.notes && <p className="text-xs text-muted-foreground">{submission.notes}</p>}
            </section>

            {/* Respostas do formulário */}
            {Object.keys(submission.custom_field_values ?? {}).length > 0 && (
              <section className="space-y-2 rounded-xl border border-border-subtle bg-card p-4">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Respostas do formulário</h3>
                <dl className="space-y-1.5 text-sm">
                  {Object.entries(submission.custom_field_values).map(([id, raw]) => {
                    const field = fieldLabelById.get(id)
                    const label = field?.label ?? "Campo"
                    let display: string
                    if (field && (field.type === "single_choice" || field.type === "multi_choice") && field.options) {
                      const optMap = new Map(field.options.map((o) => [o.value, o.label]))
                      display = Array.isArray(raw) ? raw.map((v) => optMap.get(String(v)) ?? String(v)).join(", ") : (optMap.get(String(raw)) ?? String(raw))
                    } else {
                      display = Array.isArray(raw) ? raw.join(", ") : (raw == null ? "—" : String(raw))
                    }
                    return (
                      <div key={id} className="flex justify-between gap-2 border-b border-border-subtle pb-1.5 last:border-0">
                        <dt className="text-muted-foreground">{label}</dt>
                        <dd className="font-medium text-foreground">{display}</dd>
                      </div>
                    )
                  })}
                </dl>
              </section>
            )}

            {/* Mudar status */}
            <section className="space-y-2 rounded-xl border border-border-subtle bg-card p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Mudar status</h3>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Mudar status do lead">
                {LEAD_STAGES.map((s) => {
                  const isCurrent = s.key === submission.status
                  return (
                    <Button
                      key={s.key}
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => handleStatusClick(s.key)}
                      disabled={isCurrent}
                      aria-pressed={isCurrent}
                      className={isCurrent ? "border-primary bg-primary/10 font-medium text-primary" : undefined}
                    >
                      {s.label}
                    </Button>
                  )
                })}
              </div>
              {expandedStatus && expandedStatus !== "new" && (
                <div className="mt-3" aria-live="polite">
                  <StatusExpansionForm
                    targetStatus={expandedStatus}
                    onCancel={() => setExpandedStatus(null)}
                    onSave={(metadata) => handleStatusSave(expandedStatus, metadata)}
                  />
                </div>
              )}
            </section>

            {/* Histórico */}
            {history.length > 0 && (
              <section className="space-y-2 rounded-xl border border-border-subtle bg-card p-4">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Histórico</h3>
                <ol className="space-y-2 text-sm">
                  {history.map((h) => (
                    <li key={h.id} className="flex flex-col gap-0.5 border-l-2 border-border-subtle pl-3">
                      <span className="text-foreground">
                        {h.from_status ? statusLabel(h.from_status) : "(início)"} → {statusLabel(h.to_status)}
                      </span>
                      <span className="text-xs text-muted-foreground">{formatDateTime(h.changed_at)}</span>
                      {h.metadata && <HistoryChips metadata={h.metadata} />}
                    </li>
                  ))}
                </ol>
              </section>
            )}

            {/* Outras viagens */}
            {others.length > 0 && (
              <section className="space-y-2 rounded-xl border border-border-subtle bg-card p-4">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Outras viagens</h3>
                <ul className="space-y-1.5">
                  {others.map((o) => (
                    <li key={o.id}>
                      <a href={`/trips/${o.trip_group_id}/submissions`} className="flex items-center justify-between rounded-md border border-border bg-background p-2.5 text-sm transition-colors hover:bg-muted/50">
                        <div>
                          <p className="font-medium">{o.trip_groups.name}</p>
                          <p className="text-xs text-muted-foreground">{formatDateTime(o.submitted_at)}</p>
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          {statusLabel(o.status)} <ExternalLink className="size-3" />
                        </div>
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}

function Row({ label, value, copyLabel }: { label: string; value: string; copyLabel: string }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <div>
        <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
        <p className="text-sm font-medium">{value}</p>
      </div>
      <CopyButton value={value} label={copyLabel} />
    </div>
  )
}

function HistoryChips({ metadata }: { metadata: Record<string, unknown> }) {
  const chips: string[] = []
  const cm = metadata.contact_method
  if (typeof cm === "string" && (cm === "whatsapp" || cm === "phone" || cm === "email" || cm === "in_person")) {
    chips.push(contactMethodLabel(cm))
  }
  if (typeof metadata.quoted_value_cents === "number") chips.push(`R$ ${(metadata.quoted_value_cents / 100).toFixed(0)}`)
  if (typeof metadata.closed_value_cents === "number") {
    const confirmed = metadata.booking_confirmed === true
    chips.push(`R$ ${(metadata.closed_value_cents / 100).toFixed(0)} · ${confirmed ? "reserva confirmada" : "sem reserva"}`)
  }
  if (typeof metadata.loss_reason === "string" && metadata.loss_reason in { price: 1, date: 1, competitor: 1, no_response: 1, other: 1 }) {
    chips.push(`Perdido · ${lossReasonLabel(metadata.loss_reason as any)}`)
  }
  if (typeof metadata.notes === "string" && metadata.notes.length > 0) chips.push(metadata.notes.slice(0, 80) + (metadata.notes.length > 80 ? "…" : ""))
  if (chips.length === 0) return null
  return (
    <div className="mt-1 flex flex-wrap gap-1.5">
      {chips.map((c, i) => (
        <span key={i} className="rounded-md bg-muted px-1.5 py-0.5 text-[11px] text-foreground">{c}</span>
      ))}
    </div>
  )
}
```

The new file also references `StatusExpansionForm`, defined in the next task.

**Step 4: Run the test**

```bash
npm --prefix .worktrees/lead-detail-and-metrics run test -- src/components/trips/__tests__/submissions-drawer.test.tsx
```
Expected: PASS (the UUID is no longer rendered; the label from `formFields` is).

**Step 5: Commit (split the test commit if needed)**

```bash
git -C .worktrees/lead-detail-and-metrics add src/components/trips/submissions-drawer.tsx src/components/trips/__tests__/submissions-drawer.test.tsx
git -C .worktrees/lead-detail-and-metrics commit -m "feat(ui): submissions drawer refactor with custom field labels and Panel sections"
```

---

## Task 6.5: `StatusExpansionForm` component

The form that appears when the user picks a status that has extras.

**Files:**
- Create: `src/components/trips/status-expansion-form.tsx`
- Create: `src/components/trips/__tests__/status-expansion-form.test.tsx`

**Step 1: Write the failing test**

```tsx
// src/components/trips/__tests__/status-expansion-form.test.tsx
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, it, expect, vi } from "vitest"
import { StatusExpansionForm } from "../status-expansion-form"

describe("StatusExpansionForm", () => {
  it("renders the target status label and the right fields for 'won'", () => {
    render(<StatusExpansionForm targetStatus="won" onCancel={() => {}} onSave={() => {}} />)
    expect(screen.getByText(/mudando para.*fechado/i)).toBeInTheDocument()
    expect(screen.getByText(/valor fechado/i)).toBeInTheDocument()
    expect(screen.getByText(/reserva confirmada/i)).toBeInTheDocument()
    expect(screen.getByText(/notas/i)).toBeInTheDocument()
  })

  it("renders the right fields for 'lost'", () => {
    render(<StatusExpansionForm targetStatus="lost" onCancel={() => {}} onSave={() => {}} />)
    expect(screen.getByText(/motivo da perda/i)).toBeInTheDocument()
  })

  it("blocks save for 'lost' without loss_reason", async () => {
    const onSave = vi.fn()
    const user = userEvent.setup()
    render(<StatusExpansionForm targetStatus="lost" onCancel={() => {}} onSave={onSave} />)
    await user.click(screen.getByRole("button", { name: /salvar/i }))
    expect(onSave).not.toHaveBeenCalled()
    expect(screen.getByText(/selecione um motivo/i)).toBeInTheDocument()
  })

  it("calls onSave with parsed metadata when required fields are filled", async () => {
    const onSave = vi.fn()
    const user = userEvent.setup()
    render(<StatusExpansionForm targetStatus="lost" onCancel={() => {}} onSave={onSave} />)
    await user.selectOptions(screen.getByLabelText(/motivo da perda/i), "price")
    await user.click(screen.getByRole("button", { name: /salvar/i }))
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ loss_reason: "price" }))
  })

  it("calls onCancel when Cancelar is clicked", async () => {
    const onCancel = vi.fn()
    const user = userEvent.setup()
    render(<StatusExpansionForm targetStatus="won" onCancel={onCancel} onSave={() => {}} />)
    await user.click(screen.getByRole("button", { name: /cancelar/i }))
    expect(onCancel).toHaveBeenCalled()
  })
})
```

**Step 2: Run the test to verify it fails**

```bash
npm --prefix .worktrees/lead-detail-and-metrics run test -- src/components/trips/__tests__/status-expansion-form.test.tsx
```
Expected: FAIL.

**Step 3: Implement**

```tsx
// src/components/trips/status-expansion-form.tsx
"use client"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { CurrencyInput } from "@/components/ui/currency-input"
import { statusLabel } from "@/domains/leads"

interface Props {
  targetStatus: string
  onCancel: () => void
  onSave: (metadata: Record<string, unknown>) => void | Promise<void>
}

const LOSS_REASONS = [
  { value: "price", label: "Preço" },
  { value: "date", label: "Data" },
  { value: "competitor", label: "Concorrente" },
  { value: "no_response", label: "Sem resposta" },
  { value: "other", label: "Outro" },
] as const

const CONTACT_METHODS = [
  { value: "whatsapp", label: "WhatsApp" },
  { value: "phone", label: "Telefone" },
  { value: "email", label: "E-mail" },
  { value: "in_person", label: "Pessoalmente" },
] as const

export function StatusExpansionForm({ targetStatus, onCancel, onSave }: Props) {
  const [submitting, setSubmitting] = useState(false)
  const [contactMethod, setContactMethod] = useState("")
  const [quotedValueCents, setQuotedValueCents] = useState<number | null>(null)
  const [closedValueCents, setClosedValueCents] = useState<number | null>(null)
  const [bookingConfirmed, setBookingConfirmed] = useState(false)
  const [lossReason, setLossReason] = useState("")
  const [notes, setNotes] = useState("")
  const [touched, setTouched] = useState(false)

  // won.closed_value_cents and lost.loss_reason are REQUIRED (hard schema).
  const requiredMissing =
    (targetStatus === "won" && (closedValueCents === null || closedValueCents < 0)) ||
    (targetStatus === "lost" && !lossReason)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setTouched(true)
    if (requiredMissing) return // block save — validation message shows
    setSubmitting(true)
    const metadata: Record<string, unknown> = {}
    if (contactMethod) metadata.contact_method = contactMethod
    if (quotedValueCents !== null) metadata.quoted_value_cents = quotedValueCents
    if (closedValueCents !== null) metadata.closed_value_cents = closedValueCents
    if (targetStatus === "won") metadata.booking_confirmed = bookingConfirmed
    if (lossReason) metadata.loss_reason = lossReason
    if (notes.trim()) metadata.notes = notes.trim()
    try {
      await onSave(metadata)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 rounded-xl border border-border bg-background p-4">
      <p className="text-sm font-semibold">Mudando para: {statusLabel(targetStatus)}</p>

      {targetStatus === "contacted" && (
        <Field label="Como você contatou?" htmlFor="cm">
          <select id="cm" className="h-10 w-full rounded-lg border border-input bg-card px-3 text-sm" value={contactMethod} onChange={(e) => setContactMethod(e.target.value)}>
            <option value="">—</option>
            {CONTACT_METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
          </select>
        </Field>
      )}

      {targetStatus === "negotiating" && (
        <Field label="Valor orçado" htmlFor="qv">
          <CurrencyInput valueCents={quotedValueCents} onChange={setQuotedValueCents} />
        </Field>
      )}

      {targetStatus === "won" && (
        <>
          <Field label="Valor fechado" htmlFor="cv" required>
            <CurrencyInput valueCents={closedValueCents} onChange={setClosedValueCents} />
          </Field>
          {touched && (closedValueCents === null || closedValueCents < 0) && (
            <p className="text-xs text-destructive">Informe o valor fechado para registrar a receita.</p>
          )}
          <div className="flex items-center gap-2">
            <input id="bc" type="checkbox" className="size-4 rounded border-input" checked={bookingConfirmed} onChange={(e) => setBookingConfirmed(e.target.checked)} />
            <label htmlFor="bc" className="text-sm">Reserva confirmada</label>
          </div>
        </>
      )}

      {targetStatus === "lost" && (
        <Field label="Motivo da perda" htmlFor="lr" required>
          <select id="lr" className="h-10 w-full rounded-lg border border-input bg-card px-3 text-sm" value={lossReason} onChange={(e) => setLossReason(e.target.value)}>
            <option value="">—</option>
            {LOSS_REASONS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
          </select>
        </Field>
      )}
      {targetStatus === "lost" && touched && !lossReason && (
        <p className="text-xs text-destructive">Selecione um motivo para registrar a perda.</p>
      )}

      <Field label="Notas (opcional)" htmlFor="nt">
        <textarea id="nt" rows={3} maxLength={2000} className="w-full rounded-lg border border-input bg-card p-3 text-sm" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </Field>

      <div className="flex items-center justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel} disabled={submitting}>Cancelar</Button>
        <Button type="submit" disabled={submitting || requiredMissing}>{submitting ? "Salvando…" : "Salvar"}</Button>
      </div>
    </form>
  )
}

function Field({ label, htmlFor, required, children }: { label: string; htmlFor: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="block text-xs font-medium text-foreground">
        {label} {required && <span className="text-destructive">*</span>}
      </label>
      <div className="mt-1">{children}</div>
    </div>
  )
}
```

**Note for implementer:** check the `CurrencyInput` API at `src/components/ui/currency-input.tsx` — the prop names (`valueCents` / `onChange`) are a guess. Align with the actual API before implementing.

**Step 4: Run the tests**

```bash
npm --prefix .worktrees/lead-detail-and-metrics run test -- src/components/trips/__tests__/status-expansion-form.test.tsx
```
Expected: PASS.

**Step 5: Commit**

```bash
git -C .worktrees/lead-detail-and-metrics add src/components/trips/status-expansion-form.tsx src/components/trips/__tests__/status-expansion-form.test.tsx
git -C .worktrees/lead-detail-and-metrics commit -m "feat(ui): StatusExpansionForm with per-status fields"
```

---

## Task 6.6: Drawer a11y test

**Files:**
- Create: `src/components/trips/__tests__/submissions-drawer.a11y.test.tsx`

**Step 1: Write the test**

```tsx
import { render, waitFor, screen } from "@testing-library/react"
import { axe, toHaveNoViolations } from "jest-axe"
import { describe, it, expect, vi } from "vitest"
import { SubmissionsDrawer } from "../submissions-drawer"

expect.extend(toHaveNoViolations)

const baseSubmission = {
  id: "s-1", trip_group_id: "t-1", traveler_id: "tr-1", status: "new",
  party_size: 1, notes: null, custom_field_values: {}, submitted_at: "2026-06-15T19:14:00Z",
  created_at: "2026-06-15T19:14:00Z", updated_at: "2026-06-15T19:14:00Z",
  travelers: { id: "tr-1", full_name: "Felipe", email: "f@x.com", phone: "(34) 99795-5422" },
}

beforeEach(() => {
  global.fetch = vi.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve({ submission: baseSubmission, others: [], history: [], formFields: [] }) })) as any
})

describe("SubmissionsDrawer a11y", () => {
  it("has no axe violations in the open state", async () => {
    const { container } = render(<SubmissionsDrawer tripId="t-1" submissionId="s-1" onClose={() => {}} />)
    await waitFor(() => screen.getByText("Felipe"))
    const results = await axe(container)
    expect(results).toHaveNoViolations()
  })
})
```

**Step 2: Run the test**

```bash
npm --prefix .worktrees/lead-detail-and-metrics run test -- src/components/trips/__tests__/submissions-drawer.a11y.test.tsx
```
Expected: PASS (the drawer is already accessible after Task 6.4's rewrite; fix any violations found).

**Step 3: Commit**

```bash
git -C .worktrees/lead-detail-and-metrics add src/components/trips/__tests__/submissions-drawer.a11y.test.tsx
git -C .worktrees/lead-detail-and-metrics commit -m "test(drawer): a11y regression test for submissions drawer"
```

---

# Phase 7 — Dashboard Integration

The existing dashboard at `src/app/(app)/dashboard/page.tsx` uses `loadDashboardData` from `@/domains/trips/services/dashboard`. We extend it with the new metadata-derived fields and add new sections.

## Task 7.1: Extend `loadDashboardData` with metadata-derived metrics

**Files:**
- Modify: `src/domains/trips/services/dashboard.ts`
- Modify: `src/domains/trips/services/__tests__/dashboard.test.ts` (extend if exists, otherwise create)

**Step 1: Check if a test exists**

```bash
ls .worktrees/lead-detail-and-metrics/src/domains/trips/services/__tests__/
```

If `dashboard.test.ts` exists, add a new test for the metadata-derived path. If not, create it.

**Step 2: Write the failing test (if creating new)**

```ts
// src/domains/trips/services/__tests__/dashboard.test.ts
import { describe, it, expect, vi } from "vitest"

const mockSelectAgencyCurrentState = vi.fn()
vi.mock("@/domains/leads/repositories/current-state", () => ({
  selectAgencyCurrentState: mockSelectAgencyCurrentState,
  selectTripCurrentState: vi.fn(),
}))

const { loadDashboardData } = await import("../dashboard")

describe("loadDashboardData — metadata-derived revenue", () => {
  it("uses metadata->>closed_value_cents for monthly revenue when available", async () => {
    mockSelectAgencyCurrentState.mockResolvedValue([
      { submission_id: "s1", trip_group_id: "t1", agency_id: "a1", status: "won", metadata: { closed_value_cents: 250000 }, last_transition_at: "2026-06-15T00:00:00Z" },
      { submission_id: "s2", trip_group_id: "t1", agency_id: "a1", status: "won", metadata: {}, last_transition_at: "2026-06-16T00:00:00Z" },
    ])
    const data = await loadDashboardData(() => new Date("2026-06-30T00:00:00Z"))
    // The first submission's closed_value_cents (R$ 2.500) should be counted.
    // The second has no metadata and falls back to price * party_size (which is 0 in this test).
    expect(data.metrics.monthlyRevenueCents).toBe(250000)
  })
})
```

**Step 3: Run the test to verify it fails**

```bash
npm --prefix .worktrees/lead-detail-and-metrics run test -- src/domains/trips/services/__tests__/dashboard.test.ts
```
Expected: FAIL (the existing function uses `trip.price_per_person_cents × party_size` and doesn't read metadata).

**Step 4: Modify `loadDashboardData`**

The function already has a `for` loop at line ~101. Inside the loop, the existing code checks `if (status === "closed" || status === "won")` — the `"closed"` branch is dead code (submissions only have `won`, not `closed`; `closed` is a `trip_groups.status` value). Clean this up to `if (status === "won")` and change the monthly revenue calculation to **prefer the metadata when present**:

```ts
// Inside the existing for loop in loadDashboardData, replace the monthly revenue block:
if (sub.submitted_at && sub.submitted_at >= monthStart) {
  const metadataRevenue = (sub as unknown as { metadata?: { closed_value_cents?: number } }).metadata?.closed_value_cents
  let addCents = 0
  if (typeof metadataRevenue === "number" && metadataRevenue > 0) {
    addCents = metadataRevenue
  } else {
    const priceCents = tripPriceById.get(tripId) ?? 0
    addCents = partySize * priceCents
  }
  if (addCents > 0) {
    monthlyRevenueCentsByTrip.set(tripId, (monthlyRevenueCentsByTrip.get(tripId) ?? 0) + addCents)
  }
}
```

This requires `loadDashboardData` to join the metadata from `submission_current_state`. The cleanest way is to call `selectAgencyCurrentState(agencyId)` in addition to the existing query and bucket rows by `submission_id`, then look up the metadata per submission in the loop. The implementer can either:

(a) Add a `Map<submission_id, metadata>` from `selectAgencyCurrentState` and look it up in the loop, OR
(b) Replace the existing `select("status, party_size, submitted_at")` query with one that also fetches `metadata` via the view.

Option (b) is cleaner but requires the existing query to switch to `from("submission_current_state")` instead of `from("trip_submissions")`. The implementer should pick the path with fewer ripples.

**Step 5: Add the new fields to `DashboardMetrics`**

Extend the interface at the top of `dashboard.ts`:

```ts
export interface DashboardMetrics {
  newLeads: number
  pendingFollowUps: number
  closedClients: number
  monthlyRevenueCents: number
  pipelineCount: number
  conversionRatePercent: number
  pipelineValueCents: number          // NEW
  lossBreakdown: Array<{ reason: string; count: number }>  // NEW
}
```

And compute them at the end of `loadDashboardData`:

```ts
// After the existing return computation:
const { getAgencyMetrics } = await import("@/domains/leads/services/metrics")
const advanced = await getAgencyMetrics(agencyId)
return {
  // ...existing fields
  metrics: {
    // ...existing fields
    pipelineValueCents: advanced.pipelineValueCents,
    lossBreakdown: advanced.lossBreakdown.map((b) => ({ reason: b.reason, count: b.count })),
  },
}
```

(Note: the import must be at the top of the file, not inline. The implementer should hoist the import.)

**Step 6: Update `emptyDashboard()` to include the new fields (zeros).**

**Step 7: Run the test**

```bash
npm --prefix .worktrees/lead-detail-and-metrics run test -- src/domains/trips/services/__tests__/dashboard.test.ts
```
Expected: PASS.

**Step 8: Commit**

```bash
git -C .worktrees/lead-detail-and-metrics add src/domains/trips/services/dashboard.ts src/domains/trips/services/__tests__/dashboard.test.ts
git -C .worktrees/lead-detail-and-metrics commit -m "feat(dashboard): prefer metadata-derived revenue + add pipeline value and loss breakdown"
```

---

## Task 7.2: Add new metric cards and loss breakdown to the dashboard

**Files:**
- Create: `src/components/dashboard/advanced-metrics.tsx`
- Create: `src/components/dashboard/__tests__/advanced-metrics.test.tsx`
- Modify: `src/app/(app)/dashboard/page.tsx` (insert the new section)

**Step 1: Write the failing test**

```tsx
// src/components/dashboard/__tests__/advanced-metrics.test.tsx
import { render, screen } from "@testing-library/react"
import { describe, it, expect } from "vitest"
import { AdvancedMetrics } from "../advanced-metrics"

describe("AdvancedMetrics", () => {
  it("renders three metric cards and a loss breakdown", () => {
    render(<AdvancedMetrics pipelineValueCents={150000} revenueLast30dCents={80000} conversionRate={0.31} lossBreakdown={[{ reason: "price", count: 4 }]} />)
    expect(screen.getByText("Pipeline")).toBeInTheDocument()
    expect(screen.getByText("R$ 1.500")).toBeInTheDocument()
    expect(screen.getByText("Receita")).toBeInTheDocument()
    expect(screen.getByText("R$ 800")).toBeInTheDocument()
    expect(screen.getByText("Conversão")).toBeInTheDocument()
    expect(screen.getByText("31%")).toBeInTheDocument()
    expect(screen.getByText("Perdas")).toBeInTheDocument()
    expect(screen.getByText("Preço")).toBeInTheDocument()
  })
})
```

**Step 2: Run the test to verify it fails**

```bash
npm --prefix .worktrees/lead-detail-and-metrics run test -- src/components/dashboard/__tests__/advanced-metrics.test.tsx
```
Expected: FAIL.

**Step 3: Implement**

```tsx
// src/components/dashboard/advanced-metrics.tsx
import { Panel } from "@/components/ui/panel"
import { MetricCard } from "@/components/metrics/metric-card"
import { LossBreakdown } from "@/components/metrics/loss-breakdown"
import { formatCurrency } from "@/lib/format"
import type { LossReason } from "@/domains/leads"

interface Props {
  pipelineValueCents: number
  revenueLast30dCents: number
  conversionRate: number | null
  lossBreakdown: Array<{ reason: LossReason; count: number }>
}

function brl(cents: number) { return formatCurrency(cents / 100) }

export function AdvancedMetrics({ pipelineValueCents, revenueLast30dCents, conversionRate, lossBreakdown }: Props) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <MetricCard
          label="Pipeline"
          value={brl(pipelineValueCents)}
          helper={pipelineValueCents === 0 ? "Nenhuma negociação aberta" : "Em negociação"}
        />
        <MetricCard
          label="Receita"
          value={brl(revenueLast30dCents)}
          helper={revenueLast30dCents === 0 ? "Nenhuma venda confirmada" : "Últimos 30 dias"}
        />
        <MetricCard
          label="Conversão"
          value={conversionRate === null ? "—" : `${Math.round(conversionRate * 100)}%`}
          helper={conversionRate === null ? "Sem leads no período" : "won / total"}
        />
      </div>
      <Panel title="Perdas">
        <LossBreakdown breakdown={lossBreakdown} />
      </Panel>
    </div>
  )
}
```

If `Panel` doesn't accept a `description` prop, the implementer should add it (one-line prop extension) or just use `title` only. Check the existing `Panel` API in `src/components/ui/panel.tsx` first.

**Step 4: Wire it into the dashboard page**

Modify `src/app/(app)/dashboard/page.tsx` to render the new section between the date/CTA row and `MetricCards`:

```tsx
import { AdvancedMetrics } from "@/components/dashboard/advanced-metrics"

// Inside DashboardPage, between the date/CTA div and <MetricCards>:
const { trips, metrics } = await loadDashboardData()

return (
  <div className="space-y-6 md:space-y-7">
    {/* existing date + CTA row */}

    <MetricCards metrics={metrics} />

    <AdvancedMetrics
      pipelineValueCents={metrics.pipelineValueCents}
      revenueLast30dCents={metrics.monthlyRevenueCents}  // reuse the field — it now prefers metadata
      conversionRate={metrics.conversionRatePercent ? metrics.conversionRatePercent / 100 : null}
      lossBreakdown={metrics.lossBreakdown}
    />

    {/* existing GroupsTable + Pipeline + PaymentsTable */}
  </div>
)
```

**Step 5: Run the test**

```bash
npm --prefix .worktrees/lead-detail-and-metrics run test -- src/components/dashboard/__tests__/advanced-metrics.test.tsx
```
Expected: PASS.

**Step 6: Commit**

```bash
git -C .worktrees/lead-detail-and-metrics add src/components/dashboard/advanced-metrics.tsx src/components/dashboard/__tests__/advanced-metrics.test.tsx src/app/(app)/dashboard/page.tsx
git -C .worktrees/lead-detail-and-metrics commit -m "feat(dashboard): advanced metrics section (pipeline, revenue, conversion, loss breakdown)"
```

---

## Task 7.3: Remove the duplicate "Pipeline consolidado" panel (optional cleanup)

The existing dashboard has a `Pipeline` panel that shows `conversionRate`. With the new `AdvancedMetrics` showing the same conversion, this panel is now redundant. Decide based on user feedback whether to keep, repurpose, or remove it.

For this PR, **leave the `Pipeline` panel as-is** to avoid scope creep. The implementer can flag it for follow-up.

(No task — note only.)

---

# Phase 8 — Trip Overview Integration

The existing `OverviewTab` at `src/views/trips/manage/overview/OverviewTab.tsx` already has a "Métricas" card. We:

1. Replace the revenue line to use the metadata when present.
2. Add the `FunnelChart` and a new "advanced metrics" row.
3. Add a "saúde" row with booking confirmed, top contact method, and top loss reason.

## Task 8.1: Replace revenue with metadata + add the new sections

**Files:**
- Modify: `src/views/trips/manage/overview/OverviewTab.tsx`
- Create: `src/views/trips/manage/overview/__tests__/OverviewTab.test.tsx` (if missing)

**Step 1: Write the failing test**

```tsx
// src/views/trips/manage/overview/__tests__/OverviewTab.test.tsx
import { render, screen } from "@testing-library/react"
import { describe, it, expect, vi } from "vitest"

vi.mock("@/domains/leads/services/metrics", () => ({
  getTripMetrics: vi.fn().mockResolvedValue({
    funnel: { new: 10, contacted: 6, negotiating: 4, won: 2, lost: 1 },
    closedRevenueCents: 200000,
    averageTicketCents: 100000,
    pipelineQuotedCents: 100000,
    bookingConfirmed: { confirmed: 1, total: 2 },
    topContactMethod: { method: "whatsapp", count: 3 },
    topLossReason: { reason: "price", count: 1 },
  }),
  getAgencyMetrics: vi.fn(),
}))

vi.mock("@/domains/leads/services/submissions", () => ({
  getStats: vi.fn().mockResolvedValue({ total: 23, won: 2, conversionRate: 0.087, partySizeSum: 30 }),
}))

import OverviewTab from "../OverviewTab"

const trip = {
  id: "t-1", name: "BATATA COM ARROZ", destination: "araguari",
  departure_date: "2026-08-01", return_date: "2026-08-10",
  total_spots: 30, price_per_person_cents: 50000, currency: "BRL",
  status: "capturing" as const, agency_id: "a-1", slug: "batata",
  cover_image_url: null, public_description: null, interest_deadline: null,
  created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z",
  deleted_at: null,
}

describe("OverviewTab", () => {
  it("renders the funnel, new metric cards, and health row", async () => {
    const jsx = await OverviewTab({ trip })
    render(jsx)
    expect(screen.getByText("Distribuição por status")).toBeInTheDocument()
    expect(screen.getByText("R$ 2.000")).toBeInTheDocument()
    expect(screen.getByText("R$ 1.000")).toBeInTheDocument() // ticket médio
    expect(screen.getByText("Booking: 1/2")).toBeInTheDocument()
    expect(screen.getByText(/canal top:/i)).toBeInTheDocument()
    expect(screen.getByText(/perda nº 1:/i)).toBeInTheDocument()
  })
})
```

**Step 2: Run the test to verify it fails**

```bash
npm --prefix .worktrees/lead-detail-and-metrics run test -- src/views/trips/manage/overview/__tests__/OverviewTab.test.tsx
```
Expected: FAIL (OverviewTab doesn't import getTripMetrics yet).

**Step 3: Modify OverviewTab**

```tsx
// src/views/trips/manage/overview/OverviewTab.tsx
import Link from "next/link"
import { buttonVariants } from "@/components/ui/button"
import { MetricCard } from "@/components/metrics/metric-card"
import { FunnelChart } from "@/components/metrics/funnel-chart"
import { lossReasonLabel, contactMethodLabel } from "@/domains/leads"
import { getTripMetrics } from "@/domains/leads/services/metrics"
import { getStats } from "@/domains/leads/services/submissions"
import type { TripGroupRow } from "@/domains/trips/repositories/trip-groups"
import { cn } from "@/lib/utils"
import { formatCurrency } from "@/lib/format"

type TripWithAgency = TripGroupRow & { agencies?: { slug: string } }

function fmt(d: string) { return new Date(d + "T00:00:00").toLocaleDateString("pt-BR") }

export async function OverviewTab({ trip }: { trip: TripWithAgency }) {
  const [stats, metrics] = await Promise.all([getStats(trip.id), getTripMetrics(trip.id)])
  const occupancyPct = trip.total_spots > 0
    ? Math.min(100, Math.round((stats.partySizeSum / trip.total_spots) * 100))
    : 0

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-2">
        {/* existing "Próximos passos" block — unchanged */}

        <div className="rounded-lg border border-border bg-card p-5">
          <h2 className="text-sm font-semibold">Métricas</h2>
          <dl className="mt-3 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
            <div>
              <dt className="text-muted-foreground">Submissões</dt>
              <dd className="mt-1 text-xl font-semibold tabular-nums">{stats.total}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Fechados</dt>
              <dd className="mt-1 text-xl font-semibold tabular-nums">{stats.won}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Ocupação</dt>
              <dd className="mt-1 text-xl font-semibold tabular-nums">{occupancyPct}%</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Receita</dt>
              <dd className="mt-1 text-xl font-semibold tabular-nums">
                {formatCurrency(metrics.closedRevenueCents / 100)}
              </dd>
            </div>
          </dl>
        </div>

        <div className="rounded-lg border border-border bg-card p-5">
          <h2 className="text-sm font-semibold">Distribuição por status</h2>
          <p className="mt-1 text-xs text-muted-foreground">Onde estão seus leads agora</p>
          <div className="mt-4">
            <FunnelChart funnel={metrics.funnel} />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <MetricCard label="Receita" value={formatCurrency(metrics.closedRevenueCents / 100)} helper={`${stats.won} vendas`} />
          <MetricCard label="Pipeline orçado" value={formatCurrency(metrics.pipelineQuotedCents / 100)} helper="Em negociação" />
          <MetricCard label="Ticket médio" value={metrics.averageTicketCents === null ? "—" : formatCurrency(metrics.averageTicketCents / 100)} helper="Em vendas ganhas" />
        </div>

        <div className="rounded-lg border border-border bg-card p-4">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
            <span><span className="text-muted-foreground">Booking: </span><span className="font-semibold tabular-nums">{metrics.bookingConfirmed ? `${metrics.bookingConfirmed.confirmed}/${metrics.bookingConfirmed.total}` : "—"}</span></span>
            <span><span className="text-muted-foreground">Canal top: </span><span className="font-semibold">{metrics.topContactMethod ? contactMethodLabel(metrics.topContactMethod.method as any) : "—"}</span></span>
            <span><span className="text-muted-foreground">Perda nº 1: </span><span className="font-semibold">{metrics.topLossReason ? lossReasonLabel(metrics.topLossReason.reason) : "—"}</span></span>
          </div>
        </div>
      </div>
      {/* existing "Detalhes" sidebar — unchanged */}
    </div>
  )
}
```

(Keep the existing imports, remove the unused `brl` local helper since `formatCurrency` replaces it.)

**Step 4: Run the test**

```bash
npm --prefix .worktrees/lead-detail-and-metrics run test -- src/views/trips/manage/overview/__tests__/OverviewTab.test.tsx
```
Expected: PASS.

**Step 5: Commit**

```bash
git -C .worktrees/lead-detail-and-metrics add src/views/trips/manage/overview/OverviewTab.tsx src/views/trips/manage/overview/__tests__/OverviewTab.test.tsx
git -C .worktrees/lead-detail-and-metrics commit -m "feat(trip-overview): replace revenue with metadata, add funnel and advanced metrics"
```

---

# Phase 9 — Verification and Push

## Task 9.1: Lint, coverage, build, push

**Step 1: Lint**

```bash
cd .worktrees/lead-detail-and-metrics && npm run lint
```
Expected: 0 errors. Fix any.

**Step 2: Test with coverage**

```bash
cd .worktrees/lead-detail-and-metrics && npm run test:coverage
```
Expected: coverage thresholds met (`lines/statements/functions ≥ 75%`, `branches ≥ 70%`). Add tests for any uncovered branch in the new code.

**Step 3: Build**

```bash
cd .worktrees/lead-detail-and-metrics && npm run build
```
Expected: build succeeds, no type errors.

**Step 4: Push and open PR**

```bash
cd .worktrees/lead-detail-and-metrics
git push -u origin feat/lead-detail-and-metrics
gh pr create --base main --title "feat: lead detail refinement, status extras, and metrics" --body-file docs/plans/2026-06-17-lead-detail-and-metrics-design.md
```

**Step 5: Final commit if anything was added during verification**

```bash
git add -A
git commit -m "chore: address lint/coverage findings"
git push
```

---

## Definition of Done

- All 9 phases complete; all tests pass.
- `npm run lint` clean.
- `npm run test:coverage` meets thresholds.
- `npm run build` succeeds.
- The drawer shows custom field labels, not UUIDs.
- Status pills expand inline forms for the 4 statuses that have extras.
- The history section shows metadata chips on transitions.
- The dashboard renders `Pipeline`, `Receita`, `Conversão` cards and the `Perdas` breakdown.
- The trip overview renders the funnel, the 3 new metric cards, and the health row.
- `revalidateTag` is called on every status transition.
- `unstable_cache` wraps the new metric services.
- No changes to the public form, the form builder, or settings.
- The PR description links the design doc and lists the screenshots of the new drawer + dashboard + trip overview.
