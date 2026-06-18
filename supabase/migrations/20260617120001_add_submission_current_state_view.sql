-- supabase/migrations/20260617120001_add_submission_current_state_view.sql
-- Materializes a submission's current status plus the metadata from
-- its most recent transition. Used by getAgencyMetrics and
-- getTripMetrics so we don't run a window function per query.
--
-- security_invoker = on means the view inherits RLS from the
-- underlying tables; no separate policies required.
--
-- Includes s.submitted_at so totalLeadsLast7d counts leads by CREATION
-- date, not by last-transition date (which would miss old leads or
-- over-count recently-touched ones).

create or replace view public.submission_current_state
  with (security_invoker = on) as
select distinct on (s.id)
  s.id as submission_id,
  s.trip_group_id,
  t.agency_id,
  s.status,
  s.submitted_at,
  s.party_size,
  h.metadata,
  h.changed_at as last_transition_at
from public.trip_submissions s
join public.trip_groups t on t.id = s.trip_group_id
left join public.submission_status_history h
  on h.submission_id = s.id
order by s.id, h.changed_at desc;

revoke select on public.submission_current_state from public;
grant select on public.submission_current_state to authenticated;

-- Index to support the distinct on (... order by changed_at desc) pattern.
create index if not exists idx_submission_status_history_submission_changed_at
  on public.submission_status_history(submission_id, changed_at desc);
