-- Migration: allow agency members to insert trip_submissions for manual leads
--
-- Bug context: the original RLS for trip_submissions deliberately omitted an
-- INSERT policy because the only writer was the public submit_public_interest
-- RPC (which runs as the requester via the SECURITY DEFINER function, not as
-- the authenticated user). PR #16 added createManualLeadAction ->
-- insertManualSubmission, which is a *direct* INSERT from the authenticated
-- user. Without an INSERT policy, that path is rejected by RLS:
--
--   "new row violates row-level security policy for table 'trip_submissions'"
--
-- Fix: add the missing owner-scoped INSERT policy, scoped through
-- trip_groups (the same lookup pattern already used for form_fields). This
-- keeps the cross-agency guard in place: an agency member can only insert
-- submissions for trip groups that belong to their agency.
--
-- Regression coverage: src/domains/leads/repositories/__tests__/submissions-manual.test.ts
-- was previously happy-path only; follow-up adds an RLS-aware integration
-- test that exercises this policy via a service-role client.

drop policy if exists "Agency members can insert submissions" on public.trip_submissions;

create policy "Agency members can insert submissions"
  on public.trip_submissions for insert to authenticated
  with check (trip_group_id in (
    select id from public.trip_groups
    where agency_id in (select agency_id from public.agency_members where user_id = auth.uid())
  ));
