/**
 * Cycle 2 — T15 (transition_submission_status agency-parity check) textual
 * contract test.
 *
 * The migration
 * `supabase/migrations/20260810100002_gate_transition_submission_status_by_agency.sql`
 * adds an agency-membership parity check to the legacy
 * `transition_submission_status` RPC. The current function only
 * verifies `p_user_id` is present (it actually uses `auth.uid()`
 * after migration 20260617130000_fix_transition_submission_status_use_auth_uid.sql
 * so the `p_user_id` parameter is no longer trusted).
 *
 * The audit flagged that the function does NOT verify the caller's
 * `agency_members` row covers the submission's `trip_groups.agency_id`
 * for the direct PostgREST path. Today the function trusts that the
 * caller has access via the SECURITY DEFINER + RLS combination, but
 * RLS depends on policies being in place; this explicit gate is the
 * defense-in-depth backstop the audit asks for.
 *
 * The migration is `create or replace function` (idempotent) and the
 * existing `p_user_id` impurity check at migration 20260618120000 is
 * preserved.
 *
 * IMPORTANT: textual contract only — see `L-PG` in the work journal.
 */
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { describe, expect, it } from "vitest"

const MIGRATION_PATH = resolve(
  __dirname,
  "../../../supabase/migrations/20260810100002_gate_transition_submission_status_by_agency.sql",
)

const sql = readFileSync(MIGRATION_PATH, "utf8")

describe("cycle 2 — transition_submission_status agency-parity check migration", () => {
  it("is committed and not empty", () => {
    expect(sql.length).toBeGreaterThan(0)
  })

  it("uses `create or replace function` (idempotent)", () => {
    expect(sql).toMatch(
      /create or replace function\s+public\.transition_submission_status/,
    )
  })

  it("locks the trip_submissions row for the agency read (defense-in-depth on top of the for-update lock)", () => {
    // The existing function already does
    //   select ts.status, tg.agency_id into ... from trip_submissions
    //   join trip_groups ... for update;
    // The new gate reads v_agency_id from that local variable, so
    // the migration must NOT add a second for-update; the existing
    // FOR UPDATE lock is the canonical read.
    expect(sql).toMatch(/tg\.agency_id[\s\S]*?for\s+update/i)
  })

  it("checks agency_members membership for the caller's user_id against the submission's agency_id", () => {
    // The new gate is an `if not exists (...)` check on
    // agency_members. The function uses the local v_user_id
    // binding (which is auth.uid() with a non-null guard up
    // front) so the migration does not re-invoke auth.uid()
    // inside the check. This is the audit's "defense-in-depth on
    // top of the existing agency_members RLS" requirement.
    expect(sql).toMatch(
      /from\s+public\.agency_members[\s\S]*?where\s+user_id\s*=\s*v_user_id\s+and\s+agency_id\s*=\s*v_agency_id/i,
    )
  })

  it("raises 42501 for callers outside the submission's agency", () => {
    expect(sql).toMatch(
      /raise\s+exception[\s\S]*?errcode\s*=\s*'42501'[\s\S]*?Not authorized/i,
    )
  })

  it("preserves the existing p_user_id impurity check (cycle 1 review)", () => {
    // The existing function reads p_user_id and rejects when it
    // differs from auth.uid() (the 20260618120000 hardening). The
    // new gate must NOT silently drop that check. The textual
    // contract asserts the p_user_id comparison is still present.
    expect(sql).toMatch(/p_user_id\s+is\s+distinct\s+from\s+v_user_id/i)
  })

  it("revokes execute from public and grants to authenticated (consistent with the rest of the schema)", () => {
    // The legacy grants from migration 20260617120002 are re-issued
    // here so the function stays inaccessible to anon. The textual
    // contract is intentionally lenient about the parameter list
    // shape (the existing function signature is
    // (uuid, text, jsonb, uuid)) — we only assert the grants touch
    // the function and the right roles.
    expect(sql).toMatch(
      /revoke\s+execute\s+on\s+function\s+public\.transition_submission_status/,
    )
    expect(sql).toMatch(
      /grant\s+execute\s+on\s+function\s+public\.transition_submission_status[\s\S]*?to\s+authenticated/,
    )
  })
})
