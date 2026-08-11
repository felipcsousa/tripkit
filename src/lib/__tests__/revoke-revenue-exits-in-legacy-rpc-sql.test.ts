/**
 * Cycle 2 — T17 (revoke legacy transition_submission_status for revenue
 * exits) textual contract test.
 *
 * The migration
 * `supabase/migrations/20260810100004_revoke_revenue_exits_in_legacy_rpc.sql`
 * adds a hard-block at the top of the legacy `transition_submission_status`
 * function: when the source status is `won` AND the target status is in
 * `{lost, new, negotiating}` (the enum value the leads action sends),
 * stable message `'use transition_out_of_revenue_with_archive for revenue exits'`.
 *
 * The function remains callable for non-revenue exits (entering `won`,
 * returning to `negotiating` from a non-`won` state, etc.). The blast
 * radius is the revenue-exit path only — non-revenue transitions are
 * unaffected.
 *
 * The migration is `create or replace` (idempotent) and re-issues the
 * revoke/grant cycle from 20260617120002.
 *
 * IMPORTANT: textual contract only — see `L-PG` in the work journal.
 */
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { describe, expect, it } from "vitest"

const MIGRATION_PATH = resolve(
  __dirname,
  "../../../supabase/migrations/20260810100004_revoke_revenue_exits_in_legacy_rpc.sql",
)

const sql = readFileSync(MIGRATION_PATH, "utf8")

describe("cycle 2 — revoke legacy transition_submission_status for revenue exits", () => {
  it("is committed and not empty", () => {
    expect(sql.length).toBeGreaterThan(0)
  })

  it("uses `create or replace function` (idempotent)", () => {
    expect(sql).toMatch(
      /create or replace function\s+public\.transition_submission_status/,
    )
  })

  it("rejects the revenue-exit combination (source=won AND target in {lost, new, negotiating}) with P0001", () => {
    // The audit's contract: any won → {lost, new, negotiating} call
    // is rejected with a stable message. The function does NOT
    // proceed, regardless of whether an active plan exists. The only
    // path forward is the T16 RPC. The closed set uses the enum
    // value 'negotiating' to match the schema enum at
    // src/domains/leads/schemas/submission.ts.
    expect(sql).toMatch(
      /v_current_status\s*=\s*'won'[\s\S]*?p_to_status\s+in\s*\(\s*'lost'\s*,\s*'new'\s*,\s*'negotiating'\s*\)[\s\S]*?use transition_out_of_revenue_with_archive for revenue exits[\s\S]*?errcode\s*=\s*'P0001'/i,
    )
  })

  it("does NOT block the non-revenue exit path (e.g. won -> won re-attempt is handled by T19, not here)", () => {
    // The legacy function must keep working for:
    //   - entry to 'won' from any non-`won` source (the standard
    //     transition_submission_status success path),
    //   - returns to 'negotiating' from 'contacted' or 'new' (the
    //     bulk path),
    //   - any transition where the source is not 'won'.
    // The textual contract is enforced by the test below: the new
    // gate must be a positive check on `(source = 'won' AND target
    // in closed_set)`, not a blanket block on `target in closed_set`.
    // A non-`won` source status with a non-revenue target must
    // continue to flow through the function.
    expect(sql).toMatch(/v_current_status\s*=\s*'won'\s+and\s+p_to_status\s+in\s*\(\s*'lost'\s*,\s*'new'\s*,\s*'negotiating'\s*\)/i)
  })

  it("preserves the existing agency-parity gate from T15", () => {
    // The T15 migration added a `not exists (select 1 from
    // agency_members where user_id = v_user_id and agency_id = v_agency_id)`
    // check that raises 42501. The T17 gate sits BEFORE the
    // T15 gate in the function body (cheaper check first) and
    // must NOT delete the T15 check. The textual contract is
    // lenient on the ordering but the agency_members check must
    // still be present.
    expect(sql).toMatch(
      /from\s+public\.agency_members[\s\S]*?where\s+user_id\s*=\s*v_user_id\s+and\s+agency_id\s*=\s*v_agency_id/i,
    )
  })

  it("preserves the existing p_user_id impurity check", () => {
    // The 20260618120000 hardening rejects p_user_id != v_user_id.
    // T17 must not silently drop it.
    expect(sql).toMatch(/p_user_id\s+is\s+distinct\s+from\s+v_user_id/i)
  })

  it("revokes execute from public and grants to authenticated (consistent with the rest of the schema)", () => {
    // Re-issued so the function stays inaccessible to anon after
    // the create-or-replace cycle.
    expect(sql).toMatch(
      /revoke\s+execute\s+on\s+function\s+public\.transition_submission_status/,
    )
    expect(sql).toMatch(
      /grant\s+execute\s+on\s+function\s+public\.transition_submission_status[\s\S]*?to\s+authenticated/,
    )
  })
})
