-- Allow historical archived payment plans while keeping one active plan per submission.
--
-- The original payment_plans table enforced a single row per submission via the
-- unnamed `unique (submission_id)` constraint, which Postgres named
-- `payment_plans_submission_id_key`. That prevents archiving a plan (setting
-- archived_at) and inserting a new active one for the same submission.
--
-- We replace the absolute unique constraint with a partial unique index that
-- only applies to active plans (archived_at is null). This keeps the invariant
-- "one active plan per submission" while permitting any number of archived
-- historical plans.

alter table public.payment_plans
  drop constraint if exists payment_plans_submission_id_key;

create unique index if not exists uq_payment_plans_one_active_per_submission
  on public.payment_plans(submission_id)
  where archived_at is null;
