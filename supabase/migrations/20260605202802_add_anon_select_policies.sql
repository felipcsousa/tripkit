-- ============================================================================
-- Anon SELECT policies for the public interest form route
-- Fixes: public form route was 404 for anonymous visitors because RLS only
-- granted SELECT to authenticated. Adds narrowly-scoped anon SELECT on
-- trip_groups and form_fields so /f/[agency]/[trip] can render.
-- Idempotent: drop policy if exists + create pattern.
-- ============================================================================

-- trip_groups: anon can see non-deleted, non-draft, non-closed trips
drop policy if exists "Anon can view public trips" on public.trip_groups;
create policy "Anon can view public trips"
  on public.trip_groups for select to anon
  using (
    deleted_at is null
    and status in ('capturing', 'negotiating', 'attention', 'confirmed')
  );

-- form_fields: anon can see fields of public trips
drop policy if exists "Anon can view form fields of public trips" on public.form_fields;
create policy "Anon can view form fields of public trips"
  on public.form_fields for select to anon
  using (
    trip_group_id in (
      select id from public.trip_groups
      where deleted_at is null
        and status in ('capturing', 'negotiating', 'attention', 'confirmed')
    )
  );
