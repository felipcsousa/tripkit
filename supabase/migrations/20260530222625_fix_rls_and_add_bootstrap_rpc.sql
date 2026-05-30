-- Drop existing problematic policies
drop policy if exists "Agency members can view their agency" on public.agencies;
drop policy if exists "Owners and admins can update their agency" on public.agencies;
drop policy if exists "Users can view own profile" on public.profiles;
drop policy if exists "Users can update own profile" on public.profiles;
drop policy if exists "Members can view memberships in their agencies" on public.agency_members;
drop policy if exists "Owners and admins can manage members" on public.agency_members;

-- Agencies: users can insert new agencies (for bootstrap)
create policy "Authenticated users can insert agencies"
  on public.agencies for insert
  to authenticated
  with check (true);

create policy "Agency members can view their agency"
  on public.agencies for select
  to authenticated
  using (
    id in (select agency_id from public.agency_members where user_id = auth.uid())
  );

create policy "Owners and admins can update their agency"
  on public.agencies for update
  to authenticated
  using (
    id in (
      select agency_id from public.agency_members
      where user_id = auth.uid() and role in ('owner', 'admin')
    )
  );

-- Profiles: users can insert their own profile
create policy "Users can insert own profile"
  on public.profiles for insert
  to authenticated
  with check (id = auth.uid());

create policy "Users can view own profile"
  on public.profiles for select
  to authenticated
  using (id = auth.uid());

create policy "Users can update own profile"
  on public.profiles for update
  to authenticated
  using (id = auth.uid());

-- Agency members: users can insert their own membership (bootstrap)
create policy "Users can insert own membership"
  on public.agency_members for insert
  to authenticated
  with check (user_id = auth.uid());

create policy "Members can view memberships in their agencies"
  on public.agency_members for select
  to authenticated
  using (
    agency_id in (select agency_id from public.agency_members where user_id = auth.uid())
  );

create policy "Owners and admins can manage members"
  on public.agency_members for all
  to authenticated
  using (
    agency_id in (
      select agency_id from public.agency_members
      where user_id = auth.uid() and role in ('owner', 'admin')
    )
  )
  with check (
    agency_id in (
      select agency_id from public.agency_members
      where user_id = auth.uid() and role in ('owner', 'admin')
    )
  );

-- Atomic bootstrap function (security definer to avoid RLS recursion on first insert)
create or replace function public.create_agency_for_user(
  p_agency_name text,
  p_agency_slug text,
  p_full_name text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_agency_id uuid;
begin
  insert into public.agencies (name, slug)
  values (p_agency_name, p_agency_slug)
  returning id into v_agency_id;

  insert into public.agency_members (agency_id, user_id, role)
  values (v_agency_id, auth.uid(), 'owner');

  insert into public.profiles (id, full_name)
  values (auth.uid(), p_full_name);

  return v_agency_id;
end;
$$;

revoke execute on function public.create_agency_for_user from public;
grant execute on function public.create_agency_for_user to authenticated;
