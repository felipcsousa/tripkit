-- ============================================================================
-- lead_notes — free-form notes attached to a trip_submissions row.
-- ----------------------------------------------------------------------------
-- Design source: docs/superpowers/specs/2026-07-07-lead-editing-and-notes-design.md
-- RLS pattern inherited from 20260605194722_create_trip_groups_ecosystem.sql.
-- File layout inherited from 20260701150000_create_message_templates.sql.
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
