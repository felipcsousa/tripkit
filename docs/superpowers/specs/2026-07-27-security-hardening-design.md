# Security Hardening — Critical & High Fixes

**Status:** Locked  
**Date:** 2026-07-27  
**Branch:** `felipcsousa/security-audit`  
**Source audits:**
- `docs/audits/2026-07-27-security-audit.md`
- `docs/audits/2026-07-27-security-audit-h2-correction.md` (H2 superseded — **out of scope**)

## Intent

Close Critical and still-valid High findings so that:

1. Authenticated attackers cannot self-join arbitrary agencies or mint orphan agencies.
2. Anonymous public submit cannot overwrite existing traveler PII or write unbounded payloads.
3. Payment plan rows cannot bind foreign submissions.
4. Public form does not leak internal tenant IDs.
5. Mutating server actions enforce owner/admin + agency ownership (not UI-only).
6. Status changes cannot bypass audit RPCs via direct PostgREST UPDATE.
7. Public/auth surfaces have fail-closed rate limits.
8. Form-field patches are Zod-allowlisted.

## In scope (valid findings)

| ID | Severity | Fix summary |
| --- | --- | --- |
| C1 | Critical | Drop open `agency_members` self-insert policy |
| C2 | Critical | Public RPC: no traveler name/phone overwrite; bounds in SQL |
| C3 | Critical | `payment_plans` INSERT/UPDATE require owned `submission_id` |
| H4 | High | Drop open `agencies` INSERT (`WITH CHECK true`); bootstrap RPC only |
| H1 | High | Public trip select allowlist (no `agency_id` to client) |
| H3 | High | Block direct `trip_submissions.status` UPDATE; RPC-only transitions |
| H5 | High | Mutating actions use `requireAgencyContext` (owner/admin) where product requires |
| H6 | High | Trip/status mutations check caller agency before write/RPC |
| H7 | High | `customFieldLimits` on public payload + RPC custom bounds |
| H8 | High | Fail-closed rate limit on public submit + auth login/signup |
| H9 | High | Zod allowlist on `updateFormFieldAction` |

## Out of scope

- **H2** — superseded by correction addendum (PG USING→WITH CHECK default). Explicit WITH CHECK hygiene is optional P2, not this cycle.
- Medium/Low (CSP nonces, HttpOnly cookies, docs secret scrub, query-key agency partition) unless trivial while touching a file.
- Live forensics / credential rotation (ops).
- Invite-token membership flow (P3).

## Design decisions

### RLS / RPC (single migration wave)

One forward migration (timestamped) that:

1. `DROP POLICY "Users can insert own membership"`.
2. `DROP POLICY "Authenticated users can insert agencies"`.
3. Replace `submit_public_interest`:
   - On email conflict: `DO NOTHING` then `SELECT id` (keep existing full_name/phone).
   - Force `party_size = 1` (ignore client).
   - Cap `notes` length (1000) and reject oversized `custom` jsonb (char/key bounds aligned with app).
   - Keep deadline + required-field checks.
4. Recreate `payment_plans` INSERT/UPDATE policies with submission ownership subquery via `trip_groups.agency_id ∈ get_my_agency_ids()`.
5. Remove broad `trip_submissions` UPDATE policy for status mutation path:
   - Prefer: drop generic UPDATE; add narrow UPDATE policy that allows only non-status columns **or** revoke direct status updates by replacing policy so status cannot change except via SECURITY DEFINER RPCs.
   - Chosen approach: replace UPDATE policy with one that requires `status` IS NOT DISTINCT FROM the existing row's status (using a check that old.status = new.status), allowing other column updates the app still needs (notes/custom via authenticated members). Status transitions remain RPC-only.

Bootstrap `create_agency_for_user` remains the only agency+owner creation path (SECURITY DEFINER).

### App layer

- `requireAgencyContext` on payments mutations, trips mutations, messaging writes, lead status transitions (not only manual lead/notes).
- Ownership: load submission/trip agency and compare to `ctx.agencyId` before RPC.
- `publicSubmissionPayloadSchema.custom` uses `customFieldLimits`.
- `selectTripGroupPublic` selects only public columns; public page/types consume a narrowed type.
- `updateFormFieldAction` parses through a strict patch schema (no `trip_group_id` / `deleted_at`).
- Rate limit module: named presets, memory store for single-node, **fail-closed when `NODE_ENV=production` and store/backend unavailable**; fail-open only in development. Applied to `submitPublicInterestAction`, `login`, `signup`.

### Testing (TDD)

- **Red first:** migration SQL assertion tests (existing repo pattern) + action/schema unit tests.
- Migration tests assert final SQL surface across all migrations (concat), including drop of bad policies and presence of hardened RPC/policy text.
- App tests mock supabase/current-agency; assert 403 paths for member role and cross-agency IDs.
- Rate limit: unit tests for allow/deny and prod fail-closed.

## Non-goals / constraints

- No service-role in app runtime.
- Server actions return static localized errors (no `error.message` leak).
- Do not edit immutable audits.
- Migrations committed before any `db push` (AGENTS.md).
