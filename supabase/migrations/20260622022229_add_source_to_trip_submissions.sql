-- Manual lead creation — extend trip_submissions with source + audit column.
-- Dependencies (NOT created here, expected to already exist on `travelers`):
--   UNIQUE (agency_id, email) — required for upsertTraveler onConflict to work
--   INDEX (agency_id) — already exists as idx_travelers_agency
-- Existing RLS policies on trip_submissions remain valid; no policy changes needed
-- because INSERT/UPDATE/SELECT are already scoped to agency membership via profiles.

ALTER TABLE public.trip_submissions
  ADD COLUMN source text NOT NULL DEFAULT 'public_form'
    CHECK (source IN ('public_form', 'manual')),
  ADD COLUMN created_by_user_id uuid
    REFERENCES public.profiles(id) ON DELETE SET NULL;

CREATE INDEX idx_trip_submissions_trip_source
  ON public.trip_submissions(trip_group_id, source);

CREATE INDEX IF NOT EXISTS idx_travelers_agency_phone
  ON public.travelers(agency_id, phone);

COMMENT ON COLUMN public.trip_submissions.source IS
  'Origem da submission: public_form (default, formulário público) ou manual (registrado por agency member)';
COMMENT ON COLUMN public.trip_submissions.created_by_user_id IS
  'Profile do agency member que criou a submission. NULL para submissions do form público.';
