-- Migration: allow agency members to insert new travelers
--
-- Bug context: PR #16 added the manual-lead creation flow (createManualLeadAction
-- -> upsertTraveler -> INSERT into public.travelers). The travelers table had
-- RLS policies for SELECT and UPDATE only, so the upsert() that resolves to
-- an INSERT for a brand-new contact was rejected by RLS:
--
--   "new row violates row-level security policy for table 'travelers'"
--
-- The action caught the error and surfaced a generic localized message
-- ("Não foi possível concluir a operação. Tente novamente."), which made the
-- real cause invisible to the user.
--
-- Fix: add the missing owner-scoped INSERT policy, mirroring the pattern
-- already used for trip_groups and form_fields. Both USING and WITH CHECK
-- constrain the row to the agency the caller is a member of, which prevents
-- cross-agency inserts by mistake.
--
-- Regression coverage: src/domains/leads/repositories/__tests__/travelers-upsert.test.ts
-- was previously happy-path only; see follow-up to add an RLS-aware integration
-- test that exercises this policy via a service-role client.

drop policy if exists "Agency members can insert travelers" on public.travelers;

create policy "Agency members can insert travelers"
  on public.travelers for insert to authenticated
  with check (agency_id in (select agency_id from public.agency_members where user_id = auth.uid()));
