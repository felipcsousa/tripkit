-- ============================================================================
-- Hardening: history INSERT policy + RPC deadline + required-field checks
-- Adds the missing policy on submission_status_history (service actions
-- need to write history rows) and hardens submit_public_interest to reject
-- submissions past the trip's interest_deadline and to validate that all
-- required custom form fields are filled. Also extends the anon SELECT policy
-- to include 'closed' so the public route can render the closed-state
-- message instead of 404'ing.
-- Idempotent: drop-then-create patterns throughout.
-- ============================================================================

-- 1. INSERT policy on submission_status_history (was missing — only SELECT existed)
drop policy if exists "Agency members can insert status history" on public.submission_status_history;
create policy "Agency members can insert status history"
  on public.submission_status_history for insert to authenticated
  with check (
    changed_by_user_id = auth.uid()
    and submission_id in (
      select s.id from public.trip_submissions s
      join public.trip_groups t on t.id = s.trip_group_id
      where t.agency_id in (select agency_id from public.agency_members where user_id = auth.uid())
    )
  );

-- 2. Recreate submit_public_interest with deadline + required-field validation
create or replace function public.submit_public_interest(
  p_agency_slug text,
  p_trip_slug text,
  p_payload jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_agency_id uuid;
  v_trip_id uuid;
  v_trip_status text;
  v_interest_deadline date;
  v_traveler_id uuid;
  v_submission_id uuid;
begin
  -- 1. Resolve agency
  select id into v_agency_id from public.agencies where slug = p_agency_slug;
  if v_agency_id is null then
    raise exception 'agency_not_found' using errcode = 'P0002';
  end if;

  -- 2. Resolve trip (excluding soft-deleted)
  select id, status, interest_deadline
    into v_trip_id, v_trip_status, v_interest_deadline
  from public.trip_groups
  where agency_id = v_agency_id and slug = p_trip_slug and deleted_at is null;

  if v_trip_id is null then
    raise exception 'trip_not_found' using errcode = 'P0002';
  end if;

  -- 3. Trip must accept submissions
  if v_trip_status in ('draft', 'closed') then
    raise exception 'trip_not_accepting' using errcode = 'P0001';
  end if;

  -- 4. Reject submissions past the interest deadline
  if v_interest_deadline is not null and v_interest_deadline < current_date then
    raise exception 'trip_not_accepting' using errcode = 'P0001';
  end if;

  -- 5. Validate required custom fields are filled
  if exists (
    select 1
    from public.form_fields f
    where f.trip_group_id = v_trip_id
      and f.deleted_at is null
      and f.is_required
      and (
        not (coalesce(p_payload->'custom', '{}'::jsonb) ? f.id::text)
        or case
          when f.type = 'multi_choice' then
            case
              when jsonb_typeof(coalesce(p_payload->'custom', '{}'::jsonb)->f.id::text) = 'array' then
                jsonb_array_length(coalesce(p_payload->'custom', '{}'::jsonb)->f.id::text) = 0
              else true
            end
          else
            coalesce(nullif(trim(coalesce(p_payload->'custom', '{}'::jsonb)->>f.id::text), ''), '') = ''
        end
      )
  ) then
    raise exception 'required_field_missing' using errcode = 'P0001';
  end if;

  -- 6. Find-or-create traveler (citext handles case-insensitive email)
  insert into public.travelers (agency_id, full_name, email, phone)
  values (
    v_agency_id,
    p_payload->'fixed'->>'full_name',
    p_payload->'fixed'->>'email',
    p_payload->'fixed'->>'phone'
  )
  on conflict (agency_id, email) do update
    set full_name = excluded.full_name,
        phone = excluded.phone,
        updated_at = now()
  returning id into v_traveler_id;

  -- 7. Insert submission
  insert into public.trip_submissions (
    trip_group_id, traveler_id, party_size, notes, custom_field_values
  )
  values (
    v_trip_id,
    v_traveler_id,
    coalesce((p_payload->'fixed'->>'party_size')::int, 1),
    p_payload->'fixed'->>'notes',
    coalesce(p_payload->'custom', '{}'::jsonb)
  )
  returning id into v_submission_id;

  -- 8. Append initial status history
  insert into public.submission_status_history (submission_id, from_status, to_status)
  values (v_submission_id, null, 'new');

  return v_submission_id;
end;
$$;

-- 3. Extend anon SELECT policy on trip_groups to include 'closed'
drop policy if exists "Anon can view public trips" on public.trip_groups;
create policy "Anon can view public trips"
  on public.trip_groups for select to anon
  using (
    deleted_at is null
    and status in ('capturing', 'negotiating', 'attention', 'confirmed', 'closed')
  );

-- 4. Extend anon SELECT policy on form_fields accordingly
drop policy if exists "Anon can view form fields of public trips" on public.form_fields;
create policy "Anon can view form fields of public trips"
  on public.form_fields for select to anon
  using (
    trip_group_id in (
      select id from public.trip_groups
      where deleted_at is null
        and status in ('capturing', 'negotiating', 'attention', 'confirmed', 'closed')
    )
  );
