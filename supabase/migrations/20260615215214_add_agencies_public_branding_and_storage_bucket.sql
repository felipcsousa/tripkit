-- Add public_branding JSONB column to agencies
alter table public.agencies
  add column if not exists public_branding jsonb not null default '{}'::jsonb;

-- Create agency-logos bucket (public read, 500KB, png/jpeg/webp only)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'agency-logos',
  'agency-logos',
  true,
  524288,
  array['image/png', 'image/jpeg', 'image/webp']
) on conflict (id) do nothing;

-- RLS: anon can read any logo (public form is anonymous)
create policy "agency_logos_read_anon"
  on storage.objects for select
  to anon
  using (bucket_id = 'agency-logos');

-- RLS: authenticated can read any logo (settings page preview)
create policy "agency_logos_read_authenticated"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'agency-logos');

-- RLS: owner/admin can INSERT in their agency's folder
-- Uses get_my_agency_ids() (SECURITY DEFINER) to match the convention
-- introduced in the agency_members RLS recursion fix.
create policy "agency_logos_insert_own"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'agency-logos'
    and (storage.foldername(name))[1]::uuid in (
      select agency_id
      from public.get_my_agency_ids()
      where role in ('owner', 'admin')
    )
  );

-- RLS: owner/admin can UPDATE in their agency's folder
-- WITH CHECK explicit so future columns can't be subverted by a path/name
-- rewrite via UPDATE (defense-in-depth; PG defaults WITH CHECK to USING).
create policy "agency_logos_update_own"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'agency-logos'
    and (storage.foldername(name))[1]::uuid in (
      select agency_id
      from public.get_my_agency_ids()
      where role in ('owner', 'admin')
    )
  )
  with check (
    bucket_id = 'agency-logos'
    and (storage.foldername(name))[1]::uuid in (
      select agency_id
      from public.get_my_agency_ids()
      where role in ('owner', 'admin')
    )
  );

-- RLS: owner/admin can DELETE in their agency's folder
create policy "agency_logos_delete_own"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'agency-logos'
    and (storage.foldername(name))[1]::uuid in (
      select agency_id
      from public.get_my_agency_ids()
      where role in ('owner', 'admin')
    )
  );
