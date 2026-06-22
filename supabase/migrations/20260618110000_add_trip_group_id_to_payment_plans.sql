-- ============================================================================
-- Add trip_group_id to payment_plans for efficient filtering by trip.
-- ----------------------------------------------------------------------------
-- The repository query joins payment_plans → trip_groups via PostgREST's
-- auto-detected FKs, but the original schema only stored submission_id.
-- Filtering by trip_group_id required a multi-hop join through trip_submissions
-- which Supabase's client mis-resolves (PGRST200). Denormalizing here matches
-- the agency_id pattern and lets PostgREST detect the FK.
-- ============================================================================

do $$ begin
  alter table public.payment_plans
    add column trip_group_id uuid references public.trip_groups(id) on delete restrict;
exception when duplicate_column then null;
end $$;

create index if not exists idx_payment_plans_trip_group on public.payment_plans(trip_group_id);

-- Backfill from existing plans via submission
update public.payment_plans pp
set trip_group_id = ts.trip_group_id
from public.trip_submissions ts
where pp.submission_id = ts.id
  and pp.trip_group_id is null;

-- Drop now-redundant multi-hop in the view definition? View reads from
-- payment_installments only, not payment_plans, so no view change needed.

-- Permissions: existing RLS still applies; the new column inherits the same
-- USING/WITH CHECK expressions because they reference agency_id (not the new col).
grant select, insert, update on public.payment_plans to authenticated;

revoke select, insert, update on public.payment_plans from public;
