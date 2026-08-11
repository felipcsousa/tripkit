/**
 * Forward migration 20260810100011 — CR follow-up contracts.
 * Textual only (chain is also applied via local db reset / db push).
 */
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { describe, expect, it } from "vitest"

const sql = readFileSync(
  resolve(
    __dirname,
    "../../../supabase/migrations/20260810100011_cr_followup_deposit_check_and_locks.sql",
  ),
  "utf8",
)

describe("CR follow-up migration 100011", () => {
  it("restores multi-installment deposit strictness with single-installment equality", () => {
    expect(sql).toMatch(
      /chk_payment_plans_deposit_le_total[\s\S]*deposit_cents\s*<=\s*total_cents[\s\S]*installment_count\s*=\s*1\s+or\s+deposit_cents\s*<\s*total_cents/i,
    )
  })

  it("locks only trip_submissions on the revenue-exit join (for update of ts)", () => {
    expect(sql).toMatch(
      /from\s+public\.trip_submissions\s+ts\s+join\s+public\.trip_groups[\s\S]{0,200}?for\s+update\s+of\s+ts/i,
    )
  })

  it("pins created_by FK to on delete set null", () => {
    expect(sql).toMatch(
      /payment_installments_created_by_fkey[\s\S]*on\s+delete\s+set\s+null/i,
    )
  })

  it("extends privilege trigger to before delete", () => {
    expect(sql).toMatch(
      /before\s+insert\s+or\s+update\s+or\s+delete\s+on\s+public\.payment_installments/i,
    )
  })
})
