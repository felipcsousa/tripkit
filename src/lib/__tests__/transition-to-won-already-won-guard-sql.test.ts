/**
 * Cycle 2 — T19 (transition_to_won_with_payment_plan rejects already-won)
 * textual contract test.
 *
 * The migration
 * `supabase/migrations/20260810100005_reject_already_won_in_transition_rpc.sql`
 * closes the `won → won` audit loophole the 2026-08-10 audit flagged.
 * Any `current_status = 'won'` is rejected with `P0001` + the message
 * `submission is already won; use create_payment_plan_for_submission`,
 * regardless of whether `p_metadata->>'closed_value_cents'` is present.
 *
 * The check runs BEFORE the closed_value_cents validation so a forged
 * closed value cannot bypass the gate. The legitimate path for an
 * already-won lead to acquire a plan is `create_payment_plan_for_submission`
 * (cycle 1 v2 migration).
 *
 * IMPORTANT: textual contract only — see `L-PG` in the work journal.
 */
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { describe, expect, it } from "vitest"

const MIGRATION_PATH = resolve(
  __dirname,
  "../../../supabase/migrations/20260810100005_reject_already_won_in_transition_rpc.sql",
)

const sql = readFileSync(MIGRATION_PATH, "utf8")

describe("cycle 2 — transition_to_won_with_payment_plan rejects already-won", () => {
  it("is committed and not empty", () => {
    expect(sql.length).toBeGreaterThan(0)
  })

  it("uses `create or replace function` (idempotent)", () => {
    expect(sql).toMatch(
      /create or replace function\s+public\.transition_to_won_with_payment_plan/,
    )
  })

  it("rejects current_status = 'won' with a stable P0001 message", () => {
    // The check must raise P0001 (not 42501 not 22P02) and use the
    // exact message the action layer maps to a localized toast.
    expect(sql).toMatch(/v_current_status\s*=\s*'won'/)
    expect(sql).toMatch(
      /raise exception 'submission is already won; use create_payment_plan_for_submission'[\s\S]*?errcode = 'P0001'/i,
    )
  })


  it("does not regress to a status-not-equal guard (the original gap)", () => {
    // The original draft used `is distinct from 'won'` to allow
    // re-transitions to won. The new gate checks `=` (already won),
    // so a `is distinct from` regression would re-open the loophole.
    expect(sql).not.toMatch(/v_current_status\s+is\s+distinct\s+from\s+'won'/)
  })


  it("revokes from public and grants to authenticated (consistent with the rest of the SECURITY DEFINER surface)", () => {
    expect(sql).toMatch(
      /revoke execute on function public\.transition_to_won_with_payment_plan\([\s\S]*?\) from public/,
    )
    expect(sql).toMatch(
      /grant execute on function public\.transition_to_won_with_payment_plan\([\s\S]*?\) to authenticated/,
    )
  })
})
