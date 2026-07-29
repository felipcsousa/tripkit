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

## RPC boundary follow-up

- Final independent review identified three PostgREST bypasses: direct anonymous
  public-submit RPC execution, member-capable payment-plan RLS, and
  owner/admin checks absent from `SECURITY DEFINER` status/payment paths.
- Added `20260727130000_harden_rpc_execution_boundaries.sql`: public-submit is
  now service-role-only; payment-plan policies filter owner/admin; database
  triggers enforce the same role at status and payment-plan write boundaries.
- `submitPublicInterestAction` calls the service-role-only RPC through the
  dedicated lazy `Proxy` singleton in `src/integrations/supabase/service-role.ts`.
- Full verification after this follow-up: `npm run test` — 300 files / 2679
  tests green; `npm run typecheck` green; `npm run lint` zero errors (28
  existing warnings).

## Supabase API-key migration

- Replaced active `SUPABASE_SERVICE_ROLE_KEY` references with
  `SUPABASE_SECRET_KEY`; Guara must receive a new `sb_secret_...` key.
- Publishable browser configuration remains
  `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...`.
- Verification: `npm run test` (300 files / 2679 tests), typecheck, and
  production build passed after the rename.

## Cloudflare origin authentication

- Guara Shield is observability-only; current public docs expose no ingress
  firewall, source-IP allowlist, or request-time WAF configuration.
- Guara supports CNAME subdomains only. Production is `www.sherdb.com`;
  Cloudflare redirects `sherdb.com` to that canonical host.
- Added a production-only `CF_ORIGIN_SECRET` gate. Cloudflare must **set**
  (overwrite, never add) `X-Origin-Verify` on every request. Missing or
  non-matching values receive `403` before auth or route handling.
- Verification: 301 test files / 2682 tests, typecheck, and production build
  green.

## Static-origin coverage

- Moved origin authentication to the top-level Next proxy and expanded its
  matcher to every path, preventing direct static-origin bandwidth bypass.
- After authentication, the former static paths return immediately and do not
  trigger Supabase session refresh or login redirects.
- Verification: targeted proxy/origin/middleware suite (18 tests) and
  typecheck green.

## Static response headers

- Accepted static-origin responses now receive the same security headers as
  dynamic middleware responses.
- Verification after the final proxy change: lint has 0 errors and 28
  pre-existing warnings; 302 test files / 2685 tests and production build
  green.

## Public metadata coverage

- Kept the origin gate on every request while exempting all `/_next/` paths,
  public asset extensions, and Next metadata routes from session refresh.
- Verification: lint has 0 errors and 28 pre-existing warnings; 302 test files
  / 2690 tests and production build green.

## Static-path authorization boundary

- Replaced extension-based bypassing with an explicit allowlist of existing
  public files, Next metadata endpoints, and the `/_next/` namespace.
- A route merely ending in an asset-like extension remains behind the session
  guard.
- Verification: lint has 0 errors and 28 pre-existing warnings; 302 test files
  / 2691 tests and production build green.
