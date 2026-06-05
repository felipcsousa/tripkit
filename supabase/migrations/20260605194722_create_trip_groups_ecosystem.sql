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
