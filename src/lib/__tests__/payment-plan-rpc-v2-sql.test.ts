/**
 * Cycle 1 — T5 (RPC v2) textual contract test.
 *
 * The migration `supabase/migrations/20260810090001_create_payment_plan_for_submission_v2.sql`
 * extends `create_payment_plan_for_submission` to accept paid-deposit
 * metadata. This test asserts the per-element SQL guards are present so a
 * future edit cannot silently weaken them.
 *
 * Live-Postgres assertions (real `check_violation` / `P0001` raises) are
 * tracked in TODO `L-PG` in the work journal — they require a Postgres
 * instance that the current workspace does not have.
 *
 * Cycle 1 — T9 review: every date column the RPC accepts
 * (`firstDueDate`, `dueDate`, `paidAt`) must go through the strict
 * round-trip `to_char(to_date(...))` so a direct caller cannot smuggle
 * `2026-02-31` past the regex and let the `::date` cast raise a raw
 * `22007` Postgres error instead of the contract `P0001`.
 */

import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { describe, expect, it } from "vitest"

const MIGRATION_PATH = resolve(
  __dirname,
  "../../../supabase/migrations/20260810090001_create_payment_plan_for_submission_v2.sql",
)

const sql = readFileSync(MIGRATION_PATH, "utf8")

describe("cycle 1 — create_payment_plan_for_submission v2 RPC", () => {
  it("is committed and not empty", () => {
    expect(sql.length).toBeGreaterThan(0)
  })

  it("uses `create or replace function` (idempotent)", () => {
    expect(sql).toMatch(
      /create or replace function\s+public\.create_payment_plan_for_submission/,
    )
  })

  describe("calendar validation (T9 review)", () => {
    it("round-trips `firstDueDate` to reject impossible dates", () => {
      const re = /plan[._]firstDueDate is not a real calendar date/i
      expect(sql, "firstDueDate must go through to_char(to_date(...))").toMatch(re)
    })

    it("round-trips `dueDate` per installment to reject impossible dates", () => {
      const re = /installments\[%\]\.dueDate is not a real calendar date/i
      expect(sql, "dueDate must go through to_char(to_date(...))").toMatch(re)
    })

    it("round-trips `paidAt` to reject impossible dates", () => {
      const re = /installments\[%\]\.paidAt is not a real calendar date/i
      expect(sql, "paidAt must go through to_char(to_date(...))").toMatch(re)
    })

    it("does not regress to a barefoot `current_date` paidAt check", () => {
      const tzAware = sql.match(
        /v_paid_at_text::date\s*>\s*\(now\(\)\s+at\s+time\s+zone\s+'America\/Sao_Paulo'\)::date/,
      )
      expect(tzAware, "paidAt must compare against SP civil date").not.toBeNull()
    })
  })

  describe("paid-deposit metadata guards", () => {
    it("requires paidAt, paidMethod, paidAmountCents together", () => {
      expect(sql).toMatch(
        /paidAt is required when paid\* is set/,
      )
      expect(sql).toMatch(
        /paidMethod is required when paid\* is set/,
      )
      expect(sql).toMatch(
        /paidAmountCents is required when paid\* is set/,
      )
    })

    it("requires paidAmountCents == amountCents (binary paid-vs-not)", () => {
      expect(sql).toMatch(
        /paidAmountCents \(%\) must equal amountCents \(%\)/,
      )
    })

    it("wraps the paidMethod enum cast in a `begin/exception` block to surface P0001", () => {
      expect(sql).toMatch(
        /begin[\s\S]*?perform v_paid_method::public\.payment_method[\s\S]*?exception when others then[\s\S]*?errcode = 'P0001'/,
      )
    })

    it("requires receiptUrl to start with http:// or https:// when present", () => {
      expect(sql).toMatch(
        /receiptUrl must start with http:\/\/ or https:\/\//,
      )
    })

    it("stores paid_at as a timestamptz anchored at noon SP (12:00:00-03:00)", () => {
      expect(sql).toMatch(
        /x->>'paidAt' \|\| ' 12:00:00-03:00'\)::timestamptz/,
      )
    })
  })

  describe("grants", () => {
    it("revokes the function from public", () => {
      expect(sql).toMatch(
        /revoke execute on function public\.create_payment_plan_for_submission\([\s\S]*?\) from public/,
      )
    })

    it("grants the function to authenticated", () => {
      expect(sql).toMatch(
        /grant execute on function public\.create_payment_plan_for_submission\([\s\S]*?\) to authenticated/,
      )
    })
  })
})
