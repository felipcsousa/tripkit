-- ============================================================================
-- TripKit Dogfood Cleanup Script
-- Idempotent. Safe to re-run.
--
-- Usage: paste into Supabase Dashboard → SQL Editor → Run.
-- Removes all data created during the form-builder/public-form refinement
-- dogfood session (Workstreams A through F, June 2026).
--
-- Cascade: deleting the agency cascades to agency_members, profiles,
-- trip_groups, form_fields, trip_submissions, travelers, etc. via
-- ON DELETE CASCADE constraints set in the migrations.
-- ============================================================================

begin;

-- 1. Remove the auth user first (if it still exists). This unlinks the
--    FK from auth.users.id to public.profiles.id.
delete from auth.users
where email like 'dogfood+tripkit%@tuamaeaquelaursa.com';

-- 2. Remove the agency. CASCADE cleans up agency_members, profiles,
--    trip_groups, form_fields, trip_submissions, travelers, etc.
delete from public.agencies
where slug = 'dogfood-tripkit'
   or name = '__dogfood_tripkit__';

-- 3. Belt-and-suspenders: remove any orphaned trip_submissions tied to
--    the dogfood agency (shouldn't exist after the cascade, but be safe).
delete from public.trip_submissions
where trip_group_id in (
  select id from public.trip_groups
  where agency_id in (
    select id from public.agencies
    where slug like '%dogfood%' or name like '%dogfood%'
  )
);

commit;

-- Sanity check (read-only):
select
  (select count(*) from public.agencies where slug like '%dogfood%' or name like '%dogfood%') as agencies,
  (select count(*) from public.trip_groups where name ilike '%dogfood%') as trips,
  (select count(*) from public.form_fields where trip_group_id is null) as orphaned_fields;
