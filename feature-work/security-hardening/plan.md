# Plan — security-hardening

**Spec:** `docs/superpowers/specs/2026-07-27-security-hardening-design.md`  
**Audit:** `docs/audits/2026-07-27-security-audit.md`  
**H2:** out of scope (`docs/audits/2026-07-27-security-audit-h2-correction.md`)

## Method

- TDD: failing test → minimal fix → green.
- **Single owner for `supabase/migrations`:** main agent only (no parallel migration edits).
- Parallel subagents only on disjoint `src/**` slices after migration contract is landed (or on pure test-first files that do not touch migrations).
- Skip full lint/typecheck/suite inside subagents; main runs targeted vitest at the end.

## Tasks

### M0 — Cycle pointer
- [x] Spec locked
- [ ] `CURRENT.md` + `work.md`

### M1 — P0 migrations + SQL tests (main)
1. RED: `src/integrations/supabase/__tests__/rls-security-hardening.test.ts` asserting:
   - no effective open self-membership insert (drop present after create)
   - no agencies insert with check true (drop present)
   - submit_public_interest does not `do update set full_name`
   - payment_plans policies mention submission ownership join
   - trip_submissions update cannot freely set status (status immutability clause or RPC-only)
2. GREEN: `supabase/migrations/20260727120000_security_hardening_critical.sql`
3. Keep `create_agency_for_user` as sole bootstrap.

### M2 — Public surface (parallel-safe src)
- H7: `publicSubmissionPayloadSchema` + tests
- H1: `selectTripGroupPublic` allowlist + public type/page consumers + tests
- Cover render: safe URL on public page (cheap while in file)

### M3 — Actions authz (parallel-safe src)
- H5/H6: `requireAgencyContext` + ownership on payments, trips lifecycle, messaging writes, status/bulk actions
- H9: Zod patch schema for `updateFormFieldAction`
- Tests: member forbidden; cross-agency rejected

### M4 — Rate limit (parallel-safe src)
- H8: `src/lib/rate-limit.ts` (or `src/domains/_shared/rate-limit.ts`) presets + fail-closed prod
- Wire login/signup/submitPublicInterestAction
- Unit tests

### M5 — Verify
- Targeted vitest for new/changed tests
- Journal decisions in `work.md`

## Acceptance

- All in-scope finding fixes have automated tests that fail without the fix.
- SQL concat tests encode the security invariants.
- No edit to `docs/audits/*` originals.
- H2 not “fixed” as isolation work.
