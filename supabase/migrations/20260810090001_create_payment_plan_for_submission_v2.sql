-- ============================================================================
-- Cycle 1 — T5: create_payment_plan_for_submission v2 (paid-deposit support)
-- ----------------------------------------------------------------------------
-- Source spec (locked): docs/superpowers/specs/2026-08-10-payment-plan-create-hardening-design.md
-- Source plan: feature-work/payment-plan-past-paid/plan.md (T5)
--
-- `create or replace` migration that extends the RPC at
-- 20260708120000_create_payment_plan_for_submission_rpc.sql to accept
-- the optional paid-deposit metadata on a per-installment basis.
--
-- The per-element validation loop is extended to:
--   - when `paidAt` is present, require it to match the YYYY-MM-DD regex
--     AND `paidAt <= current_date` (no future deposits),
--   - require `paidMethod` to be in the `payment_method` enum,
--   - require `paidAmountCents == amountCents` (binary paid-vs-not,
--     no partial payments — the same MVP invariant as
--     `PaymentPlanWithInstallments`),
--   - require `receiptUrl` to start with `http://` or `https://` when
--     present.
-- The INSERT is extended to write `status`, `paid_at`, `paid_amount_cents`,
-- `paid_method`, `receipt_url`, `notes` per element when those keys are
-- present in the JSONB object. When omitted, the columns stay at their
-- DB defaults (`status = 'pending'`, the rest NULL).
--
-- This migration is committed only. The agent does not run
-- `supabase db push`. Apply with `supabase db push` after this commit lands.
-- ============================================================================

create or replace function public.create_payment_plan_for_submission(
  p_submission_id uuid,
  p_agency_id     uuid,
  p_plan          jsonb,
  p_installments  jsonb
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id        uuid := auth.uid();
  v_current_status text;
  v_agency_id      uuid;
  v_trip_group_id  uuid;
  v_traveler_id    uuid;
  v_plan_id        uuid;
  v_plan_total     bigint;
  v_plan_currency  text;
  v_installment_count int;
  v_installments_sum  bigint;
  v_elem          jsonb;
  v_position_text text;
  v_due_date_text text;
  v_amount_text   text;
  v_paid_at_text  text;
  v_paid_method   text;
  v_paid_amount_text text;
  v_receipt_url   text;
  v_notes         text;
  v_status        text;
begin
  if v_user_id is null then
    raise exception 'Not authenticated' using errcode = '42501';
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

  if v_agency_id is distinct from p_agency_id then
    raise exception 'Submission does not belong to the supplied agency'
      using errcode = 'P0001';
  end if;

  if v_current_status is distinct from 'won' then
    raise exception 'Submission must be in ''won'' status (current: %)',
      v_current_status
      using errcode = 'P0002';
  end if;

  if not exists (
    select 1 from public.agency_members
    where user_id = v_user_id and agency_id = v_agency_id
  ) then
    raise exception 'Not authorized to create a plan for this submission'
      using errcode = '42501';
  end if;

  if exists (
    select 1 from public.payment_plans
    where submission_id = p_submission_id
      and archived_at is null
  ) then
    raise exception 'An active payment plan already exists for this submission'
      using errcode = 'P0001';
  end if;

  select (h.metadata->>'closed_value_cents')::bigint
    into v_plan_total
  from public.submission_status_history h
  where h.submission_id = p_submission_id
    and h.to_status = 'won'
  order by h.changed_at desc
  limit 1;

  if v_plan_total is null or v_plan_total <= 0 then
    raise exception 'closed_value_cents not found in submission_status_history for the most recent ''won'' transition'
      using errcode = 'P0001';
  end if;

  if not (p_plan ? 'totalCents')
      or (p_plan->>'totalCents') is null
      or (p_plan->>'totalCents') !~ '^-?[0-9]+$' then
    raise exception 'plan.totalCents must be a numeric string'
      using errcode = 'P0001';
  end if;
  if (p_plan->>'totalCents')::bigint is distinct from v_plan_total then
    raise exception 'plan total_cents does not match metadata.closed_value_cents'
      using errcode = 'P0001';
  end if;

  v_plan_currency := coalesce(p_plan->>'currency', 'BRL');
  if v_plan_currency !~ '^[A-Z]{3}$' then
    raise exception 'plan.currency must be an ISO 4217 code (3 uppercase letters)'
      using errcode = 'P0001';
  end if;

  if not (p_plan ? 'installmentCount')
      or (p_plan->>'installmentCount') is null
      or (p_plan->>'installmentCount') !~ '^[0-9]+$' then
    raise exception 'plan.installmentCount must be a positive integer'
      using errcode = 'P0001';
  end if;
  v_installment_count := (p_plan->>'installmentCount')::int;
  if v_installment_count < 1 then
    raise exception 'plan.installmentCount must be >= 1'
      using errcode = 'P0001';
  end if;

  -- Cycle 1 — T9 review: round-trip calendar validation for
  -- `firstDueDate`. Mirror the same check used on `paidAt` and
  -- `dueDate` so direct callers cannot bypass the JS-side
  -- `validateStrictISODate` contract with `2026-02-31` and friends.
  if (p_plan->>'firstDueDate') is null
     or (p_plan->>'firstDueDate') !~ '^\d{4}-\d{2}-\d{2}$' then
    raise exception 'plan.firstDueDate must match YYYY-MM-DD'
      using errcode = 'P0001';
  end if;
  if to_char(to_date(p_plan->>'firstDueDate', 'YYYY-MM-DD'), 'YYYY-MM-DD')
       <> p_plan->>'firstDueDate' then
    raise exception 'plan.firstDueDate is not a real calendar date'
      using errcode = 'P0001';
  end if;

  if jsonb_typeof(p_installments) <> 'array' then
    raise exception 'installments must be a jsonb array'
      using errcode = 'P0001';
  end if;

  -- Per-element validation. Cycle 1 — T5 extends this loop with the
  -- paid-deposit metadata guards. The legacy guards (position, dueDate,
  -- amountCents) remain unchanged.
  for i in 0 .. jsonb_array_length(p_installments) - 1 loop
    v_elem := p_installments -> i;

    if jsonb_typeof(v_elem) <> 'object' then
      raise exception 'installments[%] must be a jsonb object', i
        using errcode = 'P0001';
    end if;

    v_position_text := v_elem->>'position';
    v_due_date_text := v_elem->>'dueDate';
    v_amount_text   := v_elem->>'amountCents';

    if v_position_text is null or v_position_text !~ '^[0-9]+$' then
      raise exception 'installments[%].position must be a positive integer', i
        using errcode = 'P0001';
    end if;
    if v_position_text::int <= 0 then
      raise exception 'installments[%].position must be > 0', i
        using errcode = 'P0001';
    end if;

    -- Cycle 1 — T9 review: round-trip calendar validation. The regex
    -- alone accepts `2026-02-31` and the subsequent `::date` cast
    -- raises a raw Postgres `22007` error. Mirror the same check we
    -- added for `paidAt` so direct callers cannot bypass the JS-side
    -- `validateStrictISODate` contract.
    if v_due_date_text is null or v_due_date_text !~ '^\d{4}-\d{2}-\d{2}$' then
      raise exception 'installments[%].dueDate must match YYYY-MM-DD', i
        using errcode = 'P0001';
    end if;
    if to_char(to_date(v_due_date_text, 'YYYY-MM-DD'), 'YYYY-MM-DD') <> v_due_date_text then
      raise exception 'installments[%].dueDate is not a real calendar date', i
        using errcode = 'P0001';
    end if;

    if v_amount_text is null or v_amount_text !~ '^[0-9]+$' then
      raise exception 'installments[%].amountCents must be a positive integer', i
        using errcode = 'P0001';
    end if;
    if v_amount_text::bigint <= 0 then
      raise exception 'installments[%].amountCents must be > 0', i
        using errcode = 'P0001';
    end if;

    -- Cycle 1 — T5: paid-deposit metadata. The presence of ANY paid*
    -- key means the row is meant to land as `status='paid'`; the
    -- schema requires paidAt + paidMethod + paidAmountCents together.
    v_paid_at_text     := v_elem->>'paidAt';
    v_paid_method      := v_elem->>'paidMethod';
    v_paid_amount_text := v_elem->>'paidAmountCents';

    if v_paid_at_text is not null
       or v_paid_method is not null
       or v_paid_amount_text is not null then
      -- All three required; the partial triplet is rejected with a
      -- clear P0001 instead of falling through to the DB CHECK
      -- (chk_paid_installment_complete at migration
      -- 20260810090000_payment_plan_db_invariants.sql).
      if v_paid_at_text is null then
        raise exception 'installments[%].paidAt is required when paid* is set', i
          using errcode = 'P0001';
      end if;
      if v_paid_method is null then
        raise exception 'installments[%].paidMethod is required when paid* is set', i
          using errcode = 'P0001';
      end if;
      if v_paid_amount_text is null then
        raise exception 'installments[%].paidAmountCents is required when paid* is set', i
          using errcode = 'P0001';
      end if;
      -- paidAt shape: must be YYYY-MM-DD AND a real calendar date.
      -- The regex alone accepts `2026-02-31` and lets the subsequent
      -- `::date` cast raise a raw PostgreSQL `22007` error — the
      -- audit's "1.8" + "9" gap. Round-trip via `to_char(to_date(...))`
      -- and reject anything that does not survive the year/month/day
      -- read-back. `to_char(...,'YYYY-MM-DD')` is the inverse of
      -- `to_date(...,'YYYY-MM-DD')`, so a string match proves the
      -- date is real.
      if v_paid_at_text !~ '^\d{4}-\d{2}-\d{2}$' then
        raise exception 'installments[%].paidAt must match YYYY-MM-DD', i
          using errcode = 'P0001';
      end if;
      if to_char(to_date(v_paid_at_text, 'YYYY-MM-DD'), 'YYYY-MM-DD') <> v_paid_at_text then
        raise exception 'installments[%].paidAt is not a real calendar date', i
          using errcode = 'P0001';
      end if;
      -- Cycle 1 — T9 review: compare against the Brazil/São Paulo
      -- civil date, not UTC `current_date`. A São Paulo user at
      -- 22:00 BRT (= 01:00 UTC next day) would today see tomorrow's
      -- UTC date and could submit "today" as a future deposit.
      -- The JS-side schema (applyPaymentPlanCrossFieldRules) uses
      -- the same `formatLocalDate(...)` civil-date helper, so the
      -- JS guard and the SQL guard agree on what "today" means.
      if v_paid_at_text::date > (now() at time zone 'America/Sao_Paulo')::date then
        raise exception 'installments[%].paidAt cannot be in the future', i
          using errcode = 'P0001';
      end if;
      -- Postgres rejects unknown labels with the enum's own error
      -- (22P02). Surfacing it as P0001 keeps the rest of the
      -- contract uniform.
      begin
        perform v_paid_method::public.payment_method;
      exception when others then
        raise exception 'installments[%].paidMethod is not a valid payment method', i
          using errcode = 'P0001';
      end;

      -- paidAmountCents must equal amountCents (binary paid-vs-not).
      if v_paid_amount_text !~ '^[0-9]+$' then
        raise exception 'installments[%].paidAmountCents must be a positive integer', i
          using errcode = 'P0001';
      end if;
      if v_paid_amount_text::bigint <> v_amount_text::bigint then
        raise exception 'installments[%].paidAmountCents (%) must equal amountCents (%)',
          i, v_paid_amount_text, v_amount_text
          using errcode = 'P0001';
      end if;

      -- receiptUrl is optional but, when present, must be http(s).
      v_receipt_url := v_elem->>'receiptUrl';
      if v_receipt_url is not null and v_receipt_url !~ '^https?://' then
        raise exception 'installments[%].receiptUrl must start with http:// or https://', i
          using errcode = 'P0001';
      end if;
    end if;
  end loop;

  if exists (
    select 1
    from jsonb_array_elements(p_installments) with ordinality as x(elem, ord)
    where (x.elem->>'position')::int <> x.ord
  ) then
    raise exception 'installments positions must be sequential (1, 2, 3, …) and start at 1'
      using errcode = 'P0001';
  end if;

  insert into public.payment_plans (
    submission_id, agency_id, trip_group_id, traveler_id,
    total_cents, currency, deposit_cents, installment_count,
    first_due_date, payment_method, notes, created_by
  ) values (
    p_submission_id, v_agency_id, v_trip_group_id, v_traveler_id,
    v_plan_total,
    v_plan_currency,
    (p_plan->>'depositCents')::bigint,
    (p_plan->>'installmentCount')::int,
    (p_plan->>'firstDueDate')::date,
    (p_plan->>'paymentMethod')::public.payment_method,
    p_plan->>'notes',
    v_user_id
  )
  returning id into v_plan_id;

  -- Cycle 1 — T5: INSERT extended to write status / paid_at /
  -- paid_amount_cents / paid_method / receipt_url / notes per element
  -- when those keys are present. The defaults from the column
  -- definitions (status='pending', rest NULL) are kept for elements
  -- without paid metadata. The `status` column is derived in PL/pgSQL
  -- (`'paid'` when paidAt is set, otherwise `'pending'`) so a
  -- non-`paid` element never gets a NULL status.
  --
  -- Cycle 1 — T9 review: `paidAt` is a date-only string entered by
  -- the operator. Cast it to a timestamptz anchored at noon SP
  -- (`12:00:00-03:00`) so the stored `paid_at` timestamp falls on
  -- the same calendar day in São Paulo (no drift across the UTC
  -- midnight boundary). The earlier `(x->>'paidAt')::date` cast
  -- would have stored `2026-07-15 00:00:00+00`, which Postgres
  -- would render as `2026-07-14 21:00:00-03` to a São Paulo reader
  -- — same calendar bug as the overdue view for paid installments.
  insert into public.payment_installments (
    payment_plan_id, position, due_date, amount_cents,
    status, paid_at, paid_amount_cents, paid_method, receipt_url, notes
  )
  select
    v_plan_id,
    (x->>'position')::int,
    (x->>'dueDate')::date,
    (x->>'amountCents')::bigint,
    case when x ? 'paidAt' then 'paid'::public.payment_installment_status
         else 'pending'::public.payment_installment_status end,
    case when x ? 'paidAt' then (x->>'paidAt' || ' 12:00:00-03:00')::timestamptz end,
    case when x ? 'paidAt' then (x->>'paidAmountCents')::bigint end,
    case when x ? 'paidAt' then (x->>'paidMethod')::public.payment_method end,
    case when x ? 'paidAt' then x->>'receiptUrl' end,
    x->>'notes'
  from jsonb_array_elements(p_installments) as x;

  -- Sum-check: amount_cents must equal plan total.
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

revoke execute on function public.create_payment_plan_for_submission(
  uuid, uuid, jsonb, jsonb
) from public;
grant execute on function public.create_payment_plan_for_submission(
  uuid, uuid, jsonb, jsonb
) to authenticated;
