-- ============================================================================
-- Anon SELECT on agencies for the public form route
-- Fixes: /f/[agency]/[trip] 404'd because the agencies!inner join in
-- selectTripGroupPublic returned 0 rows for anon. Anon can see the agency
-- only when the agency has at least one public, non-deleted trip.
-- Idempotent.
-- ============================================================================

drop policy if exists "Anon can view agencies with public trips" on public.agencies;
create policy "Anon can view agencies with public trips"
  on public.agencies for select to anon
  using (
    exists (
      select 1 from public.trip_groups
      where agency_id = agencies.id
        and deleted_at is null
        and status in ('capturing', 'negotiating', 'attention', 'confirmed')
    )
  );
