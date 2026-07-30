-- ============================================================================
-- Security hardening (Critical + High from 2026-07-27 audit)
-- Spec: docs/superpowers/specs/2026-07-27-security-hardening-design.md
--
-- C1  Drop open agency_members self-insert (cross-tenant join)
-- H4  Drop open agencies INSERT WITH CHECK (true); bootstrap RPC only
-- C2  submit_public_interest: never overwrite traveler name/phone on conflict
-- H7  Bounds on notes/custom inside the public RPC; force party_size = 1
-- C3  payment_plans INSERT/UPDATE require owned submission_id
-- H3  Block direct trip_submissions.status UPDATE via column privileges:
--     REVOKE UPDATE on the table from authenticated/anon, then GRANT UPDATE
--     only on non-status columns the app legitimately patches. SECURITY DEFINER
--     RPCs run as owner and keep full rights to set status. No session_user
--     trigger (broken under PostgREST authenticator → SET ROLE authenticated).
--
-- H2 is intentionally NOT addressed
--   (see docs/audits/2026-07-27-security-audit-h2-correction.md).
-- Idempotent: drop-if-exists + create-or-replace throughout.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- C1 + H4: close bootstrap-era open INSERT policies
-- Membership/agency creation remains via create_agency_for_user (SECURITY DEFINER)
-- and the existing owner/admin manage-members policy.
-- ----------------------------------------------------------------------------

drop policy if exists "Users can insert own membership" on public.agency_members;
drop policy if exists "Authenticated users can insert agencies" on public.agencies;

-- ----------------------------------------------------------------------------
-- C2 + H7: harden submit_public_interest
-- - ON CONFLICT DO NOTHING (keep existing full_name/phone)
-- - party_size forced to 1
-- - notes capped at 1000 chars
-- - custom jsonb key count <= 50 and serialized length <= 102400
-- - fixed field length guards (defense in depth vs direct RPC)
-- ----------------------------------------------------------------------------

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
  v_full_name text;
  v_email text;
  v_phone text;
  v_notes text;
  v_custom jsonb;
  v_custom_keys int;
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

  -- 4b. Bound fixed + custom payload (do not trust the Next action path alone)
  v_full_name := nullif(trim(coalesce(p_payload->'fixed'->>'full_name', '')), '');
  v_email := nullif(trim(coalesce(p_payload->'fixed'->>'email', '')), '');
  v_phone := nullif(trim(coalesce(p_payload->'fixed'->>'phone', '')), '');
  v_notes := nullif(p_payload->'fixed'->>'notes', '');
  v_custom := coalesce(p_payload->'custom', '{}'::jsonb);

  if v_full_name is null or char_length(v_full_name) < 2 or char_length(v_full_name) > 120 then
    raise exception 'invalid_payload' using errcode = 'P0001';
  end if;
  if v_email is null or char_length(v_email) > 255 then
    raise exception 'invalid_payload' using errcode = 'P0001';
  end if;
  if v_phone is null or char_length(v_phone) < 8 or char_length(v_phone) > 20 then
    raise exception 'invalid_payload' using errcode = 'P0001';
  end if;
  if v_notes is not null and char_length(v_notes) > 1000 then
    raise exception 'notes_too_long' using errcode = 'P0001';
  end if;
  if jsonb_typeof(v_custom) is distinct from 'object' then
    raise exception 'invalid_payload' using errcode = 'P0001';
  end if;

  select count(*)::int into v_custom_keys from jsonb_object_keys(v_custom);
  if v_custom_keys > 50 then
    raise exception 'custom_payload_too_large' using errcode = 'P0001';
  end if;
  if char_length(v_custom::text) > 102400 then
    raise exception 'custom_payload_too_large' using errcode = 'P0001';
  end if;

  -- 5. Validate required custom fields are filled
  if exists (
    select 1
    from public.form_fields f
    where f.trip_group_id = v_trip_id
      and f.deleted_at is null
      and f.is_required
      and (
        not (v_custom ? f.id::text)
        or case
          when f.type = 'multi_choice' then
            case
              when jsonb_typeof(v_custom->f.id::text) = 'array' then
                jsonb_array_length(v_custom->f.id::text) = 0
              else true
            end
          else
            coalesce(nullif(trim(coalesce(v_custom->>f.id::text, '')), ''), '') = ''
        end
      )
  ) then
    raise exception 'required_field_missing' using errcode = 'P0001';
  end if;

  -- 6. Find-or-create traveler WITHOUT overwriting existing PII
  insert into public.travelers (agency_id, full_name, email, phone)
  values (v_agency_id, v_full_name, v_email, v_phone)
  on conflict (agency_id, email) do nothing
  returning id into v_traveler_id;

  if v_traveler_id is null then
    select id into v_traveler_id
    from public.travelers
    where agency_id = v_agency_id and email = v_email;
  end if;

  if v_traveler_id is null then
    raise exception 'traveler_upsert_failed' using errcode = 'P0001';
  end if;

  -- 7. Insert submission (party_size forced to 1; ignore client party_size)
  insert into public.trip_submissions (
    trip_group_id, traveler_id, party_size, notes, custom_field_values
  )
  values (
    v_trip_id,
    v_traveler_id,
    1,
    v_notes,
    v_custom
  )
  returning id into v_submission_id;

  -- 8. Append initial status history
  insert into public.submission_status_history (submission_id, from_status, to_status)
  values (v_submission_id, null, 'new');

  return v_submission_id;
end;
$$;

revoke execute on function public.submit_public_interest(text, text, jsonb) from public;
grant execute on function public.submit_public_interest(text, text, jsonb) to anon, authenticated;

-- ----------------------------------------------------------------------------
-- C3: payment_plans must reference a submission owned by caller's agency
-- ----------------------------------------------------------------------------
drop policy if exists "Agency members can insert payment plans" on public.payment_plans;
create policy "Agency members can insert payment plans"
  on public.payment_plans for insert to authenticated
  with check (
    agency_id in (select agency_id from public.get_my_agency_ids())
    and submission_id in (
      select s.id
      from public.trip_submissions s
      join public.trip_groups tg on tg.id = s.trip_group_id
      -- Correlate: submission must belong to the SAME agency as this plan row.
      -- Membership in both A and B must not allow plan.agency_id=A + submission of B.
      where tg.agency_id = payment_plans.agency_id
        and tg.agency_id in (select agency_id from public.get_my_agency_ids())
    )
  );

drop policy if exists "Agency members can update payment plans" on public.payment_plans;
create policy "Agency members can update payment plans"
  on public.payment_plans for update to authenticated
  using (agency_id in (select agency_id from public.get_my_agency_ids()))
  with check (
    agency_id in (select agency_id from public.get_my_agency_ids())
    and submission_id in (
      select s.id
      from public.trip_submissions s
      join public.trip_groups tg on tg.id = s.trip_group_id
      where tg.agency_id = payment_plans.agency_id
        and tg.agency_id in (select agency_id from public.get_my_agency_ids())
    )
  );

-- ----------------------------------------------------------------------------
-- H3: authenticated cannot UPDATE trip_submissions.status (column privileges).
-- PostgREST uses the `authenticated` role after SET ROLE; column grants apply.
-- SECURITY DEFINER transition RPCs run as the function owner and retain the
-- ability to UPDATE status. App-layer authenticated writes today only touch
-- custom_field_values (see leads/repositories/submissions.ts); notes/party_size/
-- updated_at are included as the non-status patch surface.
-- ----------------------------------------------------------------------------

revoke update on table public.trip_submissions from public;
revoke update on table public.trip_submissions from anon, authenticated;

grant update (
  custom_field_values,
  notes,
  party_size,
  updated_at
) on table public.trip_submissions to authenticated;

-- Marker for SQL regression tests (must appear in this migration).
comment on column public.trip_submissions.status is
  'trip_submissions_status_immutable for authenticated; mutate only via SECURITY DEFINER RPCs';
