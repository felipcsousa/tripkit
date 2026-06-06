-- ============================================================================
-- Fix: agency_members RLS recursion (Postgres 42P17)
-- The previous migration (20260530222625) recreated the same recursive USING
-- clauses on agency_members and agencies policies:
--   using (agency_id in (select agency_id from public.agency_members ...))
-- Evaluating those policies triggered the same policies on the inner query,
-- causing Postgres to abort with "infinite recursion detected in policy for
-- relation 'agency_members'". This blocked any authenticated read of
-- agency_members, which in turn blocked getCurrentAgencyId() and the entire
-- (app) area.
--
-- Fix: introduce a SECURITY DEFINER helper that bypasses RLS, and rewrite
-- every policy that referenced agency_members directly to use the helper.
-- ============================================================================

-- 1. Helper: returns the (agency_id, role) rows for the calling user.
--    SECURITY DEFINER runs as the function owner (postgres), bypassing RLS,
--    so the inner query is not subject to agency_members policies -> no recursion.
create or replace function public.get_my_agency_ids()
returns table(agency_id uuid, role text)
language sql
security definer
stable
set search_path = public
as $$
  select agency_id, role
  from public.agency_members
  where user_id = auth.uid()
$$;

revoke execute on function public.get_my_agency_ids() from public;
grant execute on function public.get_my_agency_ids() to authenticated;

-- 2. Recreate agency_members policies using the helper.

drop policy if exists "Members can view memberships in their agencies"
  on public.agency_members;

create policy "Members can view memberships in their agencies"
  on public.agency_members for select
  to authenticated
  using (agency_id in (select agency_id from public.get_my_agency_ids()));

drop policy if exists "Owners and admins can manage members"
  on public.agency_members;

create policy "Owners and admins can manage members"
  on public.agency_members for all
  to authenticated
  using (
    agency_id in (
      select agency_id
      from public.get_my_agency_ids()
      where role in ('owner', 'admin')
    )
  )
  with check (
    agency_id in (
      select agency_id
      from public.get_my_agency_ids()
      where role in ('owner', 'admin')
    )
  );

-- 3. Recreate agencies policies using the helper. The previous versions also
--    queried agency_members directly, which triggered the same recursion.

drop policy if exists "Agency members can view their agency"
  on public.agencies;

create policy "Agency members can view their agency"
  on public.agencies for select
  to authenticated
  using (id in (select agency_id from public.get_my_agency_ids()));

drop policy if exists "Owners and admins can update their agency"
  on public.agencies;

create policy "Owners and admins can update their agency"
  on public.agencies for update
  to authenticated
  using (
    id in (
      select agency_id
      from public.get_my_agency_ids()
      where role in ('owner', 'admin')
    )
  );
