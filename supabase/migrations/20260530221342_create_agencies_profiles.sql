-- Agencies
create table public.agencies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  created_at timestamptz not null default now()
);

-- Profiles (1:1 with auth.users)
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  created_at timestamptz not null default now()
);

-- Agency members (many-to-many)
create table public.agency_members (
  agency_id uuid not null references public.agencies(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'admin', 'member')),
  created_at timestamptz not null default now(),
  primary key (agency_id, user_id)
);

-- RLS
alter table public.agencies enable row level security;
alter table public.profiles enable row level security;
alter table public.agency_members enable row level security;

-- Agencies policies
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

-- Profiles policies
create policy "Users can view own profile"
  on public.profiles for select
  to authenticated
  using (id = auth.uid());

create policy "Users can update own profile"
  on public.profiles for update
  to authenticated
  using (id = auth.uid());

-- Agency members policies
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
  );

-- Indexes
create index idx_agency_members_user on public.agency_members(user_id);
create index idx_agencies_slug on public.agencies(slug);
