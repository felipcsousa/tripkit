-- ============================================================================
-- Payments MVP-1 — payment_plans + payment_installments + RPC + backfill
-- ----------------------------------------------------------------------------
-- Released as a single migration because the function, view, tables, and
-- backfill are mutually dependent: the RPC inserts into both tables, the view
-- reads from payment_installments, and the backfill assumes the tables exist.
--
-- Design source: docs/plans/2026-06-18-payments-mvp-design.md (read from
-- commit 73928fc; not yet merged to main as of this migration).
-- ----------------------------------------------------------------------------
-- Conventions inherited from prior migrations:
--   - Idempotent: drop-then-create policies; create or replace view + function.
--   - RLS uses public.get_my_agency_ids() helper (avoid recursion on
--     agency_members; introduced in 20260606115730).
--   - Functions: security definer + set search_path = public.
--   - *_cents columns are bigint (BRL sums can overflow int4).
--   - currency is char(3) (ISO 4217 snapshot of trip_groups.currency).
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Enums
-- ----------------------------------------------------------------------------

do $$ begin
  create type public.payment_method as enum (
    'pix', 'credit_card', 'boleto', 'transfer', 'cash', 'other'
  );
exception when duplicate_object then null;
end $$;

-- 'overdue' is intentionally NOT in this enum. It is computed by
-- payment_installments_with_status (pending AND due_date < current_date)
-- and exposed as text. Storing it would risk drift between the source
-- (due_date) and the snapshot (status) — design choice per docs/plans/
-- 2026-06-18-payments-mvp-design.md §"'overdue' (computado em view)".
do $$ begin
  create type public.payment_installment_status as enum (
    'pending', 'paid', 'canceled'
  );
exception when duplicate_object then null;
end $$;

-- ----------------------------------------------------------------------------
-- 2. Tables
-- ----------------------------------------------------------------------------

create table if not exists public.payment_plans (
  id                  uuid primary key default gen_random_uuid(),
  submission_id       uuid not null references public.trip_submissions(id) on delete cascade,
  agency_id           uuid not null references public.agencies(id) on delete cascade,
  trip_group_id       uuid references public.trip_groups(id) on delete restrict,
  total_cents         bigint not null check (total_cents > 0),
  currency            char(3) not null default 'BRL',
  deposit_cents       bigint not null default 0 check (deposit_cents >= 0),
  installment_count   integer not null check (installment_count >= 1),
  first_due_date      date not null,
  payment_method      public.payment_method not null,
  notes               text,
  archived_at         timestamptz,
  created_at          timestamptz not null default now(),
  created_by          uuid references public.profiles(id),
  unique (submission_id),
  check (installment_count = 1 or deposit_cents < total_cents)
);

create table if not exists public.payment_installments (
  id                uuid primary key default gen_random_uuid(),
  payment_plan_id   uuid not null references public.payment_plans(id) on delete cascade,
  position          integer not null check (position >= 1),
  due_date          date not null,
  amount_cents      bigint not null check (amount_cents > 0),
  status            public.payment_installment_status not null default 'pending',
  paid_at           timestamptz,
  paid_amount_cents bigint check (paid_amount_cents is null or paid_amount_cents > 0),
  paid_method       public.payment_method,
  receipt_url       text,
  notes             text,
  unique (payment_plan_id, position)
);

-- ----------------------------------------------------------------------------
-- 3. Indexes
-- ----------------------------------------------------------------------------

-- agency_id lookup covers most RLS-driven reads.
create index if not exists idx_payment_plans_agency
  on public.payment_plans(agency_id);

-- trip_group_id lookup: filtered by trip and PostgREST joins to trip_groups.
create index if not exists idx_payment_plans_trip_group
  on public.payment_plans(trip_group_id);

-- For "installments of plan X" joins from RLS policies and the UI.
create index if not exists idx_payment_installments_plan
  on public.payment_installments(payment_plan_id);

-- For /receivables KPIs: "pending AND due_date in [range]" is the hot path.
-- Partial on status = 'pending' keeps the index small (paid/canceled rows
-- are never scanned by the overdue/this-month queries).
create index if not exists idx_payment_installments_due_pending
  on public.payment_installments(due_date)
  where status = 'pending';

-- ----------------------------------------------------------------------------
-- 4. View: payment_installments_with_status
-- ----------------------------------------------------------------------------
-- Computes effective_status = 'overdue' for pending + past-due rows.
-- Used by every UI/receivables query so we don't repeat the CASE.
-- security_invoker = on: RLS from payment_installments applies to the view,
-- no separate policies needed.

create or replace view public.payment_installments_with_status
  with (security_invoker = on) as
select
  i.*,
  case
    when i.status = 'pending' and i.due_date < current_date
      then 'overdue'::text
    else i.status::text
  end as effective_status
from public.payment_installments i;

revoke select on public.payment_installments_with_status from public;
grant select on public.payment_installments_with_status to authenticated;

-- ----------------------------------------------------------------------------
-- 5. Row Level Security
-- ----------------------------------------------------------------------------
-- DELETE blocked at the policy level (no delete policies created) so the
-- tables remain an audit trail. Archiving is done via UPDATE archived_at.

alter table public.payment_plans enable row level security;
alter table public.payment_installments enable row level security;

-- payment_plans: direct agency_id filter.
drop policy if exists "Agency members can view payment plans"
  on public.payment_plans;
create policy "Agency members can view payment plans"
  on public.payment_plans for select to authenticated
  using (agency_id in (select agency_id from public.get_my_agency_ids()));

drop policy if exists "Agency members can insert payment plans"
  on public.payment_plans;
create policy "Agency members can insert payment plans"
  on public.payment_plans for insert to authenticated
  with check (agency_id in (select agency_id from public.get_my_agency_ids()));

drop policy if exists "Agency members can update payment plans"
  on public.payment_plans;
create policy "Agency members can update payment plans"
  on public.payment_plans for update to authenticated
  using (agency_id in (select agency_id from public.get_my_agency_ids()))
  with check (agency_id in (select agency_id from public.get_my_agency_ids()));

-- payment_installments: join through payment_plans (no agency_id column).
drop policy if exists "Agency members can view payment installments"
  on public.payment_installments;
create policy "Agency members can view payment installments"
  on public.payment_installments for select to authenticated
  using (
    payment_plan_id in (
      select pp.id from public.payment_plans pp
      where pp.agency_id in (select agency_id from public.get_my_agency_ids())
    )
  );

drop policy if exists "Agency members can insert payment installments"
  on public.payment_installments;
create policy "Agency members can insert payment installments"
  on public.payment_installments for insert to authenticated
  with check (
    payment_plan_id in (
      select pp.id from public.payment_plans pp
      where pp.agency_id in (select agency_id from public.get_my_agency_ids())
    )
  );

drop policy if exists "Agency members can update payment installments"
  on public.payment_installments;
create policy "Agency members can update payment installments"
  on public.payment_installments for update to authenticated
  using (
    payment_plan_id in (
      select pp.id from public.payment_plans pp
      where pp.agency_id in (select agency_id from public.get_my_agency_ids())
    )
  )
  with check (
    payment_plan_id in (
      select pp.id from public.payment_plans pp
      where pp.agency_id in (select agency_id from public.get_my_agency_ids())
    )
  );

-- ----------------------------------------------------------------------------
-- 6. PL/pgSQL: transition_to_won_with_payment_plan
-- ----------------------------------------------------------------------------
-- Atomic transition: status -> won, audit row, payment_plan, installments.
-- All in a single transaction (PL/pgSQL functions run inside the caller's
-- transaction unless explicitly committed).
--
-- Security:
--   - security definer bypasses RLS so the function can INSERT into both
--     tables on behalf of an agency member.
--   - p_user_id is accepted per design + test contracts, but must match
--     auth.uid() (anti-impersonation; mirrors the PR #14 fix on
--     transition_submission_status).
--   - Membership uses auth.uid() against agency_members.

create or replace function public.transition_to_won_with_payment_plan(
  p_submission_id uuid,
  p_metadata      jsonb,
  p_user_id       uuid,
  p_plan          jsonb,
  p_installments  jsonb
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id        uuid := auth.uid();
  v_agency_id      uuid;
  v_current_status text;
  v_plan_id        uuid;
  v_meta_total     bigint;
  v_plan_total     bigint;
  v_trip_group_id  uuid;
begin
  -- 1. Caller must be authenticated.
  if v_user_id is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;

  -- 2. Caller-supplied p_user_id must match auth.uid (anti-impersonation).
  if p_user_id is distinct from v_user_id then
    raise exception 'p_user_id does not match authenticated user'
      using errcode = '42501';
  end if;

  -- 3. Lock submission row + read agency + current status + trip_group.
  select ts.status, tg.agency_id, ts.trip_group_id
    into v_current_status, v_agency_id, v_trip_group_id
  from public.trip_submissions ts
  join public.trip_groups tg on tg.id = ts.trip_group_id
  where ts.id = p_submission_id
  for update;

  if not found then
    raise exception 'Submission not found' using errcode = 'P0002';
  end if;

  -- 4. Ownership: caller must be a member of the submission's agency.
  if not exists (
    select 1 from public.agency_members
    where user_id = v_user_id and agency_id = v_agency_id
  ) then
    raise exception 'Not authorized to transition this submission'
      using errcode = '42501';
  end if;

  -- 5. Validate p_plan.total_cents matches metadata.closed_value_cents.
  v_meta_total := (p_metadata->>'closed_value_cents')::bigint;
  v_plan_total := (p_plan->>'totalCents')::bigint;

  if v_meta_total is distinct from v_plan_total then
    raise exception 'plan total_cents does not match metadata.closed_value_cents'
      using errcode = 'P0001';
  end if;

  -- 6. Update submission status.
  update public.trip_submissions
    set status = 'won', updated_at = now()
    where id = p_submission_id;

  -- 7. Audit row.
  insert into public.submission_status_history (
    submission_id, from_status, to_status, changed_by_user_id, metadata
  ) values (
    p_submission_id, v_current_status, 'won', v_user_id, p_metadata
  );

  -- 8. Insert payment_plan.
  insert into public.payment_plans (
    submission_id, agency_id, trip_group_id, total_cents, currency,
    deposit_cents, installment_count, first_due_date,
    payment_method, notes, created_by
  ) values (
    p_submission_id,
    v_agency_id,
    v_trip_group_id,
    v_plan_total,
    coalesce(p_plan->>'currency', 'BRL'),
    (p_plan->>'depositCents')::bigint,
    (p_plan->>'installmentCount')::int,
    (p_plan->>'firstDueDate')::date,
    (p_plan->>'paymentMethod')::public.payment_method,
    p_plan->>'notes',
    v_user_id
  )
  returning id into v_plan_id;

  -- 9. Batch insert installments from jsonb array.
  insert into public.payment_installments (
    payment_plan_id, position, due_date, amount_cents
  )
  select
    v_plan_id,
    (x->>'position')::int,
    (x->>'dueDate')::date,
    (x->>'amountCents')::bigint
  from jsonb_array_elements(p_installments) as x;

  -- 10. Sum-check: installment amounts must equal plan total.
  -- Without this, callers could create plans where Σ amount_cents != total_cents,
  -- which would silently break the receivables math (KPIs, paid totals).
  if (
    select coalesce(sum(amount_cents), 0)
    from public.payment_installments
    where payment_plan_id = v_plan_id
  ) <> v_plan_total then
    raise exception 'installment amounts do not sum to plan total_cents'
      using errcode = 'P0001';
  end if;

  return v_plan_id;
end;
$$;

revoke execute on function public.transition_to_won_with_payment_plan(
  uuid, jsonb, uuid, jsonb, jsonb
) from public;
grant execute on function public.transition_to_won_with_payment_plan(
  uuid, jsonb, uuid, jsonb, jsonb
) to authenticated;

-- ----------------------------------------------------------------------------
-- 7. Backfill
-- ----------------------------------------------------------------------------
-- For existing 'won' submissions that don't yet have a payment_plan, create
-- a stub plan: deposit=0, installment_count=1, first_due_date=today,
-- payment_method='other', plus a single 'pending' installment for the full
-- total. Total comes from the most recent 'won' transition's metadata.
--
-- Idempotency:
--   - on conflict (submission_id) do nothing on the plan insert.
--   - The installment insert uses where not exists on the plan, so a partial
--     run (plans inserted, installments failed) re-attempts the installments.
--
-- Skipped rows: 'won' submissions whose most recent 'won' transition has no
-- closed_value_cents (or it is <= 0). These can't satisfy the total_cents > 0
-- constraint and need a manual intervention; an empty plan set is preferable
-- to a migration error.

insert into public.payment_plans (
  submission_id, agency_id, trip_group_id, total_cents, currency,
  deposit_cents, installment_count, first_due_date,
  payment_method, notes, created_by
)
select
  ts.id,
  tg.agency_id,
  ts.trip_group_id,
  (h.metadata->>'closed_value_cents')::bigint,
  'BRL',
  0,
  1,
  current_date,
  'other'::public.payment_method,
  'Backfilled by migration 20260618100000',
  null
from public.trip_submissions ts
join public.trip_groups tg on tg.id = ts.trip_group_id
join lateral (
  select ssh.metadata
  from public.submission_status_history ssh
  where ssh.submission_id = ts.id
    and ssh.to_status = 'won'
    and ssh.metadata ? 'closed_value_cents'
  order by ssh.changed_at desc
  limit 1
) h on true
left join public.payment_plans pp on pp.submission_id = ts.id
where ts.status = 'won'
  and pp.id is null
  and h.metadata ? 'closed_value_cents'
  and h.metadata->>'closed_value_cents' is not null
  and (nullif(h.metadata->>'closed_value_cents', ''))::bigint > 0
on conflict (submission_id) do nothing;

insert into public.payment_installments (
  payment_plan_id, position, due_date, amount_cents, status
)
select
  pp.id,
  1,
  pp.first_due_date,
  pp.total_cents,
  'pending'::public.payment_installment_status
from public.payment_plans pp
where pp.notes = 'Backfilled by migration 20260618100000'
  and not exists (
    select 1 from public.payment_installments pi
    where pi.payment_plan_id = pp.id
  );