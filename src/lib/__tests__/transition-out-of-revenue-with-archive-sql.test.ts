/**
 * Cycle 2 — T16 (atomic transition_out_of_revenue_with_archive RPC)
 * textual contract test.
 *
 * The migration
 * `supabase/migrations/20260810100003_transition_out_of_revenue_with_archive.sql`
 * creates a new SECURITY DEFINER function that bundles a revenue-exit
 * status transition (won → {lost, new, negotiating}) with the archive
 * of the lead's active payment plan (if any) and the cancel of pending
 * installments, in a single PL/pgSQL transaction.
 *
 * The function closes three gaps the audit flagged:
 *  1. The legacy `transition_submission_status` is the only path
 *     agents can take to leave the revenue status. Without the
 *     archive happening inside the same transaction, a partial
 *     failure can leave the lead with a new status but the
 *     orphaned plan still active. The new RPC enforces the
 *     "transition + archive" invariant atomically.
 *  2. The audit flagged that allowing `transition_submission_status`
 *     to leave revenue at all is itself a backdoor — operators can
 *     `update` a won lead to lost/new/negotiating without an
 *     explicit archive step. T17 closes the backdoor on the legacy
 *     path; T16 is the only place a revenue exit can be performed
 *     from now on.
 *  3. The closed `p_to_status` set — `'lost' | 'new' | 'negotiating'` —
 *     is validated inside the function with P0001, so a forged
 *     status cannot reach the history row. (The plan originally
 *     wrote "negotiation" but the submission_status enum is
 *     `negotiating`; the SQL gate uses the enum value so the
 *     action's toStatus matches one-for-one.)
 *
 * The function is gated by owner/admin membership and rejects:
 *  - 42501 for callers outside the submission's agency,
 *  - P0001 for any p_to_status outside the closed set,
 *  - P0001 when the source status is not `won`,
 *  - P0001 when an active plan exists and the metadata does not
 *    carry `archive_intent: true`.
 *
 * IMPORTANT: textual contract only — see `L-PG` in the work journal.
 */
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { describe, expect, it } from "vitest"

const MIGRATION_PATH = resolve(
  __dirname,
  "../../../supabase/migrations/20260810100003_transition_out_of_revenue_with_archive.sql",
)

const sql = readFileSync(MIGRATION_PATH, "utf8")

describe("cycle 2 — transition_out_of_revenue_with_archive RPC", () => {
  it("is committed and not empty", () => {
    expect(sql.length).toBeGreaterThan(0)
  })

  describe("function signature", () => {
    it("creates a SECURITY DEFINER function with the locked signature", () => {
      expect(sql).toMatch(
        /create\s+or\s+replace\s+function\s+public\.transition_out_of_revenue_with_archive\s*\(\s*p_submission_id\s+uuid\s*,\s*p_agency_id\s+uuid\s*,\s*p_user_id\s+uuid\s*,\s*p_to_status\s+text\s*,\s*p_metadata\s+jsonb\s*\)\s+returns\s+uuid/i,
      )
    })

    it("declares plpgsql + security definer + set search_path = public", () => {
      const funcBlock = sql.match(
        /create\s+or\s+replace\s+function\s+public\.transition_out_of_revenue_with_archive[\s\S]*?language\s+plpgsql[\s\S]*?security\s+definer[\s\S]*?set\s+search_path\s*=\s*public/i,
      )
      expect(funcBlock, "function block must declare language, security, and search_path").not.toBeNull()
    })
  })

  describe("validation gates", () => {
    it("raises 42501 when the caller is not authenticated", () => {
      expect(sql).toMatch(
        /v_user_id\s+is\s+null[\s\S]*?raise\s+exception\s+'Not authenticated'[\s\S]*?errcode\s*=\s*'42501'/i,
      )
    })

    it("raises 42501 when the caller is outside the submission's agency", () => {
      expect(sql).toMatch(
        /from\s+public\.agency_members[\s\S]*?where\s+user_id\s*=\s*v_user_id\s+and\s+agency_id\s*=\s*v_agency_id[\s\S]*?errcode\s*=\s*'42501'/i,
      )
    })

    it("rejects p_to_status outside the closed {lost, new, negotiating, contacted} set with P0001", () => {
      // The atomic RPC's closed set includes `contacted` to match
      // the UI's leave-won target. The literal SQL must reference
      // all four values in the `not in (...)` clause and the
      // error message must include all four labels.
      expect(sql).toMatch(
        /p_to_status\s+not\s+in\s*\(\s*'lost'\s*,\s*'new'\s*,\s*'negotiating'\s*,\s*'contacted'\s*\)[\s\S]*?target_status must be one of lost\|new\|negotiating\|contacted/i,
      )
    })
    it("rejects non-revenue source status (must currently be 'won') with P0001", () => {
      expect(sql).toMatch(
        /v_current_status\s+is\s+distinct\s+from\s+'won'[\s\S]*?errcode\s*=\s*'P0001'/i,
      )
    })

    it("rejects when an active plan exists and p_metadata->>'archive_intent' is not 'true' (P0001)", () => {
      // The audit's "explicit archive intent" requirement. The
      // gate reads the metadata key the JS side forwards and
      // rejects when the value is not the JSON-equivalent of
      // `true`. The metadata is a jsonb field so the comparison
      // uses `= true` (not `= 'true'`). The SQL form is
      // `(p_metadata ->> 'archive_intent')::boolean is distinct from true`
      // — note the space between `->>` and the quoted key. The
      // error message and the errcode follow on subsequent lines.
      expect(sql).toMatch(
        /p_metadata\s*->>\s*'archive_intent'\s*\)\s*::boolean\s+is\s+distinct\s+from\s+true[\s\S]*?archive_intent must be true[\s\S]*?errcode\s*=\s*'P0001'/,
      )
    })
  })

  describe("atomic write", () => {
    it("locks the trip_submissions + payment_plans rows for the transition", () => {
      expect(sql).toMatch(/for\s+update/i)
    })

    it("writes the status change + the history row + the archive + the installment cancel in the same function", () => {
      expect(sql).toMatch(
        /update\s+public\.trip_submissions[\s\S]*?set\s+status\s*=\s*p_to_status/i,
      )
      expect(sql).toMatch(
        /insert\s+into\s+public\.submission_status_history/i,
      )
      expect(sql).toMatch(
        /update\s+public\.payment_plans[\s\S]*?set\s+archived_at\s*=\s*now\(\)/i,
      )
      expect(sql).toMatch(
        /update\s+public\.payment_installments[\s\S]*?set\s+status\s*=\s*'canceled'/i,
      )
    })
  })

  describe("grants", () => {
    it("revokes execute from public and grants to authenticated", () => {
      expect(sql).toMatch(
        /revoke\s+execute\s+on\s+function\s+public\.transition_out_of_revenue_with_archive/,
      )
      expect(sql).toMatch(
        /grant\s+execute\s+on\s+function\s+public\.transition_out_of_revenue_with_archive[\s\S]*?to\s+authenticated/,
      )
    })
  })
})
