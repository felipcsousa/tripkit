-- ============================================================================
-- Cycle 3 — T25: `unmark_installment_as_paid` SECURITY DEFINER RPC
-- ----------------------------------------------------------------------------
-- Source spec (locked): docs/superpowers/specs/2026-08-10-payment-plan-create-hardening-design.md
-- Source plan: feature-work/payment-plan-past-paid/plan.md (T25)
--
-- Reverses a paid installment back to pending in a single PL/pgSQL
-- transaction. Bundles:
--   1. auth.uid() gate (42501 when null),
--   2. agency_members membership in the installment's parent plan's agency
--      (42501 otherwise; mirrors the cycle 1 + cycle 2 patterns),
--   3. p_user_id vs auth.uid() equality (42501 otherwise — defense against a
--      stolen session attributing the reversal to another user),
--   4. installment status = 'paid' (P0001 otherwise — reversal is only
--      valid on a paid row; pending/canceled rows surface a localized
--      conflict message),
--   5. parent plan not archived (P0001 otherwise — archived plans are
--      terminal, mirroring `updateInstallmentAsPaid`'s read gate).
--
-- On success: locks the installment + parent plan, sets status='pending',
-- nulls paid_at / paid_method / paid_amount_cents / receipt_url, and
-- prepends an audit row to `notes`:
--
--   [revertido YYYY-MM-DD por user X — motivo: REASON]
--
-- The date is the São Paulo civil date (timezone-stable; mirrors the
-- existing payment-collection serialization in services/). The bracket
-- and the literal "por user" + "— motivo:" tokens make the audit row
-- grep-able for downstream tools.
--
-- The symmetric `chk_paid_installment_complete` CHECK on
-- payment_installments (migration 20260810090000_payment_plan_db_invariants.sql)
-- accepts the new row because the pending arm covers `paid_* IS NULL`.
--
-- Idempotent (create or replace + drop if exists).
-- ============================================================================

create or replace function public.unmark_installment_as_paid(
  p_installment_id uuid,
  p_agency_id      uuid,
  p_user_id        uuid,
  p_reason         text
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id       uuid := auth.uid();
  v_status        text;
  v_plan_agency   uuid;
  v_archived_at   timestamptz;
  v_notes         text;
  v_audit_line    text;
  v_today         date;
begin
  if v_user_id is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;

  -- Defense-in-depth: keep the p_user_id vs v_user_id check the
  -- cycle 1 hardening introduced on transition_submission_status.
  if p_user_id is distinct from v_user_id then
    raise exception 'p_user_id does not match authenticated user'
      using errcode = '42501';
  end if;

  -- Audit budget: cap the reason at 500 chars at the RPC layer so a
  -- direct PostgREST call (bypassing the JS schema) cannot append an
  -- unbounded string to `notes`. The JS schema already rejects this
  -- client-side, but the RPC is the authoritative gate.
  if p_reason is null or btrim(p_reason) = '' then
    raise exception 'reason is required for reversibility'
      using errcode = 'P0001';
  end if;
  if char_length(p_reason) > 500 then
    raise exception 'reason exceeds 500-character audit budget'
      using errcode = 'P0001';
  end if;

  -- Lock the installment + parent plan (joined) so a concurrent
  -- pay/cancel cannot interleave with the reversal.
  select pi.status,
         pp.agency_id,
         pp.archived_at,
         pi.notes
    into v_status, v_plan_agency, v_archived_at, v_notes
  from public.payment_installments pi
  join public.payment_plans pp on pp.id = pi.payment_plan_id
  where pi.id = p_installment_id
  for update of pi, pp;

  if not found then
    raise exception 'Installment not found' using errcode = 'P0002';
  end if;

  if v_plan_agency is distinct from p_agency_id then
    raise exception 'Installment does not belong to the supplied agency'
      using errcode = '42501';
  end if;
  -- H5 parity: payment mutations require owner/admin role, not just
  -- membership. Without this gate, a `member` could call the RPC
  -- directly via PostgREST and reverse payments, bypassing the
  -- action's role check. The role enum is `agency_role` set by
  -- migration 20260617120000 (owner, admin, member, viewer).
  if not exists (
    select 1 from public.agency_members
    where user_id = v_user_id
      and agency_id = p_agency_id
      and role in ('owner', 'admin')
  ) then
    raise exception 'owner/admin role required to reverse payments'
      using errcode = '42501';
  end if;

  if v_archived_at is not null then
    raise exception 'Payment plan is archived' using errcode = 'P0001';
  end if;

  if v_status is distinct from 'paid' then
    raise exception 'Installment is not paid (current: %)', v_status
      using errcode = 'P0001';
  end if;

  -- Build the audit row. The date is the São Paulo civil date
  -- (timezone-stable). The bracket + "por user" + "— motivo:" tokens
  -- make the row grep-able for downstream tools.
  v_today := (now() at time zone 'America/Sao_Paulo')::date;
  v_audit_line := format(
    '[revertido %s por user %s — motivo: %s]',
    to_char(v_today, 'YYYY-MM-DD'),
    v_user_id::text,
    p_reason
  );

  update public.payment_installments
    set status            = 'pending',
        paid_at           = null,
        paid_method       = null,
        paid_amount_cents = null,
        receipt_url       = null,
        notes = case
          when v_notes is null or v_notes = '' then v_audit_line
          else v_audit_line || E'\n' || v_notes
        end
  where id = p_installment_id;
end;
$$;

revoke execute on function public.unmark_installment_as_paid(
  uuid, uuid, uuid, text
) from public;
grant execute on function public.unmark_installment_as_paid(
  uuid, uuid, uuid, text
) to authenticated;

-- ============================================================================
-- Migration is committed only — `supabase db push` is NOT run by the agent.
-- L-PG (live-Postgres verification queue): assert that calling this RPC
-- from a non-owner/admin session raises 42501, and that an already-pending
-- row raises P0001.
-- ============================================================================
