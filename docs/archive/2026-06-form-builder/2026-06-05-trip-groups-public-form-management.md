# Trip Groups + Public Form + Management Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Deliver the trip group lifecycle for travel agencies — create, configure a public interest form, publish, and manage submissions — on top of the existing TripKit + Supabase + multi-agency foundation.

**Architecture:** Three product domains (`trips`, `leads`, `travelers`) plus a `(public)` route group for the anonymous interest form. Single Supabase migration creates 5 tables, 1 RPC (`submit_public_interest`) with `security definer` for the public write path, RLS deny-by-default for `anon`, and `updated_at` triggers. Public form lives at `/f/[agencySlug]/[tripSlug]` with its own layout. Submission pipeline is per-submission (cross-trip traveler context surfaced in the submissions drawer). Delivery in 4 PRs (DB foundation → admin trips UI → public submission + leads → polish).

**Tech Stack:** Next.js 16 App Router, TypeScript, Tailwind CSS, shadcn/ui, Supabase (`@supabase/ssr` + `@supabase/supabase-js`), Zod, lucide-react, @base-ui/react, date-fns. **No React Query in v1** — management page tabs are server-rendered with Suspense; mutations via server actions with `useActionState`.

**Project ref:** `ifbbedmqvieusatmzpnr`
**Supabase URL:** `https://ifbbedmqvieusatmzpnr.supabase.co`

---

## Decisions Locked (from grill-me pass)

The 15 grilling rounds produced the following locked decisions. Implementation MUST NOT deviate without an explicit re-grill.

| # | Decision |
|---|---|
| 1 | Form builder supports 8 field types: `short_text`, `long_text`, `email`, `phone`, `number`, `date`, `single_choice`, `multi_choice`. No conditional logic, no file upload, no signature. |
| 2 | Fixed fields on `trip_groups`: `name`, `destination` (free text), `departure_date`, `return_date`, `total_spots`, `price_per_person_cents`, `currency` (default `BRL`), `status` (default `draft`), `agency_id`, `slug`, `cover_image_url` (optional, URL only), `public_description` (optional), `interest_deadline` (optional). No `min_spots_to_confirm` in v1. |
| 3 | Public URL: `/f/[agencySlug]/[tripSlug]` in `(public)` route group with isolated layout. Subdomain `<agency>.tripkit.com` deferred to v2. |
| 4 | Fixed fields on the public form (lead capture): `full_name`, `email`, `phone`, `party_size` (default 1), `notes` (optional). Plus `custom_field_values` jsonb for form builder responses. |
| 5 | `travelers` created implicitly on first submission, identified by `(agency_id, email)`. Form is "dumb" — backend dedupes. Email stored as `citext`. |
| 6 | Form builder UX: vertical list, ↑/↓ arrows to reorder (no DnD), Sheet lateral for add/edit, soft-delete with restore, archived section for deleted fields with response count. |
| 7 | `status` enum: `draft`, `capturing`, `negotiating`, `attention`, `confirmed`, `closed`. v1 UI only exposes `draft` ↔ `capturing` ↔ `closed`. Other values are pipeline-feature territory (v2). `draft` → 404 anonymous; `closed` → "Inscrições encerradas"; any other → form open. `interest_deadline` past → "Prazo encerrado" overrides status. |
| 8 | Edit policy for forms with responses: 3 levels — Safe (silent), Soft warning (modal), Hard block (with `submission_status_history` audit + soft-delete for fields). Slug and currency are immutable post-publish. Decreasing `total_spots` below current `sum(party_size)` is blocked. |
| 9 | Management page: `/trips/[tripId]` with 4 tabs (`?tab=overview\|form\|submissions\|settings`). Sticky header: back, name, status badge, "Ver formulário", "Copiar link" (hidden if draft), primary action button (Publicar / Fechar / Reabrir). |
| 10 | Lead status lives on `trip_submissions` (not on `travelers`). v1 stages: `new`, `contacted`, `negotiating`, `won`, `lost`. Hard-coded in `LEAD_STAGES` constant. `trip_submissions.status` is `text` with **no CHECK constraint** so v2 can support custom stages per agency. `submission_status_history` written by service layer (not trigger) to capture `changed_by_user_id`. Cross-trip traveler context in the submissions drawer. WhatsApp deep link `wa.me/55...` shortcut. |
| 11 | `/trips` list: table (≥md) / cards (<md) with filters (status multi-select, name/destination search, departure date range), sort default `departure_date asc`, cursor-based load more (20/page). `/trips/new`: single-page form, 7 fixed fields, no wizard. Server action validates with Zod, generates slug, inserts as `draft`, redirects to management page. |
| 12 | All new routes in **English** for i18n readiness. Migration of existing PT routes (`/grupos`, `/clientes`, `/recebimentos`, `/configuracoes`) is a **separate refactor PR** (tracked in Appendix C). |
| 13 | Three domains: `src/domains/trips/` (trip_groups + form_fields + public form rendering), `src/domains/leads/` (submissions + status history + pipeline), `src/domains/travelers/`. Standard anatomy: `index.ts`, `queryKeys.ts`, `actions.ts`, `schemas/`, `repositories/`, `services/`. Lean barrels (no actions, no Supabase client). |
| 14 | Single migration file: `supabase/migrations/<ts>_create_trip_groups_ecosystem.sql`. RLS deny-anon direct access; public submission via `submit_public_interest` RPC (security definer). **`citext` extension enabled.** No CHECK on `trip_submissions.status` (v2 ready). Idempotency: `create table if not exists`, `drop policy if exists` + `create policy`, `drop trigger if exists` + `create trigger`, `create or replace function`. |
| 15 | Delivery in **4 PRs**: (1) DB foundation, (2) Trips + travelers + admin UI (overview + form builder + settings), (3) Leads + public submission + submissions tab + drawer, (4) Polish + tests + AGENTS.md update. |

---

## File Tree (Target End-State)

```
src/
├── domains/
│   ├── _shared/
│   │   └── current-agency.ts
│   ├── trips/
│   │   ├── index.ts
│   │   ├── queryKeys.ts
│   │   ├── actions.ts
│   │   ├── schemas/
│   │   │   ├── trip-group.ts
│   │   │   └── form-field.ts
│   │   ├── repositories/
│   │   │   ├── trip-groups.ts
│   │   │   └── form-fields.ts
│   │   └── services/
│   │       ├── trip-groups.ts
│   │       ├── form-fields.ts
│   │       └── public-form.ts
│   ├── leads/
│   │   ├── index.ts
│   │   ├── queryKeys.ts
│   │   ├── actions.ts
│   │   ├── schemas/submission.ts
│   │   ├── repositories/
│   │   │   ├── submissions.ts
│   │   │   └── status-history.ts
│   │   └── services/
│   │       ├── submissions.ts
│   │       └── lead-pipeline.ts
│   └── travelers/
│       ├── index.ts
│       ├── queryKeys.ts
│       ├── actions.ts
│       ├── schemas/traveler.ts
│       ├── repositories/travelers.ts
│       └── services/travelers.ts
│
├── views/
│   ├── trips/
│   │   ├── list/TripsList.tsx
│   │   ├── new/CreateTripForm.tsx
│   │   └── manage/
│   │       ├── overview/OverviewTab.tsx
│   │       ├── form-builder/FormBuilderTab.tsx
│   │       ├── submissions/SubmissionsTab.tsx
│   │       └── settings/SettingsTab.tsx
│   └── public-form/
│
├── components/trips/
│   ├── trip-card.tsx
│   ├── trip-status-badge.tsx
│   ├── trip-header.tsx
│   ├── trip-settings-form.tsx
│   ├── form-builder-field-card.tsx
│   ├── form-builder-add-sheet.tsx
│   ├── submission-row.tsx
│   ├── submissions-drawer.tsx
│   ├── public-interest-form.tsx
│   └── empty-state.tsx
│
└── app/
    ├── (app)/
    │   └── trips/
    │       ├── page.tsx                # list
    │       ├── new/page.tsx
    │       └── [tripId]/
    │           ├── layout.tsx          # tabs + header
    │           ├── loading.tsx
    │           ├── page.tsx            # overview (default tab)
    │           ├── form/page.tsx
    │           ├── submissions/page.tsx
    │           └── settings/page.tsx
    └── (public)/
        ├── layout.tsx
        └── f/[agencySlug]/[tripSlug]/
            ├── page.tsx
            ├── loading.tsx
            └── not-found.tsx
```

---

# PR 1 — Database Foundation

**Scope:** Single migration with 5 tables, RLS, 1 RPC, triggers. No UI changes. **Validates:** SQL Editor queries succeed, RPC works as `anon`, RLS denies direct `anon` writes.

### Task 1.1: Create the migration file

**Files:**
- Create: `supabase/migrations/<ts>_create_trip_groups_ecosystem.sql`

**Step 1: Generate the migration skeleton via Supabase CLI**

```bash
supabase migration new create_trip_groups_ecosystem
```

**Step 2: Replace file contents with the full DDL below**

```sql
-- ============================================================================
-- Trip Groups Ecosystem
-- Tables: travelers, trip_groups, form_fields, trip_submissions, submission_status_history
-- RPC:    submit_public_interest (security definer, anon-callable)
-- Idempotent: safe to re-run after partial apply or supabase db reset
-- ============================================================================

-- Extensions
create extension if not exists pgcrypto;
create extension if not exists citext;

-- set_updated_at trigger function (reusable)
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- travelers (implicit, deduped by (agency_id, email))
create table if not exists public.travelers (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies(id) on delete cascade,
  full_name text not null,
  email citext not null,
  phone text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (agency_id, email)
);

-- trip_groups (the product)
create table if not exists public.trip_groups (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies(id) on delete cascade,
  name text not null,
  destination text not null,
  departure_date date not null,
  return_date date not null,
  total_spots integer not null,
  price_per_person_cents bigint not null,
  currency text not null default 'BRL',
  status text not null default 'draft',
  slug text not null,
  cover_image_url text,
  public_description text,
  interest_deadline date,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (agency_id, slug),
  check (return_date >= departure_date),
  check (total_spots > 0),
  check (price_per_person_cents > 0)
);

-- form_fields (form builder output, scoped to a trip)
create table if not exists public.form_fields (
  id uuid primary key default gen_random_uuid(),
  trip_group_id uuid not null references public.trip_groups(id) on delete cascade,
  type text not null,
  label text not null,
  placeholder text,
  help_text text,
  is_required boolean not null default false,
  sort_order integer not null,
  options jsonb,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- trip_submissions (one row per public-form submission)
create table if not exists public.trip_submissions (
  id uuid primary key default gen_random_uuid(),
  trip_group_id uuid not null references public.trip_groups(id) on delete cascade,
  traveler_id uuid not null references public.travelers(id) on delete cascade,
  party_size integer not null default 1,
  notes text,
  status text not null default 'new',
  custom_field_values jsonb not null default '{}'::jsonb,
  submitted_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- submission_status_history (audit log of lead pipeline transitions)
create table if not exists public.submission_status_history (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.trip_submissions(id) on delete cascade,
  from_status text,
  to_status text not null,
  changed_by_user_id uuid references public.profiles(id),
  changed_at timestamptz not null default now()
);

-- Indexes
create index if not exists idx_travelers_agency on public.travelers(agency_id);
create index if not exists idx_trip_groups_agency on public.trip_groups(agency_id);
create index if not exists idx_trip_groups_status on public.trip_groups(status) where deleted_at is null;
create index if not exists idx_form_fields_trip on public.form_fields(trip_group_id) where deleted_at is null;
create index if not exists idx_trip_submissions_trip on public.trip_submissions(trip_group_id);
create index if not exists idx_trip_submissions_traveler on public.trip_submissions(traveler_id);
create index if not exists idx_submission_status_history_submission on public.submission_status_history(submission_id);

-- updated_at triggers
drop trigger if exists trg_travelers_updated_at on public.travelers;
create trigger trg_travelers_updated_at
  before update on public.travelers
  for each row execute function public.set_updated_at();

drop trigger if exists trg_trip_groups_updated_at on public.trip_groups;
create trigger trg_trip_groups_updated_at
  before update on public.trip_groups
  for each row execute function public.set_updated_at();

drop trigger if exists trg_form_fields_updated_at on public.form_fields;
create trigger trg_form_fields_updated_at
  before update on public.form_fields
  for each row execute function public.set_updated_at();

drop trigger if exists trg_trip_submissions_updated_at on public.trip_submissions;
create trigger trg_trip_submissions_updated_at
  before update on public.trip_submissions
  for each row execute function public.set_updated_at();

-- RLS (anon denied by default — public writes go through the RPC)
alter table public.travelers enable row level security;
alter table public.trip_groups enable row level security;
alter table public.form_fields enable row level security;
alter table public.trip_submissions enable row level security;
alter table public.submission_status_history enable row level security;

-- travelers policies
drop policy if exists "Agency members can view travelers" on public.travelers;
create policy "Agency members can view travelers"
  on public.travelers for select to authenticated
  using (agency_id in (select agency_id from public.agency_members where user_id = auth.uid()));

drop policy if exists "Agency members can update travelers" on public.travelers;
create policy "Agency members can update travelers"
  on public.travelers for update to authenticated
  using (agency_id in (select agency_id from public.agency_members where user_id = auth.uid()));

-- trip_groups policies
drop policy if exists "Agency members can view trip groups" on public.trip_groups;
create policy "Agency members can view trip groups"
  on public.trip_groups for select to authenticated
  using (agency_id in (select agency_id from public.agency_members where user_id = auth.uid()));

drop policy if exists "Agency members can insert trip groups" on public.trip_groups;
create policy "Agency members can insert trip groups"
  on public.trip_groups for insert to authenticated
  with check (agency_id in (select agency_id from public.agency_members where user_id = auth.uid()));

drop policy if exists "Agency members can update trip groups" on public.trip_groups;
create policy "Agency members can update trip groups"
  on public.trip_groups for update to authenticated
  using (agency_id in (select agency_id from public.agency_members where user_id = auth.uid()));

-- form_fields policies (gated via trip_group)
drop policy if exists "Agency members can view form fields" on public.form_fields;
create policy "Agency members can view form fields"
  on public.form_fields for select to authenticated
  using (trip_group_id in (
    select id from public.trip_groups
    where agency_id in (select agency_id from public.agency_members where user_id = auth.uid())
  ));

drop policy if exists "Agency members can insert form fields" on public.form_fields;
create policy "Agency members can insert form fields"
  on public.form_fields for insert to authenticated
  with check (trip_group_id in (
    select id from public.trip_groups
    where agency_id in (select agency_id from public.agency_members where user_id = auth.uid())
  ));

drop policy if exists "Agency members can update form fields" on public.form_fields;
create policy "Agency members can update form fields"
  on public.form_fields for update to authenticated
  using (trip_group_id in (
    select id from public.trip_groups
    where agency_id in (select agency_id from public.agency_members where user_id = auth.uid())
  ));

-- trip_submissions policies (insert via RPC only)
drop policy if exists "Agency members can view submissions" on public.trip_submissions;
create policy "Agency members can view submissions"
  on public.trip_submissions for select to authenticated
  using (trip_group_id in (
    select id from public.trip_groups
    where agency_id in (select agency_id from public.agency_members where user_id = auth.uid())
  ));

drop policy if exists "Agency members can update submissions" on public.trip_submissions;
create policy "Agency members can update submissions"
  on public.trip_submissions for update to authenticated
  using (trip_group_id in (
    select id from public.trip_groups
    where agency_id in (select agency_id from public.agency_members where user_id = auth.uid())
  ));

-- submission_status_history policies (read only; writes via service layer)
drop policy if exists "Agency members can view status history" on public.submission_status_history;
create policy "Agency members can view status history"
  on public.submission_status_history for select to authenticated
  using (submission_id in (
    select s.id from public.trip_submissions s
    join public.trip_groups t on t.id = s.trip_group_id
    where t.agency_id in (select agency_id from public.agency_members where user_id = auth.uid())
  ));

-- RPC: submit_public_interest
create or replace function public.submit_public_interest(
  p_agency_slug text,
  p_trip_slug text,
  p_payload jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_agency_id uuid;
  v_trip_id uuid;
  v_trip_status text;
  v_traveler_id uuid;
  v_submission_id uuid;
begin
  -- 1. Resolve agency
  select id into v_agency_id from public.agencies where slug = p_agency_slug;
  if v_agency_id is null then
    raise exception 'agency_not_found' using errcode = 'P0002';
  end if;

  -- 2. Resolve trip (excluding soft-deleted)
  select id, status into v_trip_id, v_trip_status
  from public.trip_groups
  where agency_id = v_agency_id and slug = p_trip_slug and deleted_at is null;

  if v_trip_id is null then
    raise exception 'trip_not_found' using errcode = 'P0002';
  end if;

  -- 3. Trip must accept submissions
  if v_trip_status in ('draft', 'closed') then
    raise exception 'trip_not_accepting' using errcode = 'P0001';
  end if;

  -- 4. Find-or-create traveler (citext handles case-insensitive email)
  insert into public.travelers (agency_id, full_name, email, phone)
  values (
    v_agency_id,
    p_payload->'fixed'->>'full_name',
    p_payload->'fixed'->>'email',
    p_payload->'fixed'->>'phone'
  )
  on conflict (agency_id, email) do update
    set full_name = excluded.full_name,
        phone = excluded.phone,
        updated_at = now()
  returning id into v_traveler_id;

  -- 5. Insert submission
  insert into public.trip_submissions (
    trip_group_id, traveler_id, party_size, notes, custom_field_values
  )
  values (
    v_trip_id,
    v_traveler_id,
    coalesce((p_payload->'fixed'->>'party_size')::int, 1),
    p_payload->'fixed'->>'notes',
    coalesce(p_payload->'custom', '{}'::jsonb)
  )
  returning id into v_submission_id;

  -- 6. Append initial status history
  insert into public.submission_status_history (submission_id, from_status, to_status)
  values (v_submission_id, null, 'new');

  return v_submission_id;
end;
$$;

revoke execute on function public.submit_public_interest from public;
grant execute on function public.submit_public_interest to anon, authenticated;
```

**Step 3: Verify SQL parses (no syntax errors)**

Open Supabase dashboard → SQL Editor → paste contents → Run. Fix any syntax errors. **Do not run `supabase db push` yet** — that happens in PR 2 once the app code is ready to use these tables.

**Step 4: Commit the migration file**

```bash
git add supabase/migrations/
git commit -m "feat(db): add trip_groups, form_fields, travelers, submissions, status_history + submit_public_interest RPC"
```

**Validation after PR 1 lands (verification in Supabase dashboard):**
- All 5 tables visible in Table Editor
- `pgcrypto` and `citext` extensions enabled (Database → Extensions)
- RLS enabled on all 5 tables
- Triggers visible on the 4 tables with `updated_at`
- `submit_public_interest` function listed under Database → Functions, with `anon` and `authenticated` grantees
- Idempotency: re-running the file in SQL Editor does not error
- Probe (as `anon`): `select submit_public_interest('bad-slug', 'bad-slug', '{}'::jsonb)` raises `agency_not_found`

---

# PR 2 — Trips + Travelers + Admin UI

**Scope:** Full admin-side CRUD for trip groups, form builder, public form page (read-only), proxy allow-list, sidebar route update. **Validates:** create trip, build form, edit settings, copy slug, open `/f/...` and see the form rendered (submissions still don't persist — that lands in PR 3).

### Task 2.1: Allow public route through proxy

**Files:**
- Modify: `src/integrations/supabase/middleware.ts`

**Step 1: Add early-return for `/f/*`**

In `src/integrations/supabase/middleware.ts`, add this block immediately after the `supabaseResponse` is constructed and **before** the `if (!claims && !isAuthRoute)` check:

```typescript
const { pathname } = request.nextUrl
if (pathname.startsWith("/f/")) {
  // Public form route — apply security headers and return, skip auth check
  supabaseResponse.headers.set("X-Frame-Options", "DENY")
  supabaseResponse.headers.set("X-Content-Type-Options", "nosniff")
  supabaseResponse.headers.set("Referrer-Policy", "strict-origin-when-cross-origin")
  supabaseResponse.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
  return supabaseResponse
}
```

**Step 2: Commit**

```bash
git add src/integrations/supabase/middleware.ts
git commit -m "feat(proxy): allow /f/* public route through without auth"
```

### Task 2.2: Add `current-agency` shared helper

**Files:**
- Create: `src/domains/_shared/current-agency.ts`

**Step 1: Create the file**

```typescript
import "server-only"
import { createClient } from "@/integrations/supabase/server"

export async function getCurrentAgencyId(): Promise<string> {
  const supabase = await createClient()
  const { data: claims } = await supabase.auth.getClaims()
  if (!claims?.claims) throw new Error("unauthenticated")
  const userId = claims.claims.sub as string
  const { data, error } = await supabase
    .from("agency_members")
    .select("agency_id")
    .eq("user_id", userId)
    .limit(1)
    .single()
  if (error || !data) throw new Error("no_agency_membership")
  return data.agency_id
}

export async function getCurrentUserId(): Promise<string> {
  const supabase = await createClient()
  const { data: claims } = await supabase.auth.getClaims()
  if (!claims?.claims) throw new Error("unauthenticated")
  return claims.claims.sub as string
}
```

**Step 2: Commit**

```bash
git add src/domains/_shared/
git commit -m "feat(domains): add current-agency shared helper"
```

### Task 2.3: Add trip-group and form-field schemas

**Files:**
- Create: `src/domains/trips/schemas/trip-group.ts`
- Create: `src/domains/trips/schemas/form-field.ts`
- Create: `src/domains/trips/queryKeys.ts`
- Create: `src/domains/trips/index.ts`

**Step 1: trip-group.ts**

```typescript
import { z } from "zod"

export const tripGroupStatusSchema = z.enum([
  "draft",
  "capturing",
  "negotiating",
  "attention",
  "confirmed",
  "closed",
])
export type TripGroupStatus = z.infer<typeof tripGroupStatusSchema>

export const createTripGroupSchema = z.object({
  name: z.string().min(2).max(120),
  destination: z.string().min(2).max(120),
  departureDate: z.coerce.date(),
  returnDate: z.coerce.date(),
  totalSpots: z.number().int().min(1).max(9999),
  pricePerPersonCents: z.number().int().min(1),
}).refine((d) => d.returnDate >= d.departureDate, {
  message: "Data de volta deve ser depois da data de ida.",
  path: ["returnDate"],
})

export const updateTripGroupSchema = createTripGroupSchema.partial().extend({
  coverImageUrl: z.string().url().max(2000).nullable().optional(),
  publicDescription: z.string().max(2000).nullable().optional(),
  interestDeadline: z.coerce.date().nullable().optional(),
})

export const publishTripGroupSchema = createTripGroupSchema.extend({
  slug: z.string().min(2).max(120),
})
```

**Step 2: form-field.ts**

```typescript
import { z } from "zod"

export const formFieldTypeSchema = z.enum([
  "short_text", "long_text", "email", "phone", "number", "date", "single_choice", "multi_choice",
])
export type FormFieldType = z.infer<typeof formFieldTypeSchema>

export const formFieldOptionSchema = z.object({
  value: z.string().min(1).max(120),
  label: z.string().min(1).max(200),
})

export const createFormFieldSchema = z.object({
  tripGroupId: z.string().uuid(),
  type: formFieldTypeSchema,
  label: z.string().min(1).max(200),
  placeholder: z.string().max(200).nullable().optional(),
  helpText: z.string().max(500).nullable().optional(),
  isRequired: z.boolean().default(false),
  sortOrder: z.number().int().min(0),
  options: z.array(formFieldOptionSchema).max(50).nullable().optional(),
}).refine(
  (d) => d.type === "single_choice" || d.type === "multi_choice"
    ? Array.isArray(d.options) && d.options.length >= 1
    : true,
  { message: "Campos de escolha precisam de ao menos uma opção.", path: ["options"] }
)

export const updateFormFieldSchema = createFormFieldSchema.partial().extend({
  id: z.string().uuid(),
})

export const reorderFormFieldsSchema = z.object({
  tripGroupId: z.string().uuid(),
  orderedIds: z.array(z.string().uuid()).min(1).max(50),
})
```

**Step 3: queryKeys.ts**

```typescript
export const tripKeys = {
  all: ["trips"] as const,
  list: (filters?: Record<string, unknown>) => [...tripKeys.all, "list", filters ?? {}] as const,
  detail: (id: string) => [...tripKeys.all, "detail", id] as const,
  fields: (tripId: string) => [...tripKeys.all, "fields", tripId] as const,
  public: (agencySlug: string, tripSlug: string) =>
    [...tripKeys.all, "public", agencySlug, tripSlug] as const,
}
```

**Step 4: index.ts (lean barrel — no actions, no repos, no Supabase client)**

```typescript
export * from "./schemas/trip-group"
export * from "./schemas/form-field"
export * from "./queryKeys"
```

**Step 5: Commit**

```bash
git add src/domains/trips/
git commit -m "feat(trips): add schemas, query keys, lean barrel"
```

### Task 2.4: Add trip-groups and form-fields repositories

**Files:**
- Create: `src/domains/trips/repositories/trip-groups.ts`
- Create: `src/domains/trips/repositories/form-fields.ts`

**Step 1: trip-groups.ts**

```typescript
import "server-only"
import { createClient } from "@/integrations/supabase/server"
import type { TripGroupStatus } from "../schemas/trip-group"

export interface TripGroupRow {
  id: string
  agency_id: string
  name: string
  destination: string
  departure_date: string
  return_date: string
  total_spots: number
  price_per_person_cents: number
  currency: string
  status: TripGroupStatus
  slug: string
  cover_image_url: string | null
  public_description: string | null
  interest_deadline: string | null
  deleted_at: string | null
  created_at: string
  updated_at: string
}

export async function insertTripGroup(row: Partial<TripGroupRow> & Pick<TripGroupRow,
  "agency_id" | "name" | "destination" | "departure_date" | "return_date" |
  "total_spots" | "price_per_person_cents" | "slug">) {
  const supabase = await createClient()
  const { data, error } = await supabase.from("trip_groups").insert(row).select().single()
  if (error) throw error
  return data as TripGroupRow
}

export async function selectTripGroupById(id: string) {
  const supabase = await createClient()
  const { data, error } = await supabase.from("trip_groups")
    .select("*").eq("id", id).is("deleted_at", null).single()
  if (error) throw error
  return data as TripGroupRow
}

export async function selectTripGroupPublic(agencySlug: string, tripSlug: string) {
  const supabase = await createClient()
  const { data, error } = await supabase.from("trip_groups")
    .select("*, agencies!inner(slug, name)")
    .eq("agencies.slug", agencySlug)
    .eq("slug", tripSlug)
    .is("deleted_at", null)
    .single()
  if (error) return null
  return data as TripGroupRow & { agencies: { slug: string; name: string } }
}

export async function selectTripGroupsByAgency(agencyId: string, limit = 20, cursor?: string) {
  const supabase = await createClient()
  let query = supabase.from("trip_groups").select("*")
    .eq("agency_id", agencyId).is("deleted_at", null)
    .order("departure_date", { ascending: true }).limit(limit)
  if (cursor) query = query.lt("departure_date", cursor)
  const { data, error } = await query
  if (error) throw error
  return (data ?? []) as TripGroupRow[]
}

export async function updateTripGroup(id: string, patch: Partial<TripGroupRow>) {
  const supabase = await createClient()
  const { data, error } = await supabase.from("trip_groups")
    .update(patch).eq("id", id).select().single()
  if (error) throw error
  return data as TripGroupRow
}

export async function softDeleteTripGroup(id: string) {
  const supabase = await createClient()
  const { error } = await supabase.from("trip_groups")
    .update({ deleted_at: new Date().toISOString() }).eq("id", id)
  if (error) throw error
}

export async function checkSlugUnique(agencyId: string, slug: string, excludeId?: string) {
  const supabase = await createClient()
  let query = supabase.from("trip_groups").select("id")
    .eq("agency_id", agencyId).eq("slug", slug).is("deleted_at", null)
  if (excludeId) query = query.neq("id", excludeId)
  const { data, error } = await query
  if (error) throw error
  return (data ?? []).length === 0
}
```

**Step 2: form-fields.ts**

```typescript
import "server-only"
import { createClient } from "@/integrations/supabase/server"

export interface FormFieldRow {
  id: string
  trip_group_id: string
  type: string
  label: string
  placeholder: string | null
  help_text: string | null
  is_required: boolean
  sort_order: number
  options: { value: string; label: string }[] | null
  deleted_at: string | null
  created_at: string
  updated_at: string
}

export async function selectFormFieldsByTrip(tripGroupId: string, includeDeleted = false) {
  const supabase = await createClient()
  let query = supabase.from("form_fields").select("*")
    .eq("trip_group_id", tripGroupId).order("sort_order", { ascending: true })
  if (!includeDeleted) query = query.is("deleted_at", null)
  const { data, error } = await query
  if (error) throw error
  return (data ?? []) as FormFieldRow[]
}

export async function insertFormField(row: Omit<FormFieldRow, "id" | "created_at" | "updated_at" | "deleted_at">) {
  const supabase = await createClient()
  const { data, error } = await supabase.from("form_fields").insert(row).select().single()
  if (error) throw error
  return data as FormFieldRow
}

export async function updateFormField(id: string, patch: Partial<FormFieldRow>) {
  const supabase = await createClient()
  const { data, error } = await supabase.from("form_fields")
    .update(patch).eq("id", id).select().single()
  if (error) throw error
  return data as FormFieldRow
}

export async function softDeleteFormField(id: string) {
  const supabase = await createClient()
  const { error } = await supabase.from("form_fields")
    .update({ deleted_at: new Date().toISOString() }).eq("id", id)
  if (error) throw error
}

export async function restoreFormField(id: string) {
  const supabase = await createClient()
  const { error } = await supabase.from("form_fields")
    .update({ deleted_at: null }).eq("id", id)
  if (error) throw error
}

export async function countSubmissionsByField(tripGroupId: string) {
  const supabase = await createClient()
  const { data, error } = await supabase.from("trip_submissions")
    .select("custom_field_values").eq("trip_group_id", tripGroupId)
  if (error) throw error
  const counts: Record<string, number> = {}
  for (const row of data ?? []) {
    const values = (row.custom_field_values ?? {}) as Record<string, unknown>
    for (const key of Object.keys(values)) {
      counts[key] = (counts[key] ?? 0) + 1
    }
  }
  return counts
}
```

**Step 3: Commit**

```bash
git add src/domains/trips/repositories/
git commit -m "feat(trips): add trip_groups and form_fields repositories"
```

### Task 2.5: Add trips and form-fields services

**Files:**
- Create: `src/domains/trips/services/trip-groups.ts`
- Create: `src/domains/trips/services/form-fields.ts`
- Create: `src/domains/trips/services/public-form.ts`

**Step 1: trip-groups.ts**

```typescript
import "server-only"
import { revalidatePath } from "next/cache"
import { generateSlug } from "@/lib/slug"
import {
  checkSlugUnique, insertTripGroup, selectTripGroupById,
  selectTripGroupsByAgency, selectTripGroupPublic,
  softDeleteTripGroup, updateTripGroup, type TripGroupRow,
} from "../repositories/trip-groups"
import {
  createTripGroupSchema, updateTripGroupSchema,
  type TripGroupStatus,
} from "../schemas/trip-group"

export async function createTripGroupDraft(input: {
  agencyId: string
  name: string
  destination: string
  departureDate: Date
  returnDate: Date
  totalSpots: number
  pricePerPersonCents: number
}) {
  const parsed = createTripGroupSchema.parse(input)
  let slug = generateSlug(parsed.name)
  for (let i = 0; i < 5; i++) {
    if (await checkSlugUnique(input.agencyId, slug)) break
    if (i === 4) throw new Error("slug_collision")
    slug = generateSlug(parsed.name)
  }
  const row = await insertTripGroup({
    agency_id: input.agencyId,
    name: parsed.name,
    destination: parsed.destination,
    departure_date: parsed.departureDate.toISOString().slice(0, 10),
    return_date: parsed.returnDate.toISOString().slice(0, 10),
    total_spots: parsed.totalSpots,
    price_per_person_cents: parsed.pricePerPersonCents,
    currency: "BRL",
    status: "draft",
    slug,
  })
  revalidatePath("/trips")
  return row
}

export async function getTripGroup(tripId: string) {
  return await selectTripGroupById(tripId)
}

export async function listTripGroups(agencyId: string, cursor?: string) {
  return await selectTripGroupsByAgency(agencyId, 20, cursor)
}

export async function getPublicTripGroup(agencySlug: string, tripSlug: string) {
  return await selectTripGroupPublic(agencySlug, tripSlug)
}

export async function updateTripGroupSettings(tripId: string, patch: Parameters<typeof updateTripGroupSchema.parse>[0]) {
  const parsed = updateTripGroupSchema.parse(patch)
  const update: Partial<TripGroupRow> = {}
  if (parsed.name !== undefined) update.name = parsed.name
  if (parsed.destination !== undefined) update.destination = parsed.destination
  if (parsed.departureDate !== undefined) update.departure_date = parsed.departureDate.toISOString().slice(0, 10)
  if (parsed.returnDate !== undefined) update.return_date = parsed.returnDate.toISOString().slice(0, 10)
  if (parsed.totalSpots !== undefined) update.total_spots = parsed.totalSpots
  if (parsed.pricePerPersonCents !== undefined) update.price_per_person_cents = parsed.pricePerPersonCents
  if (parsed.coverImageUrl !== undefined) update.cover_image_url = parsed.coverImageUrl
  if (parsed.publicDescription !== undefined) update.public_description = parsed.publicDescription
  if (parsed.interestDeadline !== undefined) {
    update.interest_deadline = parsed.interestDeadline ? parsed.interestDeadline.toISOString().slice(0, 10) : null
  }
  const result = await updateTripGroup(tripId, update)
  revalidatePath(`/trips/${tripId}`)
  return result
}

export async function publishTripGroup(tripId: string) {
  const result = await updateTripGroup(tripId, { status: "capturing" })
  revalidatePath(`/trips/${tripId}`)
  return result
}

export async function closeTripGroup(tripId: string) {
  const result = await updateTripGroup(tripId, { status: "closed" })
  revalidatePath(`/trips/${tripId}`)
  return result
}

export async function reopenTripGroup(tripId: string) {
  const result = await updateTripGroup(tripId, { status: "capturing" })
  revalidatePath(`/trips/${tripId}`)
  return result
}

export async function unpublishTripGroup(tripId: string) {
  const result = await updateTripGroup(tripId, { status: "draft" })
  revalidatePath(`/trips/${tripId}`)
  return result
}

export async function softDeleteTrip(tripId: string) {
  await softDeleteTripGroup(tripId)
  revalidatePath("/trips")
}

export function tripGroupStatusLabel(status: TripGroupStatus): string {
  return {
    draft: "Rascunho",
    capturing: "Captando",
    negotiating: "Em negociação",
    attention: "Atenção",
    confirmed: "Confirmada",
    closed: "Encerrada",
  }[status]
}
```

**Step 2: form-fields.ts**

```typescript
import "server-only"
import { revalidatePath } from "next/cache"
import {
  countSubmissionsByField, insertFormField, restoreFormField,
  selectFormFieldsByTrip, softDeleteFormField, updateFormField,
} from "../repositories/form-fields"
import {
  createFormFieldSchema, reorderFormFieldsSchema, updateFormFieldSchema,
} from "../schemas/form-field"

export async function getFormFields(tripGroupId: string, includeDeleted = false) {
  const [fields, counts] = await Promise.all([
    selectFormFieldsByTrip(tripGroupId, includeDeleted),
    countSubmissionsByField(tripGroupId),
  ])
  return fields.map((f) => ({ ...f, responseCount: counts[f.id] ?? 0 }))
}

export async function addFormField(input: Parameters<typeof createFormFieldSchema.parse>[0]) {
  const parsed = createFormFieldSchema.parse(input)
  const row = await insertFormField({
    trip_group_id: parsed.tripGroupId,
    type: parsed.type,
    label: parsed.label,
    placeholder: parsed.placeholder ?? null,
    help_text: parsed.helpText ?? null,
    is_required: parsed.isRequired,
    sort_order: parsed.sortOrder,
    options: parsed.options ?? null,
  })
  revalidatePath(`/trips/${parsed.tripGroupId}`)
  return row
}

export async function editFormField(input: Parameters<typeof updateFormFieldSchema.parse>[0]) {
  const parsed = updateFormFieldSchema.parse(input)
  const { id, ...rest } = parsed
  const patch: Record<string, unknown> = {}
  if (rest.type !== undefined) patch.type = rest.type
  if (rest.label !== undefined) patch.label = rest.label
  if (rest.placeholder !== undefined) patch.placeholder = rest.placeholder
  if (rest.helpText !== undefined) patch.help_text = rest.helpText
  if (rest.isRequired !== undefined) patch.is_required = rest.isRequired
  if (rest.sortOrder !== undefined) patch.sort_order = rest.sortOrder
  if (rest.options !== undefined) patch.options = rest.options
  const result = await updateFormField(id, patch)
  revalidatePath(`/trips/${rest.tripGroupId ?? ""}`)
  return result
}

export async function archiveFormField(id: string, tripGroupId: string) {
  await softDeleteFormField(id)
  revalidatePath(`/trips/${tripGroupId}`)
}

export async function reinstateFormField(id: string, tripGroupId: string) {
  await restoreFormField(id)
  revalidatePath(`/trips/${tripGroupId}`)
}

export async function reorderFormFields(tripGroupId: string, orderedIds: string[]) {
  reorderFormFieldsSchema.parse({ tripGroupId, orderedIds })
  for (let i = 0; i < orderedIds.length; i++) {
    await updateFormField(orderedIds[i], { sort_order: i })
  }
  revalidatePath(`/trips/${tripGroupId}`)
}
```

**Step 3: public-form.ts**

```typescript
import "server-only"
import { selectFormFieldsByTrip } from "../repositories/form-fields"
import { selectTripGroupPublic } from "../repositories/trip-groups"

export async function getPublicFormBundle(agencySlug: string, tripSlug: string) {
  const trip = await selectTripGroupPublic(agencySlug, tripSlug)
  if (!trip) return null
  const fields = await selectFormFieldsByTrip(trip.id)
  return { trip, fields }
}
```

**Step 4: Commit**

```bash
git add src/domains/trips/services/
git commit -m "feat(trips): add services for trip groups, form fields, and public form bundle"
```

### Task 2.6: Add travelers domain skeleton

**Files:**
- Create: `src/domains/travelers/schemas/traveler.ts`
- Create: `src/domains/travelers/repositories/travelers.ts`
- Create: `src/domains/travelers/services/travelers.ts`
- Create: `src/domains/travelers/queryKeys.ts`
- Create: `src/domains/travelers/index.ts`

**Step 1: schemas/traveler.ts**

```typescript
import { z } from "zod"

export const travelerSchema = z.object({
  id: z.string().uuid(),
  agencyId: z.string().uuid(),
  fullName: z.string(),
  email: z.string().email(),
  phone: z.string(),
})

export const publicSubmissionSchema = z.object({
  full_name: z.string().min(2).max(120),
  email: z.string().email().max(255),
  phone: z.string().min(8).max(20),
  party_size: z.number().int().min(1).max(99).default(1),
  notes: z.string().max(1000).optional(),
})
```

**Step 2: repositories/travelers.ts**

```typescript
import "server-only"
import { createClient } from "@/integrations/supabase/server"

export interface TravelerRow {
  id: string
  agency_id: string
  full_name: string
  email: string
  phone: string
  created_at: string
  updated_at: string
}

export async function selectTravelerById(id: string) {
  const supabase = await createClient()
  const { data, error } = await supabase.from("travelers")
    .select("*").eq("id", id).single()
  if (error) throw error
  return data as TravelerRow
}

export async function selectTravelerByEmail(agencyId: string, email: string) {
  const supabase = await createClient()
  const { data, error } = await supabase.from("travelers")
    .select("*").eq("agency_id", agencyId).eq("email", email).maybeSingle()
  if (error) throw error
  return (data as TravelerRow) ?? null
}
```

**Step 3: services/travelers.ts**

```typescript
import "server-only"
import { selectTravelerById, selectTravelerByEmail } from "../repositories/travelers"

export async function getTravelerProfile(id: string) {
  return await selectTravelerById(id)
}

export async function findTravelerByEmail(agencyId: string, email: string) {
  return await selectTravelerByEmail(agencyId, email)
}
```

**Step 4: queryKeys.ts + index.ts**

```typescript
// queryKeys.ts
export const travelerKeys = {
  all: ["travelers"] as const,
  byId: (id: string) => [...travelerKeys.all, "byId", id] as const,
  byEmail: (agencyId: string, email: string) =>
    [...travelerKeys.all, "byEmail", agencyId, email] as const,
}
```

```typescript
// index.ts
export * from "./schemas/traveler"
export * from "./queryKeys"
```

**Step 5: Commit**

```bash
git add src/domains/travelers/
git commit -m "feat(travelers): add domain skeleton with schemas, repo, services"
```

### Task 2.7: Add trip server actions

**Files:**
- Create: `src/domains/trips/actions.ts`

**Step 1: Full actions file**

```typescript
"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { getCurrentAgencyId } from "@/domains/_shared/current-agency"
import {
  addFormField, archiveFormField, editFormField,
  reinstateFormField, reorderFormFields,
} from "./services/form-fields"
import {
  closeTripGroup, createTripGroupDraft, publishTripGroup,
  reopenTripGroup, softDeleteTrip, unpublishTripGroup, updateTripGroupSettings,
} from "./services/trip-groups"

type ActionState = { error?: string } | null

export async function createTripGroupAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const agencyId = await getCurrentAgencyId()
  try {
    const trip = await createTripGroupDraft({
      agencyId,
      name: String(formData.get("name") ?? ""),
      destination: String(formData.get("destination") ?? ""),
      departureDate: new Date(String(formData.get("departureDate") ?? "")),
      returnDate: new Date(String(formData.get("returnDate") ?? "")),
      totalSpots: Number(formData.get("totalSpots") ?? 0),
      pricePerPersonCents: Math.round(Number(formData.get("pricePerPerson") ?? 0) * 100),
    })
    revalidatePath("/trips")
    redirect(`/trips/${trip.id}`)
  } catch (err) {
    if (err instanceof Error && err.message === "NEXT_REDIRECT") throw err
    return { error: "Não foi possível criar a viagem. Verifique os campos." }
  }
}

export async function updateTripGroupAction(tripId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    await updateTripGroupSettings(tripId, {
      name: formData.get("name") ? String(formData.get("name")) : undefined,
      destination: formData.get("destination") ? String(formData.get("destination")) : undefined,
      departureDate: formData.get("departureDate") ? new Date(String(formData.get("departureDate"))) : undefined,
      returnDate: formData.get("returnDate") ? new Date(String(formData.get("returnDate"))) : undefined,
      totalSpots: formData.get("totalSpots") ? Number(formData.get("totalSpots")) : undefined,
      pricePerPersonCents: formData.get("pricePerPerson")
        ? Math.round(Number(String(formData.get("pricePerPerson")).replace(/[^\d]/g, "")) / 100 * 100)
        : undefined,
      coverImageUrl: formData.get("coverImageUrl") ? String(formData.get("coverImageUrl")) : undefined,
      publicDescription: formData.get("publicDescription") ? String(formData.get("publicDescription")) : undefined,
      interestDeadline: formData.get("interestDeadline") ? new Date(String(formData.get("interestDeadline"))) : null,
    })
    return null
  } catch {
    return { error: "Não foi possível salvar as alterações." }
  }
}

export async function publishTripGroupAction(tripId: string) {
  await publishTripGroup(tripId)
}

export async function closeTripGroupAction(tripId: string) {
  await closeTripGroup(tripId)
}

export async function reopenTripGroupAction(tripId: string) {
  await reopenTripGroup(tripId)
}

export async function unpublishTripGroupAction(tripId: string) {
  await unpublishTripGroup(tripId)
}

export async function softDeleteTripGroupAction(tripId: string) {
  await softDeleteTrip(tripId)
  redirect("/trips")
}

export async function addFormFieldAction(tripId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const optionsRaw = formData.get("options")
    const options = optionsRaw ? (JSON.parse(String(optionsRaw)) as { value: string; label: string }[]) : null
    await addFormField({
      tripGroupId: tripId,
      type: String(formData.get("type") ?? "short_text") as never,
      label: String(formData.get("label") ?? ""),
      placeholder: (formData.get("placeholder") as string) || null,
      helpText: (formData.get("helpText") as string) || null,
      isRequired: formData.get("isRequired") === "on",
      sortOrder: formData.get("sortOrder") ? Number(formData.get("sortOrder")) : 0,
      options,
    })
    return null
  } catch {
    return { error: "Não foi possível adicionar o campo." }
  }
}

export async function editFormFieldAction(tripId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const optionsRaw = formData.get("options")
    const options = optionsRaw ? (JSON.parse(String(optionsRaw)) as { value: string; label: string }[]) : undefined
    await editFormField({
      id: String(formData.get("id") ?? ""),
      tripGroupId: tripId,
      label: formData.get("label") ? String(formData.get("label")) : undefined,
      placeholder: formData.get("placeholder") !== null ? (formData.get("placeholder") as string) : undefined,
      helpText: formData.get("helpText") !== null ? (formData.get("helpText") as string) : undefined,
      isRequired: formData.get("isRequired") !== null ? formData.get("isRequired") === "on" : undefined,
      options,
    })
    return null
  } catch {
    return { error: "Não foi possível salvar o campo." }
  }
}

export async function archiveFormFieldAction(tripId: string, fieldId: string) {
  await archiveFormField(fieldId, tripId)
}

export async function reinstateFormFieldAction(tripId: string, fieldId: string) {
  await reinstateFormField(fieldId, tripId)
}

export async function reorderFormFieldsAction(tripId: string, orderedIds: string[]) {
  await reorderFormFields(tripId, orderedIds)
}
```

**Step 2: Commit**

```bash
git add src/domains/trips/actions.ts
git commit -m "feat(trips): add server actions for trip groups and form fields"
```

### Task 2.8: Update sidebar to point to `/trips`

**Files:**
- Modify: `src/components/layouts/sidebar.tsx`

**Step 1: Update `navItems` array**

Change the `Grupos` entry to `Viagens` and update the href:

```typescript
const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/trips", label: "Viagens", icon: Users },
  { href: "/clientes", label: "Clientes", icon: UserCircle },
  { href: "/recebimentos", label: "Recebimentos", icon: DollarSign },
  { href: "/configuracoes", label: "Configurações", icon: Settings },
]
```

**Step 2: Commit**

```bash
git add src/components/layouts/sidebar.tsx
git commit -m "feat(sidebar): point Viagens to /trips route"
```

### Task 2.9: Create trips list page

**Files:**
- Create: `src/components/trips/empty-state.tsx`
- Create: `src/components/trips/trip-status-badge.tsx`
- Create: `src/components/trips/trip-card.tsx`
- Create: `src/views/trips/list/TripsList.tsx`
- Create: `src/app/(app)/trips/page.tsx`
- Delete: `src/app/(app)/grupos/page.tsx` and the parent folder

**Step 1: Move/rename the existing placeholder**

```bash
mkdir -p src/app/\\(app\\)/trips src/views/trips/list src/components/trips
rm src/app/\\(app\\)/grupos/page.tsx 2>/dev/null || true
rmdir src/app/\\(app\\)/grupos 2>/dev/null || true
```

**Step 2: empty-state.tsx**

```typescript
import Link from "next/link"
import { Plus } from "lucide-react"
import { Button } from "@/components/ui/button"

export function TripsEmptyState() {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border bg-card/50 px-6 py-16 text-center">
      <div className="mb-3 text-4xl">🌎</div>
      <h2 className="text-lg font-semibold">Nenhuma viagem ainda</h2>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">
        Crie sua primeira viagem para começar a captar interessados.
      </p>
      <Button asChild className="mt-4">
        <Link href="/trips/new">
          <Plus />
          Criar viagem
        </Link>
      </Button>
    </div>
  )
}
```

**Step 3: trip-status-badge.tsx**

```typescript
import { Badge } from "@/components/ui/badge"
import { tripGroupStatusLabel, type TripGroupStatus } from "@/domains/trips"

const variants: Record<TripGroupStatus, "default" | "secondary" | "outline" | "destructive"> = {
  draft: "outline",
  capturing: "default",
  negotiating: "secondary",
  attention: "destructive",
  confirmed: "default",
  closed: "secondary",
}

export function TripStatusBadge({ status }: { status: TripGroupStatus }) {
  return <Badge variant={variants[status]}>{tripGroupStatusLabel(status)}</Badge>
}
```

**Step 4: trip-card.tsx**

```typescript
import Link from "next/link"
import { ChevronRight, MapPin, CalendarDays } from "lucide-react"
import type { TripGroupRow } from "@/domains/trips/repositories/trip-groups"
import { TripStatusBadge } from "./trip-status-badge"

function formatDate(d: string) {
  return new Date(d + "T00:00:00").toLocaleDateString("pt-BR")
}

export function TripCard({ trip }: { trip: TripGroupRow }) {
  return (
    <Link
      href={`/trips/${trip.id}`}
      className="flex items-center gap-3 rounded-lg border border-border bg-card p-4 transition-colors hover:bg-muted/50"
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <h3 className="truncate text-sm font-semibold">{trip.name}</h3>
          <TripStatusBadge status={trip.status} />
        </div>
        <div className="mt-1 flex flex-col gap-1 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <MapPin className="size-3" />
            {trip.destination}
          </span>
          <span className="flex items-center gap-1.5">
            <CalendarDays className="size-3" />
            {formatDate(trip.departure_date)} → {formatDate(trip.return_date)}
          </span>
        </div>
      </div>
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
    </Link>
  )
}
```

**Step 5: TripsList.tsx (client, table+cards responsive)**

```typescript
"use client"

import Link from "next/link"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { TripCard } from "@/components/trips/trip-card"
import { TripStatusBadge } from "@/components/trips/trip-status-badge"
import type { TripGroupRow } from "@/domains/trips/repositories/trip-groups"

function fmt(d: string) {
  return new Date(d + "T00:00:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })
}

function brl(cents: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100)
}

export function TripsList({ initialTrips }: { initialTrips: TripGroupRow[] }) {
  return (
    <>
      <div className="space-y-3 md:hidden">
        {initialTrips.map((trip) => <TripCard key={trip.id} trip={trip} />)}
      </div>
      <div className="hidden overflow-hidden rounded-lg border border-border bg-card md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nome</TableHead>
              <TableHead>Destino</TableHead>
              <TableHead>Datas</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Vagas</TableHead>
              <TableHead className="text-right">Valor</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {initialTrips.map((trip) => (
              <TableRow key={trip.id}>
                <TableCell>
                  <Link href={`/trips/${trip.id}`} className="font-medium hover:underline">
                    {trip.name}
                  </Link>
                </TableCell>
                <TableCell className="text-muted-foreground">{trip.destination}</TableCell>
                <TableCell className="text-muted-foreground">{fmt(trip.departure_date)} – {fmt(trip.return_date)}</TableCell>
                <TableCell><TripStatusBadge status={trip.status} /></TableCell>
                <TableCell className="text-right tabular-nums">{trip.total_spots}</TableCell>
                <TableCell className="text-right tabular-nums">{brl(trip.price_per_person_cents)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  )
}
```

**Step 6: Server page**

`src/app/(app)/trips/page.tsx`:

```typescript
import Link from "next/link"
import { Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { getCurrentAgencyId } from "@/domains/_shared/current-agency"
import { listTripGroups } from "@/domains/trips/services/trip-groups"
import { TripsList } from "@/views/trips/list/TripsList"
import { TripsEmptyState } from "@/components/trips/empty-state"

export default async function TripsPage() {
  const agencyId = await getCurrentAgencyId()
  const trips = await listTripGroups(agencyId)

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Viagens</h1>
        <Button asChild>
          <Link href="/trips/new">
            <Plus />
            Criar viagem
          </Link>
        </Button>
      </div>
      {trips.length === 0 ? <TripsEmptyState /> : <TripsList initialTrips={trips} />}
    </div>
  )
}
```

**Step 7: Commit**

```bash
git add src/app/\\(app\\)/trips src/views/trips/list src/components/trips
git commit -m "feat(trips): list page with table/cards responsive, empty state"
```

### Task 2.10: Create trip creation page

**Files:**
- Create: `src/views/trips/new/CreateTripForm.tsx`
- Create: `src/app/(app)/trips/new/page.tsx`
- Modify: `src/app/(app)/dashboard/page.tsx`

**Step 1: CreateTripForm.tsx**

```typescript
"use client"

import { useActionState } from "react"
import Link from "next/link"
import type { createTripGroupAction } from "@/domains/trips/actions"

interface Props {
  action: typeof createTripGroupAction
}

function brlToCents(v: string) {
  const d = v.replace(/\D/g, "")
  return Math.round(Number(d))
}

function fmtBRL(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

const inputClass = "h-10 w-full rounded-md border border-input bg-card px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"

export function CreateTripForm({ action }: Props) {
  const [state, formAction, pending] = useActionState(action, null)

  return (
    <form action={formAction} className="space-y-5">
      {state?.error && (
        <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {state.error}
        </div>
      )}

      <Field label="Nome do grupo" htmlFor="name">
        <input id="name" name="name" required minLength={2} maxLength={120} placeholder="Ex.: Jalapão Aventura" className={inputClass} />
      </Field>

      <Field label="Destino" htmlFor="destination">
        <input id="destination" name="destination" required minLength={2} maxLength={120} placeholder="Ex.: Palmas, TO" className={inputClass} />
      </Field>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Data de ida" htmlFor="departureDate">
          <input id="departureDate" name="departureDate" type="date" required className={inputClass} />
        </Field>
        <Field label="Data de volta" htmlFor="returnDate">
          <input id="returnDate" name="returnDate" type="date" required className={inputClass} />
        </Field>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Vagas totais" htmlFor="totalSpots">
          <input id="totalSpots" name="totalSpots" type="number" min={1} max={9999} required placeholder="Ex.: 20" className={inputClass} />
        </Field>
        <Field label="Valor por pessoa" htmlFor="pricePerPerson">
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">R$</span>
            <input
              id="pricePerPerson"
              name="pricePerPersonDisplay"
              type="text"
              inputMode="decimal"
              required
              placeholder="0,00"
              onChange={(e) => {
                const cents = brlToCents(e.target.value)
                e.target.value = fmtBRL(cents)
                ;(e.currentTarget.form?.elements.namedItem("pricePerPerson") as HTMLInputElement).value = String(cents)
              }}
              className="h-10 w-full rounded-md border border-input bg-card pl-10 pr-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            <input type="hidden" name="pricePerPerson" />
          </div>
        </Field>
      </div>

      <div className="flex items-center justify-end gap-2 pt-2">
        <Link href="/trips" className="inline-flex h-10 items-center rounded-md border border-input bg-card px-4 text-sm font-medium hover:bg-muted">
          Cancelar
        </Link>
        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-10 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
        >
          {pending ? "Criando…" : "Criar viagem"}
        </button>
      </div>
    </form>
  )
}

function Field({ label, htmlFor, children }: { label: string; htmlFor: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <label htmlFor={htmlFor} className="text-sm font-medium">{label}</label>
      {children}
    </div>
  )
}
```

**Step 2: New trip page**

`src/app/(app)/trips/new/page.tsx`:

```typescript
import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { CreateTripForm } from "@/views/trips/new/CreateTripForm"
import { createTripGroupAction } from "@/domains/trips/actions"

export default function NewTripPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link href="/trips" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-3.5" />
        Voltar para Viagens
      </Link>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Criar viagem</h1>
        <p className="text-sm text-muted-foreground">Comece com o essencial. Você poderá refinar tudo na próxima tela.</p>
      </div>
      <CreateTripForm action={createTripGroupAction} />
    </div>
  )
}
```

**Step 3: Wire dashboard CTA**

In `src/app/(app)/dashboard/page.tsx`, change the "Criar viagem" button to:

```typescript
<Button asChild>
  <Link href="/trips/new">
    <Plus />
    Criar viagem
  </Link>
</Button>
```

**Step 4: Commit**

```bash
git add src/app/\\(app\\)/trips/new src/views/trips/new src/app/\\(app\\)/dashboard/page.tsx
git commit -m "feat(trips): new trip creation form with currency mask, dashboard CTA wired"
```

### Task 2.11: Management page layout, header, overview tab

**Files:**
- Create: `src/components/trips/trip-header.tsx`
- Create: `src/app/(app)/trips/[tripId]/loading.tsx`
- Create: `src/app/(app)/trips/[tripId]/layout.tsx`
- Create: `src/views/trips/manage/overview/OverviewTab.tsx`
- Create: `src/app/(app)/trips/[tripId]/page.tsx`

**Step 1: Add Skeleton primitive if missing**

```bash
npx shadcn@latest add skeleton
```

**Step 2: loading.tsx**

```typescript
import { Skeleton } from "@/components/ui/skeleton"

export default function Loading() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-14 w-full" />
      <div className="grid gap-6 lg:grid-cols-3">
        <Skeleton className="h-64 lg:col-span-2" />
        <Skeleton className="h-64" />
      </div>
    </div>
  )
}
```

**Step 3: layout.tsx with tabs**

```typescript
import Link from "next/link"
import { notFound } from "next/navigation"
import { getTripGroup } from "@/domains/trips/services/trip-groups"
import { TripHeader } from "@/components/trips/trip-header"
import { cn } from "@/lib/utils"

export default async function TripLayout({ children, params }: {
  children: React.ReactNode
  params: Promise<{ tripId: string }>
}) {
  const { tripId } = await params
  const trip = await getTripGroup(tripId)
  if (!trip) notFound()

  return (
    <div className="space-y-6">
      <TripHeader trip={trip} />
      <nav className="-mx-1 flex gap-1 overflow-x-auto border-b border-border px-1">
        {[
          { href: `/trips/${tripId}`, label: "Resumo" },
          { href: `/trips/${tripId}?tab=form`, label: "Formulário público" },
          { href: `/trips/${tripId}?tab=submissions`, label: "Submissões" },
          { href: `/trips/${tripId}?tab=settings`, label: "Configurações" },
        ].map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "inline-flex h-10 items-center rounded-t-md px-3 text-sm font-medium transition-colors",
              "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
            )}
          >
            {item.label}
          </Link>
        ))}
      </nav>
      {children}
    </div>
  )
}
```

**Step 4: trip-header.tsx (client, sticky header with status + actions)**

```typescript
"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { ArrowLeft, ExternalLink, Copy, Check, ChevronDown } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  closeTripGroupAction, publishTripGroupAction,
  reopenTripGroupAction, unpublishTripGroupAction,
} from "@/domains/trips/actions"
import type { TripGroupRow } from "@/domains/trips/repositories/trip-groups"
import { TripStatusBadge } from "./trip-status-badge"

export function TripHeader({ trip }: { trip: TripGroupRow }) {
  const router = useRouter()
  const [copied, setCopied] = useState(false)
  // NOTE: agency_id is used as a stand-in for agency slug in v1; see PR 4 polish task to swap for real slug.
  const publicHref = `/f/${trip.agency_id}/${trip.slug}`

  const copy = async () => {
    await navigator.clipboard.writeText(`${window.location.origin}${publicHref}`)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="sticky top-0 z-10 -mx-4 flex flex-wrap items-center gap-2 border-b border-border bg-background/95 px-4 py-3 backdrop-blur md:mx-0 md:px-0">
      <Link
        href="/trips"
        className="inline-flex size-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        aria-label="Voltar"
      >
        <ArrowLeft className="size-4" />
      </Link>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <h1 className="truncate text-base font-semibold">{trip.name}</h1>
          <TripStatusBadge status={trip.status} />
        </div>
        <p className="truncate text-xs text-muted-foreground">{trip.destination}</p>
      </div>

      <a
        href={publicHref}
        target="_blank"
        rel="noreferrer"
        className="hidden h-9 items-center gap-1.5 rounded-md border border-input bg-card px-3 text-xs font-medium hover:bg-muted sm:inline-flex"
      >
        <ExternalLink className="size-3.5" />
        Ver formulário
      </a>

      {trip.status !== "draft" && (
        <Button variant="outline" size="sm" onClick={copy}>
          {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
          {copied ? "Copiado" : "Copiar link"}
        </Button>
      )}

      {trip.status === "draft" && (
        <Button size="sm" onClick={async () => { await publishTripGroupAction(trip.id); router.refresh() }}>
          Publicar
        </Button>
      )}

      {trip.status === "capturing" && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm">
              Fechar captação
              <ChevronDown className="size-3.5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={async () => { await closeTripGroupAction(trip.id); router.refresh() }}>
              Fechar captação
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={async () => { await unpublishTripGroupAction(trip.id); router.refresh() }}
              className="text-destructive"
            >
              Despublicar (voltar para rascunho)
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}

      {trip.status === "closed" && (
        <Button size="sm" onClick={async () => { await reopenTripGroupAction(trip.id); router.refresh() }}>
          Reabrir captação
        </Button>
      )}
    </div>
  )
}
```

**Step 5: Overview tab page + view**

`src/app/(app)/trips/[tripId]/page.tsx`:

```typescript
import { notFound } from "next/navigation"
import { getTripGroup } from "@/domains/trips/services/trip-groups"
import { OverviewTab } from "@/views/trips/manage/overview/OverviewTab"

export default async function TripOverviewPage({ params }: {
  params: Promise<{ tripId: string }>
}) {
  const { tripId } = await params
  const trip = await getTripGroup(tripId)
  if (!trip) notFound()
  return <OverviewTab trip={trip} />
}
```

`src/views/trips/manage/overview/OverviewTab.tsx`:

```typescript
import Link from "next/link"
import type { TripGroupRow } from "@/domains/trips/repositories/trip-groups"
import { Button } from "@/components/ui/button"

function brl(cents: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100)
}
function fmt(d: string) {
  return new Date(d + "T00:00:00").toLocaleDateString("pt-BR")
}

export function OverviewTab({ trip }: { trip: TripGroupRow }) {
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-2">
        <div className="rounded-lg border border-border bg-card p-5">
          <h2 className="text-sm font-semibold">Próximos passos</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            {trip.status === "draft"
              ? "Adicione campos personalizados ao formulário público e clique em Publicar quando estiver pronto."
              : "Sua viagem está captando. Compartilhe o link público para receber manifestações de interesse."}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href={`/trips/${trip.id}?tab=form`}>Configurar formulário</Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <a href={`/f/${trip.agency_id}/${trip.slug}`} target="_blank" rel="noreferrer">
                Ver formulário
              </a>
            </Button>
          </div>
        </div>
      </div>
      <div className="rounded-lg border border-border bg-card p-5">
        <h2 className="text-sm font-semibold">Detalhes</h2>
        <dl className="mt-3 space-y-2 text-sm">
          <div><dt className="text-muted-foreground">Destino</dt><dd className="font-medium">{trip.destination}</dd></div>
          <div><dt className="text-muted-foreground">Ida</dt><dd className="font-medium">{fmt(trip.departure_date)}</dd></div>
          <div><dt className="text-muted-foreground">Volta</dt><dd className="font-medium">{fmt(trip.return_date)}</dd></div>
          <div><dt className="text-muted-foreground">Vagas</dt><dd className="font-medium">{trip.total_spots}</dd></div>
          <div><dt className="text-muted-foreground">Valor por pessoa</dt><dd className="font-medium">{brl(trip.price_per_person_cents)}</dd></div>
          <div><dt className="text-muted-foreground">Slug</dt><dd className="font-mono text-xs">{trip.slug}</dd></div>
        </dl>
      </div>
    </div>
  )
}
```

**Step 6: Commit**

```bash
git add src/app/\\(app\\)/trips/\\[tripId\\] src/components/trips/trip-header.tsx src/views/trips/manage/overview
git commit -m "feat(trips): management page layout, sticky header, overview tab"
```

### Task 2.12: Form builder tab

**Files:**
- Create: `src/components/trips/form-builder-field-card.tsx`
- Create: `src/components/trips/form-builder-add-sheet.tsx`
- Create: `src/views/trips/manage/form-builder/FormBuilderTab.tsx`
- Create: `src/app/(app)/trips/[tripId]/form/page.tsx`

**Step 1: Add Sheet component if missing**

```bash
npx shadcn@latest add sheet
```

**Step 2: form-builder-field-card.tsx**

```typescript
"use client"

import { ChevronUp, ChevronDown, Archive, Pencil } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { FormFieldRow } from "@/domains/trips/repositories/form-fields"

interface Props {
  field: FormFieldRow & { responseCount: number }
  onUp: () => void
  onDown: () => void
  onEdit: () => void
  onArchive: () => void
}

const typeLabel: Record<string, string> = {
  short_text: "Texto curto", long_text: "Texto longo", email: "Email",
  phone: "Telefone", number: "Número", date: "Data",
  single_choice: "Escolha única", multi_choice: "Múltipla escolha",
}

export function FormFieldCard({ field, onUp, onDown, onEdit, onArchive }: Props) {
  return (
    <div className="flex items-center gap-2 rounded-md border border-border bg-card p-3">
      <div className="flex flex-col">
        <Button variant="ghost" size="icon" className="size-6" onClick={onUp} aria-label="Mover para cima">
          <ChevronUp className="size-3.5" />
        </Button>
        <Button variant="ghost" size="icon" className="size-6" onClick={onDown} aria-label="Mover para baixo">
          <ChevronDown className="size-3.5" />
        </Button>
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate text-sm font-medium">{field.label}</span>
          {field.is_required && (
            <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium uppercase">Obrigatório</span>
          )}
          {field.responseCount > 0 && (
            <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium">
              {field.responseCount} resposta{field.responseCount === 1 ? "" : "s"}
            </span>
          )}
        </div>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {typeLabel[field.type] ?? field.type}
          {field.options ? ` · ${field.options.length} opções` : ""}
        </p>
      </div>
      <Button variant="ghost" size="icon" onClick={onEdit} aria-label="Editar">
        <Pencil className="size-3.5" />
      </Button>
      <Button variant="ghost" size="icon" onClick={onArchive} aria-label="Arquivar">
        <Archive className="size-3.5" />
      </Button>
    </div>
  )
}
```

**Step 3: form-builder-add-sheet.tsx (with all 8 types, options for choice types)**

```typescript
"use client"

import { useState, useTransition } from "react"
import { Plus, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { addFormFieldAction } from "@/domains/trips/actions"
import type { FormFieldType } from "@/domains/trips"

interface Props {
  tripId: string
  nextSortOrder: number
  onDone: () => void
}

const types: { value: FormFieldType; label: string }[] = [
  { value: "short_text", label: "Texto curto" },
  { value: "long_text", label: "Texto longo" },
  { value: "email", label: "Email" },
  { value: "phone", label: "Telefone" },
  { value: "number", label: "Número" },
  { value: "date", label: "Data" },
  { value: "single_choice", label: "Escolha única" },
  { value: "multi_choice", label: "Múltipla escolha" },
]

export function AddFieldSheet({ tripId, nextSortOrder, onDone }: Props) {
  const [type, setType] = useState<FormFieldType>("short_text")
  const [label, setLabel] = useState("")
  const [placeholder, setPlaceholder] = useState("")
  const [helpText, setHelpText] = useState("")
  const [required, setRequired] = useState(false)
  const [options, setOptions] = useState<{ value: string; label: string }[]>([])
  const [pending, startTransition] = useTransition()
  const needsOptions = type === "single_choice" || type === "multi_choice"

  const submit = () => {
    const formData = new FormData()
    formData.set("type", type)
    formData.set("label", label)
    formData.set("placeholder", placeholder)
    formData.set("helpText", helpText)
    formData.set("isRequired", required ? "on" : "")
    formData.set("sortOrder", String(nextSortOrder))
    if (needsOptions) formData.set("options", JSON.stringify(options))
    startTransition(async () => {
      const result = await addFormFieldAction(tripId, null, formData)
      if (!result?.error) onDone()
    })
  }

  return (
    <div className="space-y-4 pt-4">
      <div>
        <label className="text-sm font-medium">Tipo</label>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {types.map((t) => (
            <button
              key={t.value}
              type="button"
              onClick={() => setType(t.value)}
              className={`rounded-md border px-3 py-2 text-left text-sm ${
                type === t.value ? "border-primary bg-primary/10" : "border-border bg-card hover:bg-muted"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>
      <div>
        <label className="text-sm font-medium">Rótulo</label>
        <input value={label} onChange={(e) => setLabel(e.target.value)} maxLength={200}
          className="mt-1 h-10 w-full rounded-md border border-input bg-card px-3 text-sm" />
      </div>
      <div>
        <label className="text-sm font-medium">Placeholder (opcional)</label>
        <input value={placeholder} onChange={(e) => setPlaceholder(e.target.value)} maxLength={200}
          className="mt-1 h-10 w-full rounded-md border border-input bg-card px-3 text-sm" />
      </div>
      <div>
        <label className="text-sm font-medium">Texto de ajuda (opcional)</label>
        <input value={helpText} onChange={(e) => setHelpText(e.target.value)} maxLength={500}
          className="mt-1 h-10 w-full rounded-md border border-input bg-card px-3 text-sm" />
      </div>
      {needsOptions && (
        <div>
          <label className="text-sm font-medium">Opções</label>
          <div className="mt-2 space-y-2">
            {options.map((opt, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <input value={opt.value}
                  onChange={(e) => {
                    const next = [...options]
                    next[idx] = { ...opt, value: e.target.value }
                    setOptions(next)
                  }}
                  placeholder="valor" className="h-9 w-1/3 rounded-md border border-input bg-card px-2 text-xs" />
                <input value={opt.label}
                  onChange={(e) => {
                    const next = [...options]
                    next[idx] = { ...opt, label: e.target.value }
                    setOptions(next)
                  }}
                  placeholder="rótulo" className="h-9 flex-1 rounded-md border border-input bg-card px-2 text-xs" />
                <Button variant="ghost" size="icon" onClick={() => setOptions(options.filter((_, i) => i !== idx))}>
                  <Trash2 className="size-3.5" />
                </Button>
              </div>
            ))}
            <Button variant="outline" size="sm" onClick={() => setOptions([...options, { value: "", label: "" }])}>
              <Plus className="size-3.5" /> Adicionar opção
            </Button>
          </div>
        </div>
      )}
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={required} onChange={(e) => setRequired(e.target.checked)} />
        Campo obrigatório
      </label>
      <div className="flex justify-end gap-2 pt-2">
        <Button onClick={submit} disabled={pending || !label || (needsOptions && options.length === 0)}>
          {pending ? "Salvando…" : "Adicionar"}
        </Button>
      </div>
    </div>
  )
}
```

**Step 4: FormBuilderTab.tsx**

```typescript
"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Plus, RotateCcw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { FormFieldCard } from "@/components/trips/form-builder-field-card"
import { AddFieldSheet } from "@/components/trips/form-builder-add-sheet"
import type { FormFieldRow } from "@/domains/trips/repositories/form-fields"
import {
  archiveFormFieldAction, reinstateFormFieldAction, reorderFormFieldsAction,
} from "@/domains/trips/actions"

interface Props {
  tripId: string
  fields: (FormFieldRow & { responseCount: number })[]
}

export function FormBuilderTab({ tripId, fields }: Props) {
  const router = useRouter()
  const active = fields.filter((f) => !f.deleted_at)
  const archived = fields.filter((f) => f.deleted_at)

  const move = async (id: string, dir: -1 | 1) => {
    const idx = active.findIndex((f) => f.id === id)
    if (idx < 0) return
    const newIdx = idx + dir
    if (newIdx < 0 || newIdx >= active.length) return
    const next = [...active]
    const [item] = next.splice(idx, 1)
    next.splice(newIdx, 0, item)
    await reorderFormFieldsAction(tripId, next.map((f) => f.id))
    router.refresh()
  }

  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-dashed border-border bg-card/50 p-4 text-sm text-muted-foreground">
        Os 5 campos fixos (nome, email, telefone, quantidade, observações) já aparecem no formulário público.
      </div>

      <div className="space-y-3">
        {active.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border bg-card/50 p-6 text-center text-sm text-muted-foreground">
            Nenhum campo customizado. Os 5 fixos já estão ativos.
          </div>
        ) : (
          active.map((field) => (
            <FormFieldCard
              key={field.id}
              field={field}
              onUp={() => move(field.id, -1)}
              onDown={() => move(field.id, 1)}
              onEdit={() => { /* TODO: edit sheet in PR 3 */ }}
              onArchive={async () => { await archiveFormFieldAction(tripId, field.id); router.refresh() }}
            />
          ))
        )}
      </div>

      <div className="sticky bottom-0 -mx-4 border-t border-border bg-background/95 px-4 py-3 backdrop-blur md:mx-0 md:px-0">
        <Sheet>
          <SheetTrigger asChild>
            <Button>
              <Plus /> Adicionar campo
            </Button>
          </SheetTrigger>
          <SheetContent side="right" className="w-full sm:max-w-lg">
            <SheetHeader>
              <SheetTitle>Adicionar campo</SheetTitle>
            </SheetHeader>
            <AddFieldSheet tripId={tripId} nextSortOrder={active.length} onDone={() => router.refresh()} />
          </SheetContent>
        </Sheet>
      </div>

      {archived.length > 0 && (
        <details className="rounded-lg border border-border bg-card/50 p-4">
          <summary className="cursor-pointer text-sm font-medium">Campos arquivados ({archived.length})</summary>
          <div className="mt-3 space-y-2">
            {archived.map((field) => (
              <div key={field.id} className="flex items-center justify-between rounded-md border border-dashed border-border bg-background p-3 text-sm">
                <div>
                  <span className="font-medium">{field.label}</span>
                  <span className="ml-2 text-xs text-muted-foreground">{field.responseCount} resposta{field.responseCount === 1 ? "" : "s"}</span>
                </div>
                <Button variant="ghost" size="sm"
                  onClick={async () => { await reinstateFormFieldAction(tripId, field.id); router.refresh() }}>
                  <RotateCcw className="size-3.5" /> Restaurar
                </Button>
              </div>
            ))}
          </div>
        </details>
      )}
    </div>
  )
}
```

**Step 5: Form tab page**

`src/app/(app)/trips/[tripId]/form/page.tsx`:

```typescript
import { notFound } from "next/navigation"
import { getTripGroup } from "@/domains/trips/services/trip-groups"
import { getFormFields } from "@/domains/trips/services/form-fields"
import { FormBuilderTab } from "@/views/trips/manage/form-builder/FormBuilderTab"

export default async function TripFormPage({ params }: {
  params: Promise<{ tripId: string }>
}) {
  const { tripId } = await params
  const trip = await getTripGroup(tripId)
  if (!trip) notFound()
  const fields = await getFormFields(tripId)
  return <FormBuilderTab tripId={tripId} fields={fields} />
}
```

**Step 6: Commit**

```bash
git add src/app/\\(app\\)/trips/\\[tripId\\]/form src/views/trips/manage/form-builder src/components/trips
git commit -m "feat(trips): form builder tab with 8 field types, archive/restore, reorder"
```

### Task 2.13: Settings tab + public form page

**Files:**
- Create: `src/components/trips/trip-settings-form.tsx`
- Create: `src/views/trips/manage/settings/SettingsTab.tsx`
- Create: `src/app/(app)/trips/[tripId]/settings/page.tsx`
- Create: `src/components/trips/public-interest-form.tsx`
- Create: `src/app/(public)/layout.tsx`
- Create: `src/app/(public)/f/[agencySlug]/[tripSlug]/loading.tsx`
- Create: `src/app/(public)/f/[agencySlug]/[tripSlug]/not-found.tsx`
- Create: `src/app/(public)/f/[agencySlug]/[tripSlug]/page.tsx`

**Step 1: trip-settings-form.tsx**

```typescript
"use client"

import { useActionState } from "react"
import { Lock } from "lucide-react"
import type { updateTripGroupAction } from "@/domains/trips/actions"
import type { TripGroupRow } from "@/domains/trips/repositories/trip-groups"

interface Props {
  trip: TripGroupRow
  isPublished: boolean
  action: typeof updateTripGroupAction
}

function fmtBRL(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

const inputClass = "h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"

export function TripSettingsForm({ trip, isPublished, action }: Props) {
  const [state, formAction, pending] = useActionState(action, null)

  return (
    <form action={formAction} className="space-y-5 rounded-lg border border-border bg-card p-5">
      {state?.error && (
        <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {state.error}
        </div>
      )}
      <div className="space-y-2">
        <label htmlFor="name" className="text-sm font-medium">Nome do grupo</label>
        <input id="name" name="name" defaultValue={trip.name} minLength={2} maxLength={120} className={inputClass} />
      </div>
      <div className="space-y-2">
        <label htmlFor="destination" className="text-sm font-medium">Destino</label>
        <input id="destination" name="destination" defaultValue={trip.destination} minLength={2} maxLength={120} className={inputClass} />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="departureDate" className="text-sm font-medium">Data de ida</label>
          <input id="departureDate" name="departureDate" type="date" defaultValue={trip.departure_date} className={inputClass} />
        </div>
        <div className="space-y-2">
          <label htmlFor="returnDate" className="text-sm font-medium">Data de volta</label>
          <input id="returnDate" name="returnDate" type="date" defaultValue={trip.return_date} className={inputClass} />
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="totalSpots" className="text-sm font-medium">Vagas totais</label>
          <input id="totalSpots" name="totalSpots" type="number" min={1} defaultValue={trip.total_spots} className={inputClass} />
        </div>
        <div className="space-y-2">
          <label htmlFor="pricePerPerson" className="text-sm font-medium">Valor por pessoa</label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">R$</span>
            <input id="pricePerPerson" name="pricePerPerson" type="text" inputMode="decimal"
              defaultValue={fmtBRL(trip.price_per_person_cents)}
              onChange={(e) => {
                const d = e.target.value.replace(/\D/g, "")
                e.target.value = fmtBRL(Math.round(Number(d)))
              }}
              className="h-10 w-full rounded-md border border-input bg-background pl-10 pr-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring" />
          </div>
        </div>
      </div>
      <div className="space-y-2">
        <label htmlFor="coverImageUrl" className="text-sm font-medium">URL da imagem de capa (opcional)</label>
        <input id="coverImageUrl" name="coverImageUrl" type="url" defaultValue={trip.cover_image_url ?? ""} placeholder="https://exemplo.com/imagem.jpg" className={inputClass} />
      </div>
      <div className="space-y-2">
        <label htmlFor="publicDescription" className="text-sm font-medium">Descrição pública (opcional)</label>
        <textarea id="publicDescription" name="publicDescription" defaultValue={trip.public_description ?? ""} maxLength={2000} rows={4} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
      </div>
      <div className="space-y-2">
        <label htmlFor="interestDeadline" className="text-sm font-medium">Prazo para manifestações (opcional)</label>
        <input id="interestDeadline" name="interestDeadline" type="date" defaultValue={trip.interest_deadline ?? ""} className={inputClass} />
      </div>
      {isPublished && (
        <div className="flex items-start gap-2 rounded-md border border-border bg-muted/50 p-3 text-xs text-muted-foreground">
          <Lock className="mt-0.5 size-3.5 shrink-0" />
          <div>
            <p className="font-medium text-foreground">Slug e moeda travados após publicação</p>
            <p className="mt-0.5">A URL pública <span className="font-mono">/f/{trip.agency_id}/{trip.slug}</span> já pode ter sido compartilhada.</p>
          </div>
        </div>
      )}
      <div className="flex justify-end pt-2">
        <button type="submit" disabled={pending} className="inline-flex h-10 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50">
          {pending ? "Salvando…" : "Salvar alterações"}
        </button>
      </div>
    </form>
  )
}
```

**Step 2: SettingsTab.tsx**

```typescript
"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Trash2 } from "lucide-react"
import { TripSettingsForm } from "@/components/trips/trip-settings-form"
import { softDeleteTripGroupAction, updateTripGroupAction } from "@/domains/trips/actions"
import type { TripGroupRow } from "@/domains/trips/repositories/trip-groups"

export function SettingsTab({ trip }: { trip: TripGroupRow }) {
  const router = useRouter()
  const isPublished = trip.status !== "draft"
  const [confirmingDelete, setConfirmingDelete] = useState(false)

  return (
    <div className="space-y-8">
      <TripSettingsForm
        trip={trip}
        isPublished={isPublished}
        action={updateTripGroupAction.bind(null, trip.id)}
      />
      <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-5">
        <h2 className="text-sm font-semibold text-destructive">Zona de perigo</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Excluir a viagem a remove da sua lista. O histórico de submissões é preservado internamente.
        </p>
        {confirmingDelete ? (
          <div className="mt-3 flex items-center gap-2">
            <button
              onClick={async () => { await softDeleteTripGroupAction(trip.id) }}
              className="inline-flex h-9 items-center rounded-md bg-destructive px-3 text-sm font-medium text-destructive-foreground hover:bg-destructive/90"
            >
              Confirmar exclusão
            </button>
            <button onClick={() => setConfirmingDelete(false)} className="inline-flex h-9 items-center rounded-md border border-input bg-card px-3 text-sm font-medium hover:bg-muted">
              Cancelar
            </button>
          </div>
        ) : (
          <button onClick={() => setConfirmingDelete(true)} className="mt-3 inline-flex h-9 items-center gap-2 rounded-md border border-destructive/30 bg-card px-3 text-sm font-medium text-destructive hover:bg-destructive/10">
            <Trash2 className="size-3.5" /> Excluir viagem
          </button>
        )}
      </div>
    </div>
  )
}
```

**Step 3: Settings page**

`src/app/(app)/trips/[tripId]/settings/page.tsx`:

```typescript
import { notFound } from "next/navigation"
import { getTripGroup } from "@/domains/trips/services/trip-groups"
import { SettingsTab } from "@/views/trips/manage/settings/SettingsTab"

export default async function TripSettingsPage({ params }: {
  params: Promise<{ tripId: string }>
}) {
  const { tripId } = await params
  const trip = await getTripGroup(tripId)
  if (!trip) notFound()
  return <SettingsTab trip={trip} />
}
```

**Step 4: public-interest-form.tsx (UI only — submission wiring in PR 3)**

```typescript
"use client"

import { useState } from "react"
import type { FormFieldRow } from "@/domains/trips/repositories/form-fields"
import type { TripGroupRow } from "@/domains/trips/repositories/trip-groups"

interface Props {
  trip: TripGroupRow
  fields: FormFieldRow[]
}

function FieldInput({ field }: { field: FormFieldRow }) {
  const base = "h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
  switch (field.type) {
    case "long_text":
      return <textarea name={`field_${field.id}`} placeholder={field.placeholder ?? ""} required={field.is_required} rows={4} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
    case "number":
      return <input type="number" name={`field_${field.id}`} placeholder={field.placeholder ?? ""} required={field.is_required} className={base} />
    case "date":
      return <input type="date" name={`field_${field.id}`} required={field.is_required} className={base} />
    case "email":
      return <input type="email" name={`field_${field.id}`} placeholder={field.placeholder ?? ""} required={field.is_required} className={base} />
    case "phone":
      return <input type="tel" name={`field_${field.id}`} placeholder={field.placeholder ?? "(11) 99999-9999"} required={field.is_required} className={base} />
    case "single_choice":
      return (
        <div className="space-y-2">
          {field.options?.map((opt) => (
            <label key={opt.value} className="flex items-center gap-2 text-sm">
              <input type="radio" name={`field_${field.id}`} value={opt.value} required={field.is_required} />
              {opt.label}
            </label>
          ))}
        </div>
      )
    case "multi_choice":
      return (
        <div className="space-y-2">
          {field.options?.map((opt) => (
            <label key={opt.value} className="flex items-center gap-2 text-sm">
              <input type="checkbox" name={`field_${field.id}`} value={opt.value} />
              {opt.label}
            </label>
          ))}
        </div>
      )
    default:
      return <input type="text" name={`field_${field.id}`} placeholder={field.placeholder ?? ""} required={field.is_required} className={base} />
  }
}

export function PublicInterestForm({ trip, fields }: Props) {
  // PR 3 wires the actual submission. v1: UI only, no-op submit shows confirmation.
  void trip
  const [submitted, setSubmitted] = useState(false)
  const submitNoop = (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitted(true)
  }

  if (submitted) {
    return (
      <div className="rounded-lg border border-border bg-card p-6 text-center">
        <h2 className="text-lg font-semibold">Recebemos seu interesse!</h2>
        <p className="mt-1 text-sm text-muted-foreground">A agência entrará em contato em breve.</p>
      </div>
    )
  }

  return (
    <form onSubmit={submitNoop} className="space-y-5 rounded-lg border border-border bg-card p-6">
      <h2 className="text-base font-semibold">Demonstrar interesse</h2>
      <div className="space-y-2">
        <label htmlFor="full_name" className="text-sm font-medium">Nome completo</label>
        <input id="full_name" name="full_name" required minLength={2} maxLength={120} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" />
      </div>
      <div className="space-y-2">
        <label htmlFor="email" className="text-sm font-medium">Email</label>
        <input id="email" name="email" type="email" required maxLength={255} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" />
      </div>
      <div className="space-y-2">
        <label htmlFor="phone" className="text-sm font-medium">Telefone (com DDD)</label>
        <input id="phone" name="phone" type="tel" required minLength={8} maxLength={20} placeholder="(11) 99999-9999" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" />
      </div>
      <div className="space-y-2">
        <label htmlFor="party_size" className="text-sm font-medium">Quantas pessoas vão com você?</label>
        <input id="party_size" name="party_size" type="number" min={1} max={99} defaultValue={1} required className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" />
      </div>
      <div className="space-y-2">
        <label htmlFor="notes" className="text-sm font-medium">Observações (opcional)</label>
        <textarea id="notes" name="notes" maxLength={1000} rows={3} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
      </div>
      {fields.length > 0 && (
        <div className="space-y-4 border-t border-border pt-4">
          {fields.map((field) => (
            <div key={field.id} className="space-y-2">
              <label className="text-sm font-medium">
                {field.label}
                {field.is_required && <span className="ml-1 text-destructive">*</span>}
              </label>
              {field.help_text && <p className="text-xs text-muted-foreground">{field.help_text}</p>}
              <FieldInput field={field} />
            </div>
          ))}
        </div>
      )}
      <button type="submit" className="inline-flex h-10 w-full items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90">
        Quero participar
      </button>
    </form>
  )
}
```

**Step 5: Public layout**

`src/app/(public)/layout.tsx`:

```typescript
import Link from "next/link"

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex h-14 max-w-2xl items-center px-4">
          <Link href="/" className="flex items-center gap-2" aria-label="TripKit">
            <div className="flex size-6 items-center justify-center rounded-[6px] bg-primary text-primary-foreground">
              <span className="text-[11px] font-bold leading-none">T</span>
            </div>
            <span className="text-[13px] font-semibold tracking-tight text-foreground">TripKit</span>
          </Link>
        </div>
      </header>
      <main>{children}</main>
    </div>
  )
}
```

**Step 6: Loading and not-found for public route**

`src/app/(public)/f/[agencySlug]/[tripSlug]/loading.tsx`:

```typescript
export default function Loading() {
  return (
    <div className="mx-auto max-w-2xl space-y-4 px-4 py-8">
      <div className="h-8 w-2/3 animate-pulse rounded-md bg-muted" />
      <div className="h-4 w-full animate-pulse rounded-md bg-muted" />
      <div className="h-4 w-5/6 animate-pulse rounded-md bg-muted" />
      <div className="mt-6 space-y-3">
        {[1, 2, 3, 4].map((i) => <div key={i} className="h-10 w-full animate-pulse rounded-md bg-muted" />)}
      </div>
    </div>
  )
}
```

`src/app/(public)/f/[agencySlug]/[tripSlug]/not-found.tsx`:

```typescript
import Link from "next/link"

export default function NotFound() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-16 text-center">
      <h1 className="text-2xl font-semibold">Viagem não encontrada</h1>
      <p className="mt-2 text-sm text-muted-foreground">Esta viagem não está disponível ou o link está incorreto.</p>
      <Link href="/" className="mt-4 inline-block text-sm text-primary hover:underline">Voltar para o início</Link>
    </div>
  )
}
```

**Step 7: Public form page (with gating)**

`src/app/(public)/f/[agencySlug]/[tripSlug]/page.tsx`:

```typescript
import { notFound } from "next/navigation"
import { getPublicFormBundle } from "@/domains/trips/services/public-form"
import { PublicInterestForm } from "@/components/trips/public-interest-form"

function fmt(d: string) {
  return new Date(d + "T00:00:00").toLocaleDateString("pt-BR")
}

export default async function PublicFormPage({ params }: {
  params: Promise<{ agencySlug: string; tripSlug: string }>
}) {
  const { agencySlug, tripSlug } = await params
  const bundle = await getPublicFormBundle(agencySlug, tripSlug)
  if (!bundle) notFound()
  const { trip, fields } = bundle

  if (trip.status === "draft") notFound()
  if (trip.status === "closed") {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <h1 className="text-2xl font-semibold">{trip.name}</h1>
        <p className="mt-3 text-sm text-muted-foreground">Inscrições encerradas.</p>
      </div>
    )
  }
  if (trip.interest_deadline && new Date(trip.interest_deadline) < new Date()) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <h1 className="text-2xl font-semibold">{trip.name}</h1>
        <p className="mt-3 text-sm text-muted-foreground">Prazo para manifestações encerrado.</p>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      {trip.cover_image_url && (
        <div className="mb-6 h-48 w-full rounded-lg bg-cover bg-center" style={{ backgroundImage: `url(${trip.cover_image_url})` }} aria-hidden />
      )}
      <header>
        <p className="text-xs uppercase tracking-wide text-muted-foreground">{trip.destination}</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">{trip.name}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{fmt(trip.departure_date)} → {fmt(trip.return_date)}</p>
        {trip.public_description && (
          <p className="mt-4 whitespace-pre-line text-sm text-foreground/80">{trip.public_description}</p>
        )}
      </header>
      <div className="mt-8">
        <PublicInterestForm trip={trip} fields={fields} />
      </div>
    </div>
  )
}
```

**Step 8: Commit**

```bash
git add src/app/\\(app\\)/trips/\\[tripId\\]/settings src/views/trips/manage/settings src/components/trips src/app/\\(public\\)
git commit -m "feat(trips): settings tab with danger zone, public form page with gating"
```

### Task 2.14: Apply the migration and smoke test

**Step 1: Push the database**

```bash
supabase db push --project-ref ifbbedmqvieusatmzpnr
```

**Step 2: Verify in Supabase dashboard**

5 tables visible; RLS enabled; RPC visible with anon + authenticated grants.

**Step 3: Smoke test**

```bash
npm run dev
```

- Log in
- Go to `/trips` → empty state shows
- Click "Criar viagem" → fill form → submit → redirects to `/trips/[id]`
- Click "Formulário público" tab → add a field
- Click "Ver formulário" header link → opens `/f/.../...` → form renders with the custom field
- Submissions still don't persist (PR 3)

**Step 4: Commit any pending**

```bash
git status
# if anything: git add . && git commit -m "chore: PR 2 verification tweaks"
```

---

# PR 3 — Leads + Public Submission

**Scope:** Public form actually persists via `submit_public_interest` RPC; submissions tab in management page; mini-pipeline of lead status; submissions drawer with cross-trip traveler context; WhatsApp shortcut. **Validates:** anonymous user submits the public form, owner sees the submission in the management page, can transition status, drawer shows cross-trip context, WhatsApp link opens correctly.

### Task 3.1: Add leads domain (schemas, repos, services, pipeline constant)

**Files:**
- Create: `src/domains/leads/services/lead-pipeline.ts`
- Create: `src/domains/leads/schemas/submission.ts`
- Create: `src/domains/leads/repositories/submissions.ts`
- Create: `src/domains/leads/repositories/status-history.ts`
- Create: `src/domains/leads/services/submissions.ts`
- Create: `src/domains/leads/queryKeys.ts`
- Create: `src/domains/leads/index.ts`

**Step 1: Create folders**

```bash
mkdir -p src/domains/leads/schemas src/domains/leads/repositories src/domains/leads/services
```

**Step 2: lead-pipeline.ts (the LEAD_STAGES constant)**

```typescript
export interface LeadStage {
  key: string
  label: string
  order: number
  isTerminal: boolean
  isWon: boolean
  isLost: boolean
}

export const LEAD_STAGES: LeadStage[] = [
  { key: "new", label: "Novo", order: 1, isTerminal: false, isWon: false, isLost: false },
  { key: "contacted", label: "Contactado", order: 2, isTerminal: false, isWon: false, isLost: false },
  { key: "negotiating", label: "Em negociação", order: 3, isTerminal: false, isWon: false, isLost: false },
  { key: "won", label: "Fechado", order: 4, isTerminal: true, isWon: true, isLost: false },
  { key: "lost", label: "Perdido", order: 5, isTerminal: true, isWon: false, isLost: true },
]

export const LEAD_STAGE_KEYS = LEAD_STAGES.map((s) => s.key) as [string, ...string[]]

export function getStage(key: string): LeadStage | undefined {
  return LEAD_STAGES.find((s) => s.key === key)
}

export function statusLabel(key: string): string {
  return getStage(key)?.label ?? key
}
```

**Step 3: schemas/submission.ts**

```typescript
import { z } from "zod"
import { publicSubmissionSchema } from "@/domains/travelers/schemas/traveler"

export const submissionStatusEnum = z.enum(["new", "contacted", "negotiating", "won", "lost"])
export type SubmissionStatus = z.infer<typeof submissionStatusEnum>

export const publicSubmissionPayloadSchema = z.object({
  fixed: publicSubmissionSchema,
  custom: z.record(z.string(), z.unknown()).default({}),
})

export type PublicSubmissionPayload = z.infer<typeof publicSubmissionPayloadSchema>

export const updateSubmissionStatusSchema = z.object({
  submissionId: z.string().uuid(),
  toStatus: submissionStatusEnum,
})
```

**Step 4: repositories/submissions.ts**

```typescript
import "server-only"
import { createClient } from "@/integrations/supabase/server"

export interface SubmissionRow {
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

export interface SubmissionWithTraveler extends SubmissionRow {
  travelers: { id: string; full_name: string; email: string; phone: string }
}

export async function selectSubmissionsByTrip(tripGroupId: string) {
  const supabase = await createClient()
  const { data, error } = await supabase.from("trip_submissions")
    .select("*, travelers(id, full_name, email, phone)")
    .eq("trip_group_id", tripGroupId)
    .order("submitted_at", { ascending: false })
  if (error) throw error
  return (data ?? []) as SubmissionWithTraveler[]
}

export async function selectSubmissionsByTraveler(travelerId: string, excludeTripId?: string) {
  const supabase = await createClient()
  let query = supabase.from("trip_submissions")
    .select("id, trip_group_id, status, submitted_at, trip_groups!inner(name, slug, agency_id)")
    .eq("traveler_id", travelerId)
    .order("submitted_at", { ascending: false })
  if (excludeTripId) query = query.neq("trip_group_id", excludeTripId)
  const { data, error } = await query
  if (error) throw error
  return data ?? []
}

export async function selectSubmissionById(id: string) {
  const supabase = await createClient()
  const { data, error } = await supabase.from("trip_submissions")
    .select("*, travelers(*)")
    .eq("id", id)
    .single()
  if (error) throw error
  return data as SubmissionWithTraveler
}

export async function getSubmissionStats(tripGroupId: string) {
  const supabase = await createClient()
  const { data, error } = await supabase.from("trip_submissions")
    .select("status, party_size")
    .eq("trip_group_id", tripGroupId)
  if (error) throw error
  const rows = data ?? []
  const total = rows.length
  const won = rows.filter((r) => r.status === "won").length
  const partySizeSum = rows.reduce((acc, r) => acc + r.party_size, 0)
  return {
    total,
    won,
    conversionRate: total > 0 ? won / total : 0,
    partySizeSum,
  }
}
```

**Step 5: repositories/status-history.ts**

```typescript
import "server-only"
import { createClient } from "@/integrations/supabase/server"

export interface StatusHistoryRow {
  id: string
  submission_id: string
  from_status: string | null
  to_status: string
  changed_by_user_id: string | null
  changed_at: string
}

export async function selectStatusHistory(submissionId: string) {
  const supabase = await createClient()
  const { data, error } = await supabase.from("submission_status_history")
    .select("*")
    .eq("submission_id", submissionId)
    .order("changed_at", { ascending: false })
  if (error) throw error
  return (data ?? []) as StatusHistoryRow[]
}
```

**Step 6: services/submissions.ts**

```typescript
import "server-only"
import {
  getSubmissionStats, selectSubmissionById, selectSubmissionsByTrip, selectSubmissionsByTraveler,
  type SubmissionWithTraveler,
} from "../repositories/submissions"
import { selectStatusHistory } from "../repositories/status-history"

export async function listSubmissions(tripGroupId: string) {
  return await selectSubmissionsByTrip(tripGroupId)
}

export async function getSubmission(tripGroupId: string, submissionId: string) {
  const sub = await selectSubmissionById(submissionId)
  if (sub.trip_group_id !== tripGroupId) throw new Error("forbidden")
  return sub
}

export async function getOtherSubmissionsForTraveler(travelerId: string, excludeTripId: string) {
  return await selectSubmissionsByTraveler(travelerId, excludeTripId)
}

export async function getStatusHistory(submissionId: string) {
  return await selectStatusHistory(submissionId)
}

export async function getStats(tripGroupId: string) {
  return await getSubmissionStats(tripGroupId)
}

export function isInitialSubmission(row: SubmissionWithTraveler) {
  return row.status === "new"
}
```

**Step 7: queryKeys.ts + index.ts**

```typescript
// queryKeys.ts
export const leadKeys = {
  all: ["leads"] as const,
  byTrip: (tripId: string) => [...leadKeys.all, "byTrip", tripId] as const,
  detail: (submissionId: string) => [...leadKeys.all, "detail", submissionId] as const,
  history: (submissionId: string) => [...leadKeys.all, "history", submissionId] as const,
  travelerSubs: (travelerId: string) => [...leadKeys.all, "travelerSubs", travelerId] as const,
  stats: (tripId: string) => [...leadKeys.all, "stats", tripId] as const,
}
```

```typescript
// index.ts
export * from "./schemas/submission"
export * from "./queryKeys"
export { LEAD_STAGES, LEAD_STAGE_KEYS, getStage, statusLabel, type LeadStage } from "./services/lead-pipeline"
```

**Step 8: Commit**

```bash
git add src/domains/leads/
git commit -m "feat(leads): add domain with pipeline constant, schemas, repos, services"
```

### Task 3.2: Add leads server actions

**Files:**
- Create: `src/domains/leads/actions.ts`

**Step 1: Full actions file**

```typescript
"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/integrations/supabase/server"
import { getCurrentUserId } from "@/domains/_shared/current-agency"
import { updateSubmissionStatusSchema } from "./schemas/submission"

export async function updateSubmissionStatusAction(submissionId: string, formData: FormData) {
  const parsed = updateSubmissionStatusSchema.parse({
    submissionId,
    toStatus: String(formData.get("toStatus") ?? ""),
  })

  const supabase = await createClient()
  const userId = await getCurrentUserId()

  const { data: current, error: readErr } = await supabase
    .from("trip_submissions")
    .select("status, trip_group_id")
    .eq("id", submissionId)
    .single()
  if (readErr || !current) throw new Error("submission_not_found")

  const { error: updateErr } = await supabase
    .from("trip_submissions")
    .update({ status: parsed.toStatus })
    .eq("id", submissionId)
  if (updateErr) throw updateErr

  await supabase.from("submission_status_history").insert({
    submission_id: submissionId,
    from_status: current.status,
    to_status: parsed.toStatus,
    changed_by_user_id: userId,
  })

  revalidatePath(`/trips/${current.trip_group_id}`)
}

export async function bulkUpdateSubmissionStatusAction(
  submissionIds: string[],
  toStatus: string,
  tripId: string
) {
  const supabase = await createClient()
  const userId = await getCurrentUserId()
  const { data: rows, error: readErr } = await supabase
    .from("trip_submissions")
    .select("id, status")
    .in("id", submissionIds)
  if (readErr) throw readErr
  for (const row of rows ?? []) {
    if (row.status === toStatus) continue
    await supabase.from("trip_submissions").update({ status: toStatus }).eq("id", row.id)
    await supabase.from("submission_status_history").insert({
      submission_id: row.id,
      from_status: row.status,
      to_status: toStatus,
      changed_by_user_id: userId,
    })
  }
  revalidatePath(`/trips/${tripId}`)
}
```

**Step 2: Commit**

```bash
git add src/domains/leads/actions.ts
git commit -m "feat(leads): add server actions for status transitions (single + bulk)"
```

### Task 3.3: Wire public form to the RPC

**Files:**
- Modify: `src/components/trips/public-interest-form.tsx`

**Step 1: Replace the no-op submit with the RPC call**

The full file is rewritten to:
1. Track form state with `useTransition`
2. On submit, build the `{ fixed, custom }` payload from FormData
3. Call `supabase.rpc("submit_public_interest", { p_agency_slug, p_trip_slug, p_payload })`
4. Show the success state

```typescript
"use client"

import { useState, useTransition } from "react"
import { createClient } from "@/integrations/supabase/client"
import type { FormFieldRow } from "@/domains/trips/repositories/form-fields"
import type { TripGroupRow } from "@/domains/trips/repositories/trip-groups"
import { publicSubmissionPayloadSchema } from "@/domains/leads"

interface Props {
  trip: TripGroupRow
  fields: FormFieldRow[]
  agencySlug: string
}

function FieldInput({ field }: { field: FormFieldRow }) {
  const base = "h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
  switch (field.type) {
    case "long_text":
      return <textarea name={`field_${field.id}`} placeholder={field.placeholder ?? ""} required={field.is_required} rows={4} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
    case "number":
      return <input type="number" name={`field_${field.id}`} placeholder={field.placeholder ?? ""} required={field.is_required} className={base} />
    case "date":
      return <input type="date" name={`field_${field.id}`} required={field.is_required} className={base} />
    case "email":
      return <input type="email" name={`field_${field.id}`} placeholder={field.placeholder ?? ""} required={field.is_required} className={base} />
    case "phone":
      return <input type="tel" name={`field_${field.id}`} placeholder={field.placeholder ?? "(11) 99999-9999"} required={field.is_required} className={base} />
    case "single_choice":
      return (
        <div className="space-y-2">
          {field.options?.map((opt) => (
            <label key={opt.value} className="flex items-center gap-2 text-sm">
              <input type="radio" name={`field_${field.id}`} value={opt.value} required={field.is_required} />
              {opt.label}
            </label>
          ))}
        </div>
      )
    case "multi_choice":
      return (
        <div className="space-y-2">
          {field.options?.map((opt) => (
            <label key={opt.value} className="flex items-center gap-2 text-sm">
              <input type="checkbox" name={`field_${field.id}`} value={opt.value} />
              {opt.label}
            </label>
          ))}
        </div>
      )
    default:
      return <input type="text" name={`field_${field.id}`} placeholder={field.placeholder ?? ""} required={field.is_required} className={base} />
  }
}

function extractCustomValues(formData: FormData, fields: FormFieldRow[]): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const field of fields) {
    const key = `field_${field.id}`
    if (field.type === "multi_choice") {
      out[field.id] = formData.getAll(key)
    } else if (field.type === "single_choice") {
      out[field.id] = formData.get(key) ?? null
    } else {
      out[field.id] = formData.get(key) ?? null
    }
  }
  return out
}

export function PublicInterestForm({ trip, fields, agencySlug }: Props) {
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const supabase = createClient()

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError(null)
    const formData = new FormData(e.currentTarget)
    const fixed = {
      full_name: String(formData.get("full_name") ?? ""),
      email: String(formData.get("email") ?? ""),
      phone: String(formData.get("phone") ?? ""),
      party_size: Number(formData.get("party_size") ?? 1),
      notes: formData.get("notes") ? String(formData.get("notes")) : undefined,
    }
    const custom = extractCustomValues(formData, fields)
    const parsed = publicSubmissionPayloadSchema.safeParse({ fixed, custom })
    if (!parsed.success) {
      setError("Verifique os campos e tente novamente.")
      return
    }
    startTransition(async () => {
      const { data, error: rpcErr } = await supabase.rpc("submit_public_interest", {
        p_agency_slug: agencySlug,
        p_trip_slug: trip.slug,
        p_payload: parsed.data,
      })
      if (rpcErr || !data) {
        setError("Não foi possível enviar. Tente novamente em instantes.")
        return
      }
      setSubmitted(true)
    })
  }

  if (submitted) {
    return (
      <div className="rounded-lg border border-border bg-card p-6 text-center">
        <h2 className="text-lg font-semibold">Recebemos seu interesse!</h2>
        <p className="mt-1 text-sm text-muted-foreground">A agência entrará em contato em breve.</p>
      </div>
    )
  }

  return (
    <form onSubmit={submit} className="space-y-5 rounded-lg border border-border bg-card p-6">
      <h2 className="text-base font-semibold">Demonstrar interesse</h2>
      {error && (
        <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </div>
      )}
      <div className="space-y-2">
        <label htmlFor="full_name" className="text-sm font-medium">Nome completo</label>
        <input id="full_name" name="full_name" required minLength={2} maxLength={120} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" />
      </div>
      <div className="space-y-2">
        <label htmlFor="email" className="text-sm font-medium">Email</label>
        <input id="email" name="email" type="email" required maxLength={255} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" />
      </div>
      <div className="space-y-2">
        <label htmlFor="phone" className="text-sm font-medium">Telefone (com DDD)</label>
        <input id="phone" name="phone" type="tel" required minLength={8} maxLength={20} placeholder="(11) 99999-9999" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" />
      </div>
      <div className="space-y-2">
        <label htmlFor="party_size" className="text-sm font-medium">Quantas pessoas vão com você?</label>
        <input id="party_size" name="party_size" type="number" min={1} max={99} defaultValue={1} required className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" />
      </div>
      <div className="space-y-2">
        <label htmlFor="notes" className="text-sm font-medium">Observações (opcional)</label>
        <textarea id="notes" name="notes" maxLength={1000} rows={3} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
      </div>
      {fields.length > 0 && (
        <div className="space-y-4 border-t border-border pt-4">
          {fields.map((field) => (
            <div key={field.id} className="space-y-2">
              <label className="text-sm font-medium">
                {field.label}
                {field.is_required && <span className="ml-1 text-destructive">*</span>}
              </label>
              {field.help_text && <p className="text-xs text-muted-foreground">{field.help_text}</p>}
              <FieldInput field={field} />
            </div>
          ))}
        </div>
      )}
      <button type="submit" disabled={pending} className="inline-flex h-10 w-full items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50">
        {pending ? "Enviando…" : "Quero participar"}
      </button>
    </form>
  )
}
```

**Step 2: Pass `agencySlug` from the public form page**

Modify `src/app/(public)/f/[agencySlug]/[tripSlug]/page.tsx` — pass the slug down to the form:

```typescript
<PublicInterestForm trip={trip} fields={fields} agencySlug={agencySlug} />
```

**Step 3: Commit**

```bash
git add src/components/trips/public-interest-form.tsx src/app/\\(public\\)/f/\\[agencySlug\\]/\\[tripSlug\\]/page.tsx
git commit -m "feat(public): wire public form to submit_public_interest RPC with client validation"
```

### Task 3.4: Submissions tab + row + status pipeline UI

**Files:**
- Create: `src/components/trips/submission-row.tsx`
- Create: `src/views/trips/manage/submissions/SubmissionsTab.tsx`
- Create: `src/app/(app)/trips/[tripId]/submissions/page.tsx`

**Step 1: submission-row.tsx**

```typescript
"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { MoreHorizontal, MessageCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { LEAD_STAGES, statusLabel, type SubmissionWithTraveler } from "@/domains/leads"
import { updateSubmissionStatusAction } from "@/domains/leads/actions"

function fmt(d: string) {
  return new Date(d).toLocaleString("pt-BR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })
}

function whatsappLink(phone: string, name: string) {
  const digits = phone.replace(/\D/g, "")
  const text = encodeURIComponent(`Oi ${name.split(" ")[0]}, tudo bem?`)
  return `https://wa.me/55${digits}?text=${text}`
}

interface Props {
  submission: SubmissionWithTraveler
  tripId: string
  onOpen: (id: string) => void
}

export function SubmissionRow({ submission, tripId, onOpen }: Props) {
  const router = useRouter()
  const t = submission.travelers
  const customCount = Object.keys(submission.custom_field_values ?? {}).length

  return (
    <div className="flex items-center gap-2 border-b border-border px-4 py-3 last:border-0 hover:bg-muted/30">
      <button onClick={() => onOpen(submission.id)} className="min-w-0 flex-1 text-left">
        <div className="flex items-center gap-2">
          <span className="truncate text-sm font-medium">{t.full_name}</span>
          <Badge variant={submission.status === "new" ? "default" : "secondary"} className="text-[10px]">
            {statusLabel(submission.status)}
          </Badge>
          {customCount > 0 && (
            <span className="rounded bg-muted px-1.5 py-0.5 text-[10px]">
              {customCount} custom
            </span>
          )}
        </div>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
          <span>{t.email}</span>
          <span>{t.phone}</span>
          <span>{submission.party_size} pessoa{submission.party_size === 1 ? "" : "s"}</span>
          <span>{fmt(submission.submitted_at)}</span>
        </div>
      </button>
      <a
        href={whatsappLink(t.phone, t.full_name)}
        target="_blank"
        rel="noreferrer"
        className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
        aria-label="Abrir conversa no WhatsApp"
      >
        <MessageCircle className="size-4" />
      </a>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label="Mais ações">
            <MoreHorizontal className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {LEAD_STAGES.map((stage) => (
            <DropdownMenuItem
              key={stage.key}
              disabled={stage.key === submission.status}
              onClick={async () => {
                const fd = new FormData()
                fd.set("toStatus", stage.key)
                await updateSubmissionStatusAction(submission.id, fd)
                router.refresh()
              }}
            >
              Mover para {stage.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
```

**Step 2: SubmissionsTab.tsx**

```typescript
"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { SubmissionRow } from "@/components/trips/submission-row"
import { SubmissionsDrawer } from "@/components/trips/submissions-drawer"
import type { SubmissionWithTraveler } from "@/domains/leads"
import { LEAD_STAGES, statusLabel } from "@/domains/leads"

interface Props {
  tripId: string
  initialSubmissions: SubmissionWithTraveler[]
}

export function SubmissionsTab({ tripId, initialSubmissions }: Props) {
  const router = useRouter()
  const [openId, setOpenId] = useState<string | null>(null)
  const [filter, setFilter] = useState<string | null>(null)
  const [query, setQuery] = useState("")

  const filtered = initialSubmissions.filter((s) => {
    if (filter && s.status !== filter) return false
    if (query) {
      const q = query.toLowerCase()
      const t = s.travelers
      if (!t.full_name.toLowerCase().includes(q) && !t.email.toLowerCase().includes(q)) return false
    }
    return true
  })

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar por nome ou email…"
          className="h-9 w-64 rounded-md border border-input bg-card px-3 text-sm"
        />
        <div className="flex flex-wrap gap-1">
          <button
            onClick={() => setFilter(null)}
            className={`rounded-md px-2.5 py-1 text-xs ${!filter ? "bg-muted font-medium" : "text-muted-foreground hover:bg-muted/50"}`}
          >
            Todos ({initialSubmissions.length})
          </button>
          {LEAD_STAGES.map((s) => {
            const count = initialSubmissions.filter((sub) => sub.status === s.key).length
            return (
              <button
                key={s.key}
                onClick={() => setFilter(s.key)}
                className={`rounded-md px-2.5 py-1 text-xs ${filter === s.key ? "bg-muted font-medium" : "text-muted-foreground hover:bg-muted/50"}`}
              >
                {statusLabel(s.key)} ({count})
              </button>
            )
          })}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border bg-card/50 p-8 text-center text-sm text-muted-foreground">
          {initialSubmissions.length === 0
            ? "Nenhum interesse registrado ainda. Compartilhe o link público para começar a captar."
            : "Nenhuma submissão corresponde ao filtro."}
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-border bg-card">
          {filtered.map((s) => (
            <SubmissionRow key={s.id} submission={s} tripId={tripId} onOpen={setOpenId} />
          ))}
        </div>
      )}

      <SubmissionsDrawer
        tripId={tripId}
        submissionId={openId}
        onClose={() => { setOpenId(null); router.refresh() }}
      />
    </div>
  )
}
```

**Step 3: Submissions page**

`src/app/(app)/trips/[tripId]/submissions/page.tsx`:

```typescript
import { notFound } from "next/navigation"
import { getTripGroup } from "@/domains/trips/services/trip-groups"
import { listSubmissions } from "@/domains/leads/services/submissions"
import { SubmissionsTab } from "@/views/trips/manage/submissions/SubmissionsTab"

export default async function TripSubmissionsPage({ params }: {
  params: Promise<{ tripId: string }>
}) {
  const { tripId } = await params
  const trip = await getTripGroup(tripId)
  if (!trip) notFound()
  const submissions = await listSubmissions(tripId)
  return <SubmissionsTab tripId={tripId} initialSubmissions={submissions} />
}
```

**Step 4: Commit**

```bash
git add src/components/trips/submission-row.tsx src/views/trips/manage/submissions src/app/\\(app\\)/trips/\\[tripId\\]/submissions
git commit -m "feat(leads): submissions tab with list, filters, status pipeline dropdown, WhatsApp shortcut"
```

### Task 3.5: Submissions drawer with cross-trip context

**Files:**
- Create: `src/components/trips/submissions-drawer.tsx`

**Step 1: Full drawer file**

```typescript
"use client"

import { useEffect, useState } from "react"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { ExternalLink, MessageCircle, Clock } from "lucide-react"
import { LEAD_STAGES, statusLabel, type SubmissionWithTraveler } from "@/domains/leads"
import { updateSubmissionStatusAction } from "@/domains/leads/actions"

interface OtherSubmission {
  id: string
  trip_group_id: string
  status: string
  submitted_at: string
  trip_groups: { name: string; slug: string; agency_id: string }
}

interface StatusHistoryRow {
  id: string
  from_status: string | null
  to_status: string
  changed_at: string
  changed_by_user_id: string | null
}

interface Props {
  tripId: string
  submissionId: string | null
  onClose: () => void
}

function fmt(d: string) {
  return new Date(d).toLocaleString("pt-BR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })
}

function whatsappLink(phone: string, name: string) {
  const digits = phone.replace(/\D/g, "")
  return `https://wa.me/55${digits}?text=${encodeURIComponent(`Oi ${name.split(" ")[0]}, tudo bem?`)}`
}

export function SubmissionsDrawer({ tripId, submissionId, onClose }: Props) {
  const [submission, setSubmission] = useState<SubmissionWithTraveler | null>(null)
  const [others, setOthers] = useState<OtherSubmission[]>([])
  const [history, setHistory] = useState<StatusHistoryRow[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!submissionId) {
      setSubmission(null); setOthers([]); setHistory([])
      return
    }
    setLoading(true)
    Promise.all([
      fetch(`/api/submissions/${submissionId}`).then((r) => r.json()),
    ]).then(([data]) => {
      setSubmission(data.submission)
      setOthers(data.others)
      setHistory(data.history)
    }).finally(() => setLoading(false))
  }, [submissionId])

  const open = !!submissionId

  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>Detalhes do lead</SheetTitle>
        </SheetHeader>
        {loading && <p className="mt-4 text-sm text-muted-foreground">Carregando…</p>}
        {submission && (
          <div className="mt-4 space-y-6">
            <section className="space-y-2">
              <h3 className="text-xs font-semibold uppercase text-muted-foreground">Contato</h3>
              <p className="text-sm font-medium">{submission.travelers.full_name}</p>
              <p className="text-xs text-muted-foreground">{submission.travelers.email}</p>
              <p className="text-xs text-muted-foreground">{submission.travelers.phone}</p>
              <div className="flex flex-wrap gap-2 pt-2">
                <Button asChild size="sm" variant="outline">
                  <a href={whatsappLink(submission.travelers.phone, submission.travelers.full_name)} target="_blank" rel="noreferrer">
                    <MessageCircle className="size-3.5" /> WhatsApp
                  </a>
                </Button>
              </div>
            </section>

            {others.length > 0 && (
              <section className="space-y-2">
                <h3 className="text-xs font-semibold uppercase text-muted-foreground">Outras viagens</h3>
                <div className="space-y-1.5">
                  {others.map((o) => (
                    <a
                      key={o.id}
                      href={`/trips/${o.trip_group_id}?tab=submissions`}
                      className="flex items-center justify-between rounded-md border border-border bg-background p-2.5 text-sm transition-colors hover:bg-muted/50"
                    >
                      <div>
                        <p className="font-medium">{o.trip_groups.name}</p>
                        <p className="text-xs text-muted-foreground">{fmt(o.submitted_at)}</p>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        {statusLabel(o.status)}
                        <ExternalLink className="size-3" />
                      </div>
                    </a>
                  ))}
                </div>
              </section>
            )}

            <section className="space-y-2">
              <h3 className="text-xs font-semibold uppercase text-muted-foreground">Manifestação</h3>
              <p className="text-sm">{submission.party_size} pessoa{submission.party_size === 1 ? "" : "s"}</p>
              {submission.notes && <p className="text-xs text-muted-foreground">{submission.notes}</p>}
              {Object.keys(submission.custom_field_values ?? {}).length > 0 && (
                <dl className="mt-2 space-y-1.5 text-sm">
                  {Object.entries(submission.custom_field_values).map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-2 border-b border-border pb-1.5 last:border-0">
                      <dt className="text-muted-foreground">{k.slice(0, 8)}…</dt>
                      <dd className="font-medium">{Array.isArray(v) ? v.join(", ") : String(v ?? "—")}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </section>

            <section className="space-y-2">
              <h3 className="text-xs font-semibold uppercase text-muted-foreground">Status</h3>
              <div className="flex flex-wrap gap-1.5">
                {LEAD_STAGES.map((s) => (
                  <button
                    key={s.key}
                    onClick={async () => {
                      const fd = new FormData()
                      fd.set("toStatus", s.key)
                      await updateSubmissionStatusAction(submission.id, fd)
                      onClose()
                    }}
                    disabled={s.key === submission.status}
                    className={`rounded-md border px-2.5 py-1 text-xs ${
                      s.key === submission.status
                        ? "border-primary bg-primary/10 font-medium text-primary"
                        : "border-border bg-card hover:bg-muted"
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </section>

            {history.length > 0 && (
              <section className="space-y-2">
                <h3 className="text-xs font-semibold uppercase text-muted-foreground">Histórico</h3>
                <ul className="space-y-1.5 text-xs text-muted-foreground">
                  {history.map((h) => (
                    <li key={h.id} className="flex items-center gap-1.5">
                      <Clock className="size-3" />
                      <span>{h.from_status ? statusLabel(h.from_status) : "(início)"} → {statusLabel(h.to_status)}</span>
                      <span>· {fmt(h.changed_at)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <p className="text-[10px] text-muted-foreground">trip: {tripId.slice(0, 8)}…</p>
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}
```

**Step 2: Add the API route to fetch submission + others + history**

`src/app/api/submissions/[submissionId]/route.ts`:

```typescript
import { NextResponse } from "next/server"
import { createClient } from "@/integrations/supabase/server"
import { getSubmission, getOtherSubmissionsForTraveler, getStatusHistory } from "@/domains/leads/services/submissions"

export async function GET(_req: Request, { params }: { params: Promise<{ submissionId: string }> }) {
  const { submissionId } = await params
  const supabase = await createClient()
  const { data: claims } = await supabase.auth.getClaims()
  if (!claims?.claims) return NextResponse.json({ error: "unauthenticated" }, { status: 401 })

  try {
    const submission = await getSubmission("", submissionId)
    // Refetch with trip check (the service throws on mismatch, but we need tripId from submission)
    const [others, history] = await Promise.all([
      getOtherSubmissionsForTraveler(submission.traveler_id, submission.trip_group_id),
      getStatusHistory(submissionId),
    ])
    return NextResponse.json({ submission, others, history })
  } catch {
    return NextResponse.json({ error: "not_found" }, { status: 404 })
  }
}
```

**Note:** The `getSubmission` service has a trip-mismatch guard. For the API route, the user can already see the submission list scoped to the agency, so the trip mismatch check is enforced at the RLS level. Simplify the call:

```typescript
// Cleaner: bypass the trip check in the service; rely on RLS
import { selectSubmissionById } from "@/domains/leads/repositories/submissions"
const submission = await selectSubmissionById(submissionId)
const [others, history] = await Promise.all([
  getOtherSubmissionsForTraveler(submission.traveler_id, submission.trip_group_id),
  getStatusHistory(submissionId),
])
return NextResponse.json({ submission, others, history })
```

**Step 3: Commit**

```bash
git add src/components/trips/submissions-drawer.tsx src/app/api/submissions
git commit -m "feat(leads): submissions drawer with cross-trip context, status pipeline, history"
```

### Task 3.6: Update overview tab to show submission stats

**Files:**
- Modify: `src/views/trips/manage/overview/OverviewTab.tsx`

**Step 1: Fetch stats server-side and render metrics**

Replace the file with:

```typescript
import Link from "next/link"
import type { TripGroupRow } from "@/domains/trips/repositories/trip-groups"
import { getStats } from "@/domains/leads/services/submissions"
import { Button } from "@/components/ui/button"

function brl(cents: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100)
}
function fmt(d: string) {
  return new Date(d + "T00:00:00").toLocaleDateString("pt-BR")
}

export async function OverviewTab({ trip }: { trip: TripGroupRow }) {
  const stats = await getStats(trip.id)
  const occupancyPct = trip.total_spots > 0
    ? Math.min(100, Math.round((stats.partySizeSum / trip.total_spots) * 100))
    : 0

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-2">
        <div className="rounded-lg border border-border bg-card p-5">
          <h2 className="text-sm font-semibold">Próximos passos</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            {trip.status === "draft"
              ? "Adicione campos personalizados ao formulário público e clique em Publicar quando estiver pronto."
              : "Sua viagem está captando. Compartilhe o link público para receber manifestações de interesse."}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href={`/trips/${trip.id}?tab=form`}>Configurar formulário</Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <a href={`/f/${trip.agency_id}/${trip.slug}`} target="_blank" rel="noreferrer">
                Ver formulário
              </a>
            </Button>
          </div>
        </div>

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
                {brl(stats.won * trip.price_per_person_cents)}
              </dd>
            </div>
          </dl>
        </div>
      </div>
      <div className="rounded-lg border border-border bg-card p-5">
        <h2 className="text-sm font-semibold">Detalhes</h2>
        <dl className="mt-3 space-y-2 text-sm">
          <div><dt className="text-muted-foreground">Destino</dt><dd className="font-medium">{trip.destination}</dd></div>
          <div><dt className="text-muted-foreground">Ida</dt><dd className="font-medium">{fmt(trip.departure_date)}</dd></div>
          <div><dt className="text-muted-foreground">Volta</dt><dd className="font-medium">{fmt(trip.return_date)}</dd></div>
          <div><dt className="text-muted-foreground">Vagas</dt><dd className="font-medium">{trip.total_spots}</dd></div>
          <div><dt className="text-muted-foreground">Valor por pessoa</dt><dd className="font-medium">{brl(trip.price_per_person_cents)}</dd></div>
          <div><dt className="text-muted-foreground">Slug</dt><dd className="font-mono text-xs">{trip.slug}</dd></div>
        </dl>
      </div>
    </div>
  )
}
```

**Step 2: Update the page to await the async component**

`src/app/(app)/trips/[tripId]/page.tsx` — change `<OverviewTab trip={trip} />` to `{await OverviewTab({ trip })}` OR keep the same signature but mark the component as async. Async Server Components are supported in App Router; just call as is — Next.js handles the await.

**Step 3: Commit**

```bash
git add src/views/trips/manage/overview
git commit -m "feat(trips): overview tab shows submission stats (submissions, won, occupancy, revenue)"
```

### Task 3.7: Smoke test

**Step 1: Run the dev server**

```bash
npm run dev
```

**Step 2: End-to-end test**

1. Log in as agency owner
2. Create a trip via `/trips/new` (capture the id from URL)
3. Add a custom form field (e.g., "Data de nascimento", date, required)
4. Click "Publicar" in the header
5. Copy the public URL, open in incognito
6. Fill the form (anônimo), submit
7. Back in the owner session, open the trip → Submissões tab → see the new lead
8. Click the row → drawer opens
9. Click a status in the drawer to transition
10. Verify the status badge updates
11. Click the WhatsApp icon → opens `wa.me/55...` in new tab

**Step 3: Verify in Supabase dashboard**

- `trip_submissions` has 1 row
- `travelers` has 1 row
- `submission_status_history` has 2+ rows (initial + transition)

**Step 4: Lint + build**

```bash
npm run lint
npm run build
```

Expected: no errors, no warnings about unused imports.

**Step 5: Commit any pending**

```bash
git status
# if anything: git add . && git commit -m "chore: PR 3 verification tweaks"
```

---

# PR 4 — Polish + Hard-Launch

**Scope:** Slug inline edit, agency_slug propagation (fix the `agency_id`-in-URL stand-in), real E2E smoke via Supabase, accessibility, skeletons for tabs, AGENTS.md update, README update. **Validates:** `npm run lint && npm run test && npm run build` all green; production deploy; end-to-end smoke from a fresh user.

### Task 4.1: Propagate `agency_slug` to the management page so the URL is correct

**Files:**
- Modify: `src/domains/trips/repositories/trip-groups.ts` (add a join in `selectTripGroupById`)
- Modify: `src/domains/trips/services/trip-groups.ts` (return enriched trip)
- Modify: `src/components/trips/trip-header.tsx` (use the slug, not the id)
- Modify: `src/components/trips/empty-state.tsx` and others using `/f/${agency_id}/...`

**Step 1: Enrich the repository return with agency slug**

In `selectTripGroupById`, change to:

```typescript
export async function selectTripGroupById(id: string) {
  const supabase = await createClient()
  const { data, error } = await supabase.from("trip_groups")
    .select("*, agencies!inner(slug)")
    .eq("id", id)
    .is("deleted_at", null)
    .single()
  if (error) throw error
  return data as TripGroupRow & { agencies: { slug: string } }
}
```

**Step 2: Update TripGroupRow consumers**

The trip objects now have an `agencies: { slug: string }` field. The TripHeader, OverviewTab, and SettingsTab use the old stand-in `/f/${agency_id}/${slug}`. Update them to use `agencies.slug`:

In each file, change references like:

```typescript
const publicHref = `/f/${trip.agency_id}/${trip.slug}`
```

to:

```typescript
const publicHref = `/f/${trip.agencies.slug}/${trip.slug}`
```

Search the codebase for `/f/${.*\.agency_id}/` and update all occurrences.

**Step 3: Commit**

```bash
git add .
git commit -m "fix(trips): use real agency_slug in public URL (not agency_id stand-in)"
```

### Task 4.2: Slug inline edit

**Files:**
- Modify: `src/components/trips/trip-settings-form.tsx`

**Step 1: Add a slug input with edit-on-focus flow**

Add a new section just below the existing fields, **only shown when `trip.status === 'draft'`** (slug is immutable after publish):

```typescript
{!isPublished && (
  <div className="space-y-2">
    <label htmlFor="slug" className="text-sm font-medium">Slug da URL pública</label>
    <div className="flex items-center gap-2">
      <span className="text-xs text-muted-foreground">/f/{trip.agencies?.slug}/</span>
      <input
        id="slug"
        name="slug"
        defaultValue={trip.slug}
        maxLength={120}
        pattern="[a-z0-9-]+"
        className="h-10 flex-1 rounded-md border border-input bg-background px-3 font-mono text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
      />
    </div>
    <p className="text-xs text-muted-foreground">Apenas letras minúsculas, números e hífens. Após publicar, não pode ser alterado.</p>
  </div>
)}
```

**Step 2: Update `updateTripGroupSettings` to accept slug**

In `src/domains/trips/schemas/trip-group.ts`, add `slug` to the update schema:

```typescript
export const updateTripGroupSchema = createTripGroupSchema.partial().extend({
  coverImageUrl: z.string().url().max(2000).nullable().optional(),
  publicDescription: z.string().max(2000).nullable().optional(),
  interestDeadline: z.coerce.date().nullable().optional(),
  slug: z.string().min(2).max(120).regex(/^[a-z0-9-]+$/).optional(),
})
```

In `src/domains/trips/services/trip-groups.ts`, update the function to handle slug:

```typescript
if (parsed.slug !== undefined) update.slug = parsed.slug
```

Also enforce uniqueness: in the service, before saving, if slug changed, call `checkSlugUnique` to ensure no collision. If collision, throw a recoverable error.

**Step 3: Wire the action**

In `src/domains/trips/actions.ts`, add `slug` to the `updateTripGroupAction` payload handling:

```typescript
slug: formData.get("slug") ? String(formData.get("slug")) : undefined,
```

**Step 4: Commit**

```bash
git add .
git commit -m "feat(trips): inline slug edit (only when status=draft, immutable after publish)"
```

### Task 4.3: Loading skeletons for submissions and form tabs

**Files:**
- Modify: `src/app/(app)/trips/[tripId]/loading.tsx` (already exists from PR 2 — expand)

**Step 1: Add per-tab skeleton helpers**

Create `src/views/trips/manage/_shared/tab-skeleton.tsx`:

```typescript
import { Skeleton } from "@/components/ui/skeleton"

export function FormBuilderSkeleton() {
  return (
    <div className="space-y-3">
      {[1, 2, 3].map((i) => <Skeleton key={i} className="h-16 w-full" />)}
    </div>
  )
}

export function SubmissionsSkeleton() {
  return (
    <div className="space-y-2">
      <Skeleton className="h-9 w-64" />
      {[1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-16 w-full" />)}
    </div>
  )
}

export function SettingsSkeleton() {
  return <Skeleton className="h-96 w-full" />
}
```

These can be used inside each tab page via `if (!data) return <Skeleton />` or via Next.js `loading.tsx` (Suspense boundary).

**Step 2: Use per-tab loading files**

Create `src/app/(app)/trips/[tripId]/form/loading.tsx`, `submissions/loading.tsx`, `settings/loading.tsx` — each imports the relevant skeleton. Next.js Suspense will show them while the page data loads.

**Step 3: Commit**

```bash
git add .
git commit -m "feat(trips): per-tab loading skeletons matching real layout"
```

### Task 4.4: Accessibility pass

**Scope:** Verify each new screen has proper focus management, ARIA labels, and screen-reader-friendly structure.

**Files:**
- Modify: `src/components/trips/form-builder-add-sheet.tsx` (focus the first input on open)
- Modify: `src/components/trips/trip-header.tsx` (announce status changes via aria-live)
- Modify: `src/app/(public)/f/[agencySlug]/[tripSlug]/page.tsx` (page-level h1 only, subheadings proper)

**Step 1: Add aria-live region to trip header**

```typescript
<div aria-live="polite" className="sr-only">
  Status atualizado para {tripGroupStatusLabel(trip.status)}
</div>
```

**Step 2: Ensure all interactive icons have aria-labels**

Already in place from PR 2. Verify in the audit pass.

**Step 3: Tab nav is keyboard-navigable**

`Link` elements are keyboard-accessible by default. The tab order is left-to-right via DOM order. Verify with a manual Tab walk-through.

**Step 4: Commit**

```bash
git add .
git commit -m "feat(trips): a11y pass (aria-live, focus management, label audit)"
```

### Task 4.5: Add Jest tests for service-layer business logic

**Files:**
- Create: `src/domains/trips/services/__tests__/trip-groups.test.ts`
- Create: `src/domains/leads/services/__tests__/lead-pipeline.test.ts`

**Step 1: trip-groups.test.ts**

```typescript
import { tripGroupStatusLabel } from "../trip-groups"

describe("tripGroupStatusLabel", () => {
  it("returns Portuguese label for each status", () => {
    expect(tripGroupStatusLabel("draft")).toBe("Rascunho")
    expect(tripGroupStatusLabel("capturing")).toBe("Captando")
    expect(tripGroupStatusLabel("closed")).toBe("Encerrada")
  })
})
```

**Step 2: lead-pipeline.test.ts**

```typescript
import { LEAD_STAGES, getStage, statusLabel, LEAD_STAGE_KEYS } from "../lead-pipeline"

describe("LEAD_STAGES", () => {
  it("contains exactly 5 stages in order", () => {
    expect(LEAD_STAGES).toHaveLength(5)
    expect(LEAD_STAGES.map((s) => s.key)).toEqual(["new", "contacted", "negotiating", "won", "lost"])
  })

  it("marks won and lost as terminal", () => {
    expect(getStage("won")?.isTerminal).toBe(true)
    expect(getStage("lost")?.isTerminal).toBe(true)
    expect(getStage("new")?.isTerminal).toBe(false)
  })

  it("LEAD_STAGE_KEYS is a tuple usable in zod enums", () => {
    expect(LEAD_STAGE_KEYS[0]).toBe("new")
  })
})

describe("statusLabel", () => {
  it("returns Portuguese label", () => {
    expect(statusLabel("new")).toBe("Novo")
    expect(statusLabel("contacted")).toBe("Contactado")
  })
  it("returns the key for unknown stages (defensive)", () => {
    expect(statusLabel("unknown_key")).toBe("unknown_key")
  })
})
```

**Step 3: Run tests**

```bash
npm run test
```

Expected: 2 test files, 6+ passing.

**Step 4: Commit**

```bash
git add .
git commit -m "test: add unit tests for trips service and leads pipeline"
```

### Task 4.6: Update AGENTS.md with new patterns

**Files:**
- Modify: `AGENTS.md`

**Step 1: Append the new patterns section**

Add to AGENTS.md (under the existing "Coding Style & Naming Conventions" or as a new section):

```markdown
## Domain Architecture

- Three product domains for trip group feature: `src/domains/trips/`, `src/domains/leads/`, `src/domains/travelers/`. Each follows: `index.ts` (lean barrel — schemas, types, constants, queryKeys only), `queryKeys.ts`, `actions.ts` (server actions), `schemas/`, `repositories/`, `services/`.
- **Lean barrel rule**: `index.ts` must NOT re-export `actions`, repositories, services, or Supabase clients. Consumers import from `@/domains/<name>` for client-safe types and from `@/domains/<name>/actions` for server actions.
- **Public form submission** goes through the `submit_public_interest` RPC (`security definer`). Direct `anon` INSERT is denied by RLS.
- **Lead status** is hard-coded in `LEAD_STAGES` constant (v1). DB column `trip_submissions.status` is `text` with no CHECK — allows v2 per-agency customization.
```

**Step 2: Commit**

```bash
git add AGENTS.md
git commit -m "docs: update AGENTS.md with trip group domain patterns"
```

### Task 4.7: Final verification

**Step 1: Lint**

```bash
npm run lint
```

Expected: no errors.

**Step 2: Test**

```bash
npm run test
```

Expected: all green, coverage report shows the new services covered.

**Step 3: Build**

```bash
npm run build
```

Expected: build succeeds, all routes pre-render or are correctly marked dynamic.

**Step 4: Manual end-to-end smoke (fresh user)**

```bash
npm run dev
```

1. Sign up a brand new account at `/login` (creates new agency)
2. Land on `/dashboard`
3. Click "Criar viagem" → fill the 7 fields → submit
4. Land on `/trips/[id]`
5. Form builder tab → add 1-2 fields
6. Public form tab → click "Ver formulário" → opens `/f/.../...`
7. Submit the public form in an incognito window
8. Back in the owner session → Submissões tab → see the lead
9. Drawer opens → click "Contactado" → badge updates
10. Settings tab → soft-delete the trip
11. `/trips` → trip no longer in the list
12. Re-create it; verify the workflow runs cleanly

**Step 5: Commit any final fixes**

```bash
git status
git add .
git commit -m "chore: PR 4 final verification fixes"
```

---

# Out of Scope (v1)

The following are **deliberately** not in this feature and will land in subsequent iterations:

| Area | Why deferred |
|---|---|
| **Bookings entity** (post-`won` payment, document, reminder management) | New domain `src/domains/bookings/` with 4 tables. Owner clicks "Criar booking" from a `won` submission drawer. See Appendix A. |
| **CSV export of submissions** | Trivial button + format. Land in v1.1. |
| **Real-time updates** (Supabase Realtime for submissions list) | Owner refreshes for now. v2. |
| **Email/SMS confirmations** to leads | SMTP infra. v2. |
| **Email/SMS notifications** to owner on new submission | Same. v2. |
| **File upload** for form fields | Out by design (covered in Q1). |
| **Conditional logic in forms** ("if X then show Y") | Out by design (covered in Q6). |
| **Multi-step form builder wizard** | Single page works for 8 types. v2 if requested. |
| **Drag-and-drop reordering** of form fields | Setas cobrem. v2 if requested. |
| **Subdomain routing** (`<agency>.tripkit.com`) | Path-based for v1. v2. |
| **Agency switching for multi-membership users** | Already in `docs/plans/2026-05-30-supabase-auth-multi-agency-design.md` future list. |
| **Pipeline feature** (transitions `capturing → negotiating → attention → confirmed`) | These statuses exist in the schema but no UI yet. v2. |
| **Custom lead pipelines per agency** | `trip_submissions.status` is `text` (no CHECK) so this is a v2 add: `lead_pipelines` + `lead_stages` tables + `agencies.lead_pipeline_id` FK. |
| **i18n of microcopy** | UI is pt-BR. `next-intl` or similar in v2. |
| **Migrating existing PT routes** (`/grupos`, `/clientes`, etc.) to English | See Appendix C. Separate refactor PR. |

---

# Appendix A — Bookings (Future Domain)

When a `trip_submission` reaches status `won`, the agency needs a place to manage the post-contract workflow: payments, documents, reminders, additional passengers. This is intentionally out of scope for the current feature but documented here for the next iteration.

### Data Model (sketch — for the future PR)

```
bookings
  id uuid PK
  trip_group_id uuid FK
  primary_contact_traveler_id uuid FK  -- the lead
  agency_id uuid FK                     -- denormalized for RLS performance
  source_submission_id uuid FK          -- the originating submission
  status text  -- 'active' | 'cancelled' | 'completed'
  total_amount_cents bigint
  paid_amount_cents bigint default 0
  passengers_count int
  notes text
  created_at, updated_at

booking_passengers          -- M2M bookings ↔ travelers
  booking_id uuid FK
  traveler_id uuid FK
  role text  -- 'primary' | 'companion' | 'child'
  PK (booking_id, traveler_id)

booking_payments
  id uuid PK
  booking_id uuid FK
  amount_cents bigint
  due_date date
  paid_date timestamptz?
  method text  -- 'pix' | 'credit_card' | 'bank_transfer' | 'cash'
  status text  -- 'pending' | 'paid' | 'overdue' | 'cancelled'
  external_ref text?
  created_at, updated_at

booking_documents           -- per passenger, not per booking
  id uuid PK
  booking_id uuid FK
  traveler_id uuid FK
  document_type text  -- 'passport' | 'rg' | 'cpf' | 'vaccination_card' | 'other'
  file_url text?
  expires_at date?
  status text  -- 'requested' | 'received' | 'approved' | 'rejected'
  created_at, updated_at

booking_reminders
  id uuid PK
  booking_id uuid FK
  channel text  -- 'email' | 'whatsapp' | 'sms'
  send_at timestamptz
  template_key text
  payload jsonb
  status text  -- 'scheduled' | 'sent' | 'failed' | 'cancelled'
  sent_at timestamptz?
  created_at
```

### Where it lives in the UI

- New sidebar entry: `/bookings` (replaces `/recebimentos` placeholder)
- `/bookings` = list of all bookings (active, cancelled, completed)
- `/bookings/[id]` = detail with 4 tabs: Resumo, Passageiros, Pagamentos, Documentos, Lembretes
- Submission drawer (when `status === 'won'`): CTA "Criar booking" + status badge "Booking ativa" if already created
- Dashboard cards ("Recebimentos no mês", "Pagamentos atrasados") read from `bookings` + `booking_payments`

### Why the current feature doesn't include it

- The submission pipeline (`new → contacted → negotiating → won | lost`) is generic — it works for any "interest → close" workflow.
- The booking pipeline is a different beast: it tracks money, documents, time-bound events.
- Splitting concerns now (per AGENTS.md domain anatomy) means a future `bookings` domain can be developed without touching the trip group feature.

---

# Appendix B — Genericness Evolution (Group → Individual Travel Agency)

The v1 of this feature is opinionated for **group trip agencies** (Jalapão em grupo, Cartagena em grupo, etc.). This is a strong niche in the Brazilian market. The schema leaves room to serve individual/corporate agencies via additive changes — **not** a refactor.

### What's already generic (zero work to do)

- `agencies` + `agency_members` — multi-tenant
- `travelers` — individual identity, model-agnostic
- `trip_submissions` + pipeline (`new → contacted → negotiating → won | lost`) — universal "interest → close" workflow
- Form builder — works for any form
- Slug-based public URLs — same shape for any product

### What's group-specific (and how to evolve)

| v1 (group-only) | v1.1 (allow individual) | v2 (rename table) |
|---|---|---|
| `trip_groups.total_spots NOT NULL` | Allow NULL, default 1 for non-group | Rename `trip_groups` → `trips` |
| `trip_submissions.party_size NOT NULL DEFAULT 1` | Already nullable-friendly | No change |
| UI in management page assumes group occupancy | Hide occupancy card when `total_spots IS NULL` | No change |

The migration to v1.1 is a single `alter table trip_groups alter column total_spots drop not null;` plus UI conditional rendering. **Zero refactor of the trip group code**.

The v2 rename is one `alter table trip_groups rename to trips;` plus policy/FK updates. Again, no refactor of business logic.

### What's NOT in scope of genericness

- "Itinerary builder" for individual trips (custom day-by-day planning). That's a different product, not a generalization of this one.
- B2B corporate travel (approval workflows, expense reports, travel policies). Different product.
- Hotel-only or ticket-only sales. Different product.

If TripKit ever needs to be "for every kind of travel agency", that's a separate product strategy decision. v1 commits to the group-trip niche, which is large enough to sustain a product on its own.

---

# Appendix C — i18n Routes Migration (Discovery)

Per Q12, this feature ships with English routes (`/trips`, `/trips/new`, `/trips/[tripId]`, `/f/[agencySlug]/[tripSlug]`) to prepare for internationalization. The existing PT routes (`/grupos`, `/clientes`, `/recebimentos`, `/configuracoes`) remain untouched in this PR.

### Discovery: items for a future refactor PR

| Current (PT) | Target (EN) | Notes |
|---|---|---|
| `/grupos` (placeholder) | (deleted — replaced by `/trips`) | Done in PR 2 of this feature |
| `/clientes` (placeholder) | `/clients` | Keep as placeholder; rename when the Clients feature ships |
| `/recebimentos` (placeholder) | `/payments` (or `/bookings` once the bookings domain lands) | Decide alongside the bookings PR |
| `/configuracoes` (placeholder) | `/settings` | Keep as placeholder for now |
| Sidebar entry "Configurações" | "Settings" | Trivial |

### Migration approach (when the time comes)

1. Ship the new EN routes side-by-side with PT (both work)
2. Add 301 redirects from PT → EN
3. Update sidebar to point to EN
4. After a grace period, remove the PT routes

Or, the simpler approach: do it all in one PR when the affected features ship (Clientes, Recebimentos/Bookings, Configurações).

### i18n beyond routes

- Microcopy in pt-BR throughout (toasts, error messages, placeholders). Out of scope to translate in v1.
- Date/number formatting via `Intl` (already used in the codebase).
- `next-intl` or similar for full i18n. Out of scope.

