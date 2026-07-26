-- ============================================================================
-- Bulk update sort_order for form_fields
-- ----------------------------------------------------------------------------
-- Replaces the client-side N+1 update pattern:
--   Promise.all(orderedIds.map((id, i) => updateFormField(id, { sort_order: i })))
--
-- This function takes an array of form_field UUIDs and updates their
-- sort_order matching their array index (0-based).
--
-- SECURITY:
--   - SECURITY INVOKER so RLS on form_fields continues to gate rows.
--   - REVOKE PUBLIC / GRANT authenticated.
-- ============================================================================

create or replace function public.reorder_form_fields(
  p_trip_group_id uuid,
  p_ordered_ids uuid[]
)
returns void
language sql
security invoker
set search_path = public
as $$
  update public.form_fields
  set sort_order = (t.idx - 1)::integer
  from unnest(p_ordered_ids) with ordinality as t(id, idx)
  where public.form_fields.id = t.id
    and public.form_fields.trip_group_id = p_trip_group_id;
$$;

revoke execute on function public.reorder_form_fields(
  uuid, uuid[]
) from public;
grant execute on function public.reorder_form_fields(
  uuid, uuid[]
) to authenticated;
