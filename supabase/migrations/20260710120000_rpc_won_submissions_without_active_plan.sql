-- ============================================================================
-- List won submissions without an active payment plan (C3 / L1)
-- ----------------------------------------------------------------------------
-- Replaces the client-built PostgREST anti-join:
--
--   1. SELECT all active payment_plans.submission_id for the agency
--   2. .not("id", "in", `(${ids.join(",")})`) on trip_submissions
--   3. .limit(N)
--
-- That pattern fails as agencies grow (URL length / PostgREST filter size)
-- and documents its own ceiling in the former repository comment.
--
-- Spec (receivables high-impact gaps): SQL anti-join before LIMIT. This
-- function applies `NOT EXISTS` against non-archived payment_plans, then
-- orders by submitted_at DESC and clamps the limit.
--
-- SECURITY:
--   - SECURITY INVOKER (default) so RLS on trip_submissions, trip_groups,
--     travelers, and payment_plans continues to gate rows. Agency members
--     only see submissions for agencies they belong to; passing a foreign
--     p_agency_id yields an empty set rather than a cross-tenant leak.
--   - Read-only; no membership check beyond RLS is required.
--   - REVOKE PUBLIC / GRANT authenticated — same posture as other RPCs.
--
-- Return columns are flat so PostgREST can serialize them without embed
-- array unwrapping. The repository maps to WonSubmissionWithoutPlan
-- (nested travelers / trip_groups).
--
-- This migration is NOT executed by this commit. Per AGENTS.md
-- "Database Migrations": every migration must be committed to the
-- repository before being executed against the database. Apply with
-- `supabase db push` only after this commit lands.
-- ============================================================================

create or replace function public.list_won_submissions_without_active_plan(
  p_agency_id uuid,
  p_limit int default 50
)
returns table (
  id uuid,
  trip_group_id uuid,
  traveler_id uuid,
  status text,
  submitted_at timestamptz,
  traveler_full_name text,
  trip_group_name text
)
language sql
stable
security invoker
set search_path = public
as $$
  select
    s.id,
    s.trip_group_id,
    s.traveler_id,
    s.status::text,
    s.submitted_at,
    t.full_name as traveler_full_name,
    tg.name as trip_group_name
  from public.trip_submissions s
  inner join public.trip_groups tg
    on tg.id = s.trip_group_id
   and tg.agency_id = p_agency_id
  left join public.travelers t
    on t.id = s.traveler_id
  where s.status = 'won'
    and not exists (
      select 1
      from public.payment_plans pp
      where pp.submission_id = s.id
        and pp.agency_id = p_agency_id
        and pp.archived_at is null
    )
  order by s.submitted_at desc
  limit least(greatest(coalesce(p_limit, 50), 1), 200);
$$;

revoke execute on function public.list_won_submissions_without_active_plan(
  uuid, int
) from public;
grant execute on function public.list_won_submissions_without_active_plan(
  uuid, int
) to authenticated;
