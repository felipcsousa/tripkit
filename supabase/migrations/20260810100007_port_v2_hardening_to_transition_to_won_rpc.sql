-- ============================================================================
-- Cycle 2 — T19a: port v2 hardening to transition_to_won_with_payment_plan
-- ----------------------------------------------------------------------------
-- Closes the audit's "1.5 RPC asymmetry" finding AND the "raw numeric
-- overflow" gap. The legacy `transition_to_won_with_payment_plan` RPC
-- skipped the per-element validation that `create_payment_plan_for_submission`
-- v2 has; v2 also skipped the bounded numeric parsing that the audit
-- flagged on the v2 path itself (an oversized all-digit string bypasses
-- the regex and overflows Postgres `::bigint` / `::int` casts with raw
-- 22003 / 22003 before any P0001 fires).
--
-- This migration:
--   1. Adds two top-level helper functions:
--      - `safe_to_bigint(p_text text, max_digits int, max_value bigint)`
--      - `safe_to_int(p_text text, max_digits int, max_value int)`
--      Both return NULL on a violation; the caller emits P0001.
--   2. `create or replace function public.transition_to_won_with_payment_plan(...)`
--      preserves the T19 already-won gate, adds cardinality, per-element
--      shape, strict calendar, and sequence validation, and uses the
--      bounded helpers for every numeric cast (no bare `::bigint` / `::int`
--      on user-supplied numeric strings).
--
-- Migration is idempotent (`create or replace`).
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Helpers.
-- ----------------------------------------------------------------------------

create or replace function public.safe_to_bigint(
  p_text text,
  max_digits int,
  max_value bigint
) returns bigint
language plpgsql immutable
set search_path = public
as $$
declare
  v_len int := octet_length(p_text);
  v_max_value_str text := max_value::text;
  v_max_value_len int := octet_length(v_max_value_str);
begin
  if v_len is null or v_len < 1 or v_len > v_max_value_len then
    return null;
  end if;
  if p_text !~ '^[0-9]+$' then
    return null;
  end if;
  -- T19a: T14-aligned bigint boundary. To match `MAX_PAYMENT_CENTS =
  -- 100000000000` (12 digits) without rejecting the legitimate
  -- maximum, accept either:
  --   (a) 1..(max_value_len - 1) digits — strictly less than the
  --       cap, no further comparison needed; the cast is bounded by
  --       the digit-length cap above.
  --   (b) exactly max_value_len digits — only the lexical minimum
  --       `max_value_str` is allowed; anything else exceeds the cap.
  -- Anything with more digits is rejected unconditionally. The bare
  -- `::bigint` cast at the end is bounded by these gates and
  -- therefore cannot overflow Postgres raw 22003.
  if v_len = v_max_value_len and p_text > v_max_value_str then
    return null;
  end if;
  return p_text::bigint;
end;
$$;

create or replace function public.safe_to_int(
  p_text text,
  max_digits int,
  max_value int
) returns int
language plpgsql immutable
set search_path = public
as $$
declare
  v_len int := octet_length(p_text);
begin
  if v_len is null or v_len < 1 or v_len > max_digits then
    return null;
  end if;
  if p_text !~ '^[0-9]+$' then
    return null;
  end if;
  if p_text::int > max_value then
    return null;
  end if;
  return p_text::int;
end;
$$;

revoke execute on function public.safe_to_bigint(text, int, bigint) from public;
grant execute on function public.safe_to_bigint(text, int, bigint) to authenticated;

revoke execute on function public.safe_to_int(text, int, int) from public;
grant execute on function public.safe_to_int(text, int, int) to authenticated;

-- ----------------------------------------------------------------------------
-- transition_to_won_with_payment_plan with bounded numeric parsing.
-- ----------------------------------------------------------------------------

create or replace function public.transition_to_won_with_payment_plan(
  p_submission_id uuid,
  p_metadata      jsonb,
  p_user_id       uuid,
  p_plan          jsonb,
  p_installments  jsonb
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_current_status text;
  v_agency_id      uuid;
  v_user_id        uuid := auth.uid();
  v_plan_id        uuid;
  v_meta_total     bigint;
  v_plan_total     bigint;
  v_deposit_cents  bigint;
  v_plan_currency  text;
  v_trip_group_id  uuid;
  v_traveler_id    uuid;
  v_installment_count int;
  v_installments_sum  bigint;
  v_position_text text;
  v_due_date_text text;
  v_amount_text   text;
  v_amount_bigint bigint;
  v_first_due_date_text text;
  v_payment_method public.payment_method;
  v_meta_cents_text text;
  v_plan_total_text text;
  v_deposit_cents_text text;
  v_installment_count_text text;
begin
  if v_user_id is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;
  if p_user_id is distinct from v_user_id then
    raise exception 'p_user_id does not match authenticated user'
      using errcode = '42501';
  end if;

  select ts.status, tg.agency_id, ts.trip_group_id, ts.traveler_id
    into v_current_status, v_agency_id, v_trip_group_id, v_traveler_id
  from public.trip_submissions ts
  join public.trip_groups tg on tg.id = ts.trip_group_id
  where ts.id = p_submission_id
  for update;

  if not found then
    raise exception 'Submission not found' using errcode = 'P0002';
  end if;

  if not exists (
    select 1 from public.agency_members
    where user_id = v_user_id and agency_id = v_agency_id
  ) then
    raise exception 'Not authorized to transition this submission'
      using errcode = '42501';
  end if;

  -- Cycle 2 — T19: reject already-won unconditionally.
  if v_current_status = 'won' then
    raise exception 'submission is already won; use create_payment_plan_for_submission'
      using errcode = 'P0001';
  end if;

  -- T19a: bounded numeric parsing for the plan-level fields.
  -- The cap is `MAX_PAYMENT_CENTS = 100000000000` (R$ 1B), 12 digits.
  -- `closed_value_cents` and `totalCents` must equal each other. The
  -- helper bounds the value BEFORE the cast so an oversized all-digit
  -- string never raises Postgres raw 22003.
  v_meta_cents_text := p_metadata->>'closed_value_cents';
  if v_meta_cents_text is null or v_meta_cents_text !~ '^[0-9]+$' then
    raise exception 'metadata.closed_value_cents must be a numeric string'
      using errcode = 'P0001';
  end if;
  v_meta_total := public.safe_to_bigint(v_meta_cents_text, 12, 100000000000);
  if v_meta_total is null or v_meta_total <= 0 then
    raise exception 'metadata.closed_value_cents must be > 0 and <= 100000000000'
      using errcode = 'P0001';
  end if;

  v_plan_total_text := p_plan->>'totalCents';
  if v_plan_total_text is null or v_plan_total_text !~ '^[0-9]+$' then
    raise exception 'plan.totalCents must be a numeric string'
      using errcode = 'P0001';
  end if;
  v_plan_total := public.safe_to_bigint(v_plan_total_text, 12, 100000000000);
  if v_plan_total is null or v_plan_total <= 0 then
    raise exception 'plan.totalCents must be > 0 and <= 100000000000'
      using errcode = 'P0001';
  end if;

  if v_meta_total is distinct from v_plan_total then
    raise exception 'plan total_cents does not match metadata.closed_value_cents'
      using errcode = 'P0001';
  end if;

  v_plan_currency := coalesce(p_plan->>'currency', 'BRL');
  if v_plan_currency !~ '^[A-Z]{3}$' then
    raise exception 'plan.currency must be an ISO 4217 code (3 uppercase letters)'
      using errcode = 'P0001';
  end if;

  -- T19a: bounded numeric parsing for `installmentCount` (max 3
  -- digits, max 360) and `depositCents` (max 12 digits, max 1e11).
  v_installment_count_text := p_plan->>'installmentCount';
  if v_installment_count_text is null or v_installment_count_text !~ '^[0-9]+$' then
    raise exception 'plan.installmentCount must be a numeric string'
      using errcode = 'P0001';
  end if;
  v_installment_count := public.safe_to_int(v_installment_count_text, 3, 360);
  if v_installment_count is null or v_installment_count < 1 then
    raise exception 'plan.installmentCount must be between 1 and 360'
      using errcode = 'P0001';
  end if;

  v_deposit_cents_text := p_plan->>'depositCents';
  if v_deposit_cents_text is null or v_deposit_cents_text !~ '^[0-9]+$' then
    raise exception 'plan.depositCents must be a numeric string'
      using errcode = 'P0001';
  end if;
  v_deposit_cents := public.safe_to_bigint(v_deposit_cents_text, 12, 100000000000);
  if v_deposit_cents is null or v_deposit_cents > v_plan_total then
    raise exception 'plan.depositCents must be between 0 and plan.totalCents'
      using errcode = 'P0001';
  end if;

  -- T19a: bounded date parsing for `firstDueDate`.
  v_first_due_date_text := p_plan->>'firstDueDate';
  if v_first_due_date_text is null or v_first_due_date_text !~ '^\d{4}-\d{2}-\d{2}$' then
    raise exception 'plan.firstDueDate must match YYYY-MM-DD'
      using errcode = 'P0001';
  end if;
  if to_char(to_date(v_first_due_date_text, 'YYYY-MM-DD'), 'YYYY-MM-DD')
       <> v_first_due_date_text then
    raise exception 'plan.firstDueDate is not a real calendar date'
      using errcode = 'P0001';
  end if;

  -- T19a: bounded enum cast for `paymentMethod`.
  begin
    v_payment_method := (p_plan->>'paymentMethod')::public.payment_method;
  exception when others then
    raise exception 'plan.paymentMethod is not a valid payment method'
      using errcode = 'P0001';
  end;

  -----------------------------------------------------------------------
  -- Per-element validation loop (v2 parity).
  -----------------------------------------------------------------------
  if jsonb_typeof(p_installments) <> 'array' then
    raise exception 'installments must be a jsonb array'
      using errcode = 'P0001';
  end if;

  if jsonb_array_length(p_installments) <> v_installment_count then
    raise exception 'installments length (%) does not match installmentCount (%)',
      jsonb_array_length(p_installments), v_installment_count
      using errcode = 'P0001';
  end if;

  for i in 0 .. jsonb_array_length(p_installments) - 1 loop
    declare
      v_elem jsonb;
    begin
      v_elem := p_installments -> i;

      if jsonb_typeof(v_elem) <> 'object' then
        raise exception 'installments[%] must be a jsonb object', i
          using errcode = 'P0001';
      end if;

      v_position_text := v_elem->>'position';
      v_due_date_text := v_elem->>'dueDate';
      v_amount_text   := v_elem->>'amountCents';

      -- T19a: bounded numeric parsing for `position` (max 3 digits,
      -- max 360 — same cap as `chk_payment_plans_installment_count_range`).
      if v_position_text is null or v_position_text !~ '^[0-9]+$' then
        raise exception 'installments[%].position must be a positive integer', i
          using errcode = 'P0001';
      end if;
      if public.safe_to_int(v_position_text, 3, 360) is null then
        raise exception 'installments[%].position must be between 1 and 360', i
          using errcode = 'P0001';
      end if;

      -- Strict calendar round-trip for `dueDate`.
      if v_due_date_text is null or v_due_date_text !~ '^\d{4}-\d{2}-\d{2}$' then
        raise exception 'installments[%].dueDate must match YYYY-MM-DD', i
          using errcode = 'P0001';
      end if;
      if to_char(to_date(v_due_date_text, 'YYYY-MM-DD'), 'YYYY-MM-DD') <> v_due_date_text then
        raise exception 'installments[%].dueDate is not a real calendar date', i
          using errcode = 'P0001';
      end if;

      -- T19a: bounded numeric parsing for `amountCents` (max 12
      -- digits, max 1e11).
      if v_amount_text is null or v_amount_text !~ '^[0-9]+$' then
        raise exception 'installments[%].amountCents must be a positive string', i
          using errcode = 'P0001';
      end if;
      v_amount_bigint := public.safe_to_bigint(v_amount_text, 12, 100000000000);
      if v_amount_bigint is null or v_amount_bigint <= 0 then
        raise exception 'installments[%].amountCents must be > 0 and <= 100000000000', i
          using errcode = 'P0001';
      end if;
    end;
  end loop;

  -- Sequence check (positions must be 1, 2, 3, …, v_installment_count).
  -- The pre-element validation guarantees every position is a valid
  -- positive int (≤ 360) so the bare `::int` cast here cannot overflow.
  if exists (
    select 1
    from jsonb_array_elements(p_installments) with ordinality as x(elem, ord)
    where (x.elem->>'position')::int <> x.ord
  ) then
    raise exception 'installments positions must be sequential (1, 2, 3, …) and start at 1'
      using errcode = 'P0001';
  end if;

  -- T19a: catch the impossible: the safe_to_bigint helpers bounded
  -- the values, so the bare ::bigint casts below cannot overflow.
  update public.trip_submissions
    set status = 'won', updated_at = now()
    where id = p_submission_id;

  insert into public.submission_status_history (
    submission_id, from_status, to_status, changed_by_user_id, metadata
  ) values (
    p_submission_id, v_current_status, 'won', v_user_id, p_metadata
  );

  insert into public.payment_plans (
    submission_id, agency_id, trip_group_id, traveler_id,
    total_cents, currency, deposit_cents, installment_count,
    first_due_date, payment_method, notes, created_by
  ) values (
    p_submission_id, v_agency_id, v_trip_group_id, v_traveler_id,
    v_plan_total,
    v_plan_currency,
    v_deposit_cents,
    v_installment_count,
    v_first_due_date_text::date,
    v_payment_method,
    p_plan->>'notes',
    v_user_id
  )
  returning id into v_plan_id;

  insert into public.payment_installments (
    payment_plan_id, position, due_date, amount_cents
  )
  select
    v_plan_id,
    (x->>'position')::int,
    (x->>'dueDate')::date,
    (x->>'amountCents')::bigint
  from jsonb_array_elements(p_installments) as x;

  -- Sum-check: Σ amount_cents must equal plan total.
  select count(*), coalesce(sum(amount_cents), 0)
    into v_installment_count, v_installments_sum
  from public.payment_installments
  where payment_plan_id = v_plan_id;

  if v_installments_sum <> v_plan_total then
    raise exception 'installment amounts (%) do not sum to plan total_cents (%)',
      v_installments_sum, v_plan_total
      using errcode = 'P0001';
  end if;

  return v_plan_id;
end;
$$;

revoke execute on function public.transition_to_won_with_payment_plan(
  uuid, jsonb, uuid, jsonb, jsonb
) from public;
grant execute on function public.transition_to_won_with_payment_plan(
  uuid, jsonb, uuid, jsonb, jsonb
) to authenticated;
