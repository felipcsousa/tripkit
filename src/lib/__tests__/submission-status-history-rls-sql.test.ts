/**
 * Cycle 2 — T14 (submission_status_history RLS tightening) textual
 * contract test.
 *
 * The migration
 * `supabase/migrations/20260810100001_tighten_submission_status_history_rls.sql`
 * closes three gaps the audit flagged on the legacy open INSERT policy
 * ("Agency members can insert status history" from migration
 * 20260606020616_add_history_insert_policy_and_rpc_hardening.sql):
 *
 *  1. The open policy allows ANY agency member — including member-role
 *     callers — to forge a history row attributing a status change to
 *     another agency. The replacement policy is owner/admin only.
 *  2. The `metadata->>'closed_value_cents'` value is consumed by
 *     `create_payment_plan_for_submission` and by the won-history read
 *     in the dashboard. A forged value (negative, non-numeric, above
 *     the 1e11 monetary cap) lands on the table unchecked today, then
 *     the next `::bigint` cast raises a raw `22P02`/`22003` from
 *     Postgres. The CHECK constraint validates the value at insert time
 *     so the schema is the only source of truth for the bound.
 *  3. The CHECK must read the ROOT key `metadata->>'closed_value_cents'`,
 *     NOT the nested `'fixed'->>'closed_value_cents'`. The create-plan
 *     RPC and the dashboard read exactly the root key; validating the
 *     nested key would let a forged root key slip through and re-open
 *     the original "22P02 leak" gap.
 *
 * IMPORTANT: textual contract only — see `L-PG` in the work journal.
 */
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { describe, expect, it } from "vitest"

const MIGRATION_PATH = resolve(
  __dirname,
  "../../../supabase/migrations/20260810100001_tighten_submission_status_history_rls.sql",
)

const sql = readFileSync(MIGRATION_PATH, "utf8")

/**
 * Extract the body of the new `chk_submission_status_history_closed_value_cents`
 * CHECK constraint from the migration. The constraint's name appears in
 * `add constraint <name>` and the body in `check (...)` — separated by a
 * line break — so the regex spans newlines.
 */
function getClosedValueCentsCheckBody(): string {
  // Extract the body of the `chk_submission_status_history_closed_value_cents`
  // CHECK constraint. The original regex used non-greedy matching
  // that closed at the first `)` it could find — fine for the
  // single-condition body, but the T14 patch adds nested `octet_length(...)`
  // and `metadata->>'closed_value_cents'))` substrings that confuse
  // the balance. We walk the body character-by-character to find the
  // matching closing `)` for the constraint's `check (`.
  const start = sql.search(
    /add\s+constraint\s+chk_submission_status_history_closed_value_cents[\s\S]*?check\s*\(/i,
  )
  if (start === -1) {
    throw new Error(
      "Could not find the chk_submission_status_history_closed_value_cents CHECK body in the migration",
    )
  }
  const openParen = sql.indexOf("(", start)
  if (openParen === -1) {
    throw new Error("Could not find the opening paren of the CHECK body")
  }
  let depth = 1
  let i = openParen + 1
  while (i < sql.length && depth > 0) {
    const ch = sql[i]
    if (ch === "(") depth++
    else if (ch === ")") depth--
    if (depth === 0) break
    i++
  }
  if (depth !== 0) {
    throw new Error("Could not find the matching closing paren of the CHECK body")
  }
  return sql.substring(openParen + 1, i)
}

describe("cycle 2 — submission_status_history RLS tightening migration", () => {
  it("is committed and not empty", () => {
    expect(sql.length).toBeGreaterThan(0)
  })

  describe("INSERT policy", () => {
    it("drops the open 'Agency members can insert status history' policy", () => {
      // The legacy policy allowed ANY agency member (no role gate).
      // The replacement is owner/admin only.
      expect(sql).toMatch(
        /drop\s+policy\s+if\s+exists\s+"Agency members can insert status history"\s+on\s+public\.submission_status_history/,
      )
    })

    it("replaces it with a policy that requires role in (owner, admin)", () => {
      // The new policy gates on get_my_agency_ids() with role in
      // ('owner', 'admin'), mirroring the payment_plans INSERT policy
      // at 20260727120000_security_hardening_critical.sql.
      const policyBlock = sql.match(
        /create\s+policy[\s\S]+?on\s+public\.submission_status_history[\s\S]+?for\s+insert[\s\S]+?;/i,
      )
      expect(policyBlock, "an INSERT policy must be re-created").not.toBeNull()
      expect(policyBlock![0]).toMatch(/role\s+in\s*\(\s*'owner'\s*,\s*'admin'\s*\)/)
    })

    it("keeps the changed_by_user_id = auth.uid() invariant (no impersonation)", () => {
      // The existing RLS contract (changed_by_user_id = auth.uid()) is
      // preserved alongside the new role gate; an agency member can't
      // attribute a forged status change to another user.
      expect(sql).toMatch(/changed_by_user_id\s*=\s*auth\.uid\(\)/)
    })
  })

  describe("CHECK constraint on metadata->>'closed_value_cents'", () => {
    it("adds the constraint idempotently (drop if exists then add)", () => {
      // The migration uses two separate ALTER statements: one to
      // drop the old constraint and one to add the new one. Both
      // must be present so re-applying the migration is a no-op.
      expect(sql).toMatch(
        /alter\s+table\s+public\.submission_status_history[\s\S]*?drop\s+constraint\s+if\s+exists\s+chk_submission_status_history_closed_value_cents/,
      )
      expect(sql).toMatch(
        /alter\s+table\s+public\.submission_status_history[\s\S]*?add\s+constraint\s+chk_submission_status_history_closed_value_cents/,
      )
    })

    it("reads the ROOT key metadata->>'closed_value_cents' (not the nested 'fixed'->>'closed_value_cents')", () => {
      // CRITICAL: the create-plan RPC consumes the root key, so the
      // CHECK must read the same key. Validating the nested 'fixed'
      // path would leave the root key unchecked and re-open the
      // 22P02 leak.
      const body = getClosedValueCentsCheckBody()
      expect(body).toMatch(/metadata->>'closed_value_cents'/)
      expect(body).not.toMatch(/'fixed'->>'closed_value_cents'/)
    })

    it("rejects non-numeric strings (the `~ '^[0-9]+$'` gate)", () => {
      // The CHECK requires the value to match `^[0-9]+$`. A non-numeric
      // value like `'1e9'` or `'-1'` fails the regex; the conjunction
      // becomes false; the whole OR short-circuits to a violation.
      const body = getClosedValueCentsCheckBody()
      expect(body).toMatch(/closed_value_cents'\)\s*~\s*'\^\[0-9\]\+\$'/i)
    })

    it("bounds 1..11-digit values by length alone (T14 patch — short class)", () => {
      // T14 patch (corrected): values with 1..11 digits are
      // strictly less than 1e11, so the regex + length bound is
      // sufficient. The literal SQL is
      // `octet_length(...) between 1 and 11`.
      const body = getClosedValueCentsCheckBody()
      expect(body).toMatch(
        /octet_length\(metadata->>'closed_value_cents'\)\s+between\s+1\s+and\s+11/i,
      )
    })

    it("accepts exactly 12 digits ONLY when lexical <= '100000000000' (T14 patch — cap class)", () => {
      // The monetary cap is `MAX_PAYMENT_CENTS = 100000000000` (12
      // digits). A 12-digit string is the only class that requires
      // a numeric comparison; values like `999999999999` (12
      // digits but > 1e11) are rejected. The literal SQL is
      // `octet_length(...) = 12 and (metadata->>'closed_value_cents') <= '100000000000'`.
      const body = getClosedValueCentsCheckBody()
      expect(body).toMatch(
        /octet_length\(metadata->>'closed_value_cents'\)\s*=\s*12[\s\S]*?closed_value_cents'\)\s*<=\s*'100000000000'/i,
      )
    })
    it("rejects oversized all-digit strings (oversized regression — T14 patch)", () => {
      // A 13+ digit string is rejected unconditionally: the length
      // bound caps at 12, so any 13-digit string is out of range.
      // A 20-digit string would have triggered Postgres raw `22003`
      // if the cast ran first; the digit-length gate stops it.
      const body = getClosedValueCentsCheckBody()
      expect(body).toMatch(/octet_length/)
      expect(body).toMatch(/between\s+1\s+and\s+11/)
      expect(body).toMatch(/=\s*12/)
    })

    it("rejects zero or negative values (the `>= 1` gate)", () => {
      // A zero or negative value would still pass the digit-length
      // bound (one digit) and the regex; the explicit `>= 1` gate
      // catches it. The cast `::bigint >= 1` does not overflow
      // because the cast is bounded by the digit-length check above.
      const body = getClosedValueCentsCheckBody()
      expect(body).toMatch(/closed_value_cents'\)::bigint\s*>=\s*1/)
    })

    it("does NOT regress to a cast-then-compare gate (the original 22003 leak)", () => {
      // The original draft compared `::bigint <= 9223372036854775807`
      // AFTER the cast — a 20+ digit string passed the regex, hit
      // the cast, raised `22003`, and the cap never compared. The
      // new gate bounds by digit length BEFORE the cast. A regression
      // here would mean the new migration dropped the digit-length
      // bound and re-introduced the cast-then-compare form.
      const body = getClosedValueCentsCheckBody()
      expect(body).not.toMatch(/9223372036854775807/)
    })
    it("applies only when the closed_value_cents key is present (legacy submit_public_interest rows are not retroactively invalidated)", () => {
      // submit_public_interest writes metadata = '{"fixed": {...}}'
      // for the initial 'new' status and never sets closed_value_cents.
      // The CHECK must allow those rows; the gate fires only when the
      // key is present and malformed.
      const body = getClosedValueCentsCheckBody()
      expect(body).toMatch(/metadata\s*\?\s*'closed_value_cents'/)
    })
  })
})
