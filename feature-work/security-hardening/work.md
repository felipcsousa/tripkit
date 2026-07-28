# work.md — security-hardening

## Decisions

- H2 excluded per correction addendum (PG USING defaults to WITH CHECK).
- One migration file owns all RLS/RPC P0+H3+H4 changes to avoid policy thrash.
- Main agent exclusively edits `supabase/migrations/**`.
- App-layer slices may run in parallel after RED tests exist.
- Rate limit: in-process store sufficient for single Node instance on Guara; fail-closed in production when limiter throws/unavailable.
- trip_submissions status: enforce `status` immutability on direct UPDATE (`NEW.status IS NOT DISTINCT FROM OLD.status`) rather than dropping all UPDATEs (app still patches custom fields / contact via authenticated update paths).

## Log

- Cycle opened on branch `felipcsousa/security-audit`.

## 2026-07-27 — P0 migration

- Migration: `supabase/migrations/20260727120000_security_hardening_critical.sql`
- H3: column privileges (REVOKE UPDATE + GRANT non-status cols). Rejected
  `current_user = session_user` trigger — broken under PostgREST
  (`authenticator` + `SET ROLE authenticated`).
- C3: `tg.agency_id = payment_plans.agency_id` correlation so multi-membership
  cannot bind plan of A to submission of B.
- C2: `ON CONFLICT DO NOTHING` + select id; bounds in RPC; party_size=1.
- No Docker here; migrations go to prod after **git commit** then remote apply.
  Executable proof: `npm run smoke:security` with `SMOKE_ENV=staging` after deploy.
- SQL unit guardrails: `src/integrations/supabase/__tests__/rls-security-hardening.test.ts` (7 green).

## H8 rate limit — Cloudflare free, not Redis

- User choice: no Redis/Upstash; prefer free Cloudflare.
- Production fail-closed gate in app: deny when request lacks `CF-Ray`
  (treat as origin bypass). Second line: in-process counters + public_form
  IP bucket from `CF-Connecting-IP` only when `CF-Ray` present.
- **H8 is NOT fully closed in code alone.** Ops must still:
  1. Orange-cloud DNS + WAF/Rate limiting rules on `/login*`, `/f/*`, POSTs.
  2. Lock Guara origin to Cloudflare IP ranges (else CF headers are forgeable).
- Until (1)+(2) are verified on the real deploy, treat H8 as open/ops-blocked.
- Do not claim shared rate limiting solely from the in-app memory path.

## Form-field authorization correction

- Advisory caught that caller-supplied `tripId` alone did not bind a field-ID
  mutation to that trip. `edit`, `archive`, and `reinstate` now resolve
  `fieldId -> trip_group_id -> agency_id` and require an exact trip match.
- Repository writes also constrain `id` **and** `trip_group_id`; this prevents
  a service-level caller from applying an unscoped field-ID write.
- Verification: 29 targeted files, 370 tests green; `npm run typecheck` and
  `npm run lint` pass (lint has 28 pre-existing warnings, zero errors).

## Deployment verification blocked

- `SMOKE_ENV=local npm run smoke:security` correctly refused: this worktree
  has no Supabase URL, publishable/anon key, or service-role key.
- No database migration was applied. Run the committed migration and
  `SMOKE_ENV=staging npm run smoke:security` from an authorized deployment
  environment.
- H8 remains operations-blocked until Cloudflare edge rules and Guara origin
  IP lock are verified; in-process counters are not shared rate limiting.

- Production build: `npm run build` passed on 2026-07-27.
