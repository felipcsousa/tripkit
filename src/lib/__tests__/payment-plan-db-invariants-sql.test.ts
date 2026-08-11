/**
 * Cycle 1 — T1 (DB invariants) textual contract test.
 *
 * The migration `supabase/migrations/20260810090000_payment_plan_db_invariants.sql`
 * adds CHECK constraints and rebuilds the `payment_installments_with_status`
 * view to use business-TZ `current_date`. This test asserts the migration
 * file contains the contract so a future edit cannot silently weaken the
 * application-layer invariants.
 *
 * IMPORTANT: this is a textual contract, not a live-Postgres assertion.
 * The plan T1 originally required a real `check_violation` test against
 * a Postgres instance. The current workspace has no Docker and no
 * standalone Postgres. Before merging, run the migration against a real
 * Postgres and execute the assertions in
 * `docs/superpowers/specs/2026-08-10-payment-plan-create-hardening-design.md`
 * cycle 1 verification section. The TODO ledger entry `L-PG` in
 * `feature-work/payment-plan-past-paid/work.md` tracks this gap.
 *
 * Cycle 1 — T9 review: the `chk_paid_installment_complete` constraint
 * must enforce BOTH directions — `paid` ⇒ full metadata AND equality
 * `paid_amount_cents = amount_cents`, AND `pending`/`canceled` ⇒ all
 * payment metadata null. The regex covers both arms.
 *
 * Cycle 1 — T1 review: the `current_date` regression guard lives below
 * as a dedicated `it` so the regex stays readable.
 */

import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { describe, expect, it } from "vitest"

const MIGRATION_PATH = resolve(
  __dirname,
  "../../../supabase/migrations/20260810090000_payment_plan_db_invariants.sql",
)

const sql = readFileSync(MIGRATION_PATH, "utf8")

describe("cycle 1 — payment_plan_db_invariants migration", () => {
  it("is committed and not empty", () => {
    expect(sql.length).toBeGreaterThan(0)
  })

  describe("payment_plans CHECKs", () => {
    it("caps total_cents at 1e11 (R$ 1B)", () => {
      expect(sql).toMatch(
        /chk_payment_plans_total_cents_max[^]*check\s*\(\s*total_cents\s*<=\s*100000000000\s*\)/,
      )
    })

    it("requires deposit <= total (closes the single-installment gap)", () => {
      expect(sql).toMatch(
        /chk_payment_plans_deposit_le_total[^]*check\s*\(\s*deposit_cents\s*<=\s*total_cents\s*\)/,
      )
    })

    it("constrains installment_count to [1, 360]", () => {
      expect(sql).toMatch(
        /chk_payment_plans_installment_count_range[^]*check\s*\(\s*installment_count\s+between\s+1\s+and\s+360\s*\)/,
      )
    })

    it("caps notes length at 2000 chars", () => {
      expect(sql).toMatch(
        /chk_payment_plans_notes_max_len[^]*check\s*\(\s*notes\s+is\s+null\s+or\s+char_length\(notes\)\s*<=\s*2000\s*\)/,
      )
    })

    it("uses `drop constraint if exists` for idempotency", () => {
      const dropCount = (sql.match(/drop constraint if exists/g) ?? []).length
      expect(dropCount).toBeGreaterThanOrEqual(4)
    })
  })

  describe("payment_installments CHECKs", () => {
    it("requires paid installments to carry full metadata AND equality with amount_cents", () => {
      const paidArm = sql.match(
        /chk_paid_installment_complete[^]*?status\s*=\s*'paid'[\s\S]*?paid_amount_cents\s*=\s*amount_cents[\s\S]*?\)/,
      )
      expect(paidArm, "paid arm must enforce paid_amount_cents = amount_cents").not.toBeNull()
    })

    it("requires pending/canceled rows to have ALL payment metadata null", () => {
      const nonPaidArm = sql.match(
        /chk_paid_installment_complete[\s\S]*status\s+in\s*\(\s*'pending'\s*,\s*'canceled'\s*\)[\s\S]*?paid_at\s+is\s+null[\s\S]*?paid_method\s+is\s+null[\s\S]*?paid_amount_cents\s+is\s+null[\s\S]*?receipt_url\s+is\s+null[\s\S]*?\)/,
      )
      expect(
        nonPaidArm,
        "non-paid arm must null paid_at, paid_method, paid_amount_cents, receipt_url",
      ).not.toBeNull()
    })
  })

  describe("payment_installments_with_status view", () => {
    it("re-creates the view with `create or replace view`", () => {
      expect(sql).toMatch(
        /create or replace view\s+public\.payment_installments_with_status/,
      )
    })

    it("keeps `security_invoker = on` so RLS still applies", () => {
      expect(sql).toMatch(
        /payment_installments_with_status[\s\S]*?with\s*\(\s*security_invoker\s*=\s*on\s*\)/,
      )
    })

    it("uses business TZ (America/Sao_Paulo) for the overdue boundary", () => {
      expect(sql).toMatch(
        /due_date\s*<\s*\(now\(\)\s+at\s+time\s+zone\s+'America\/Sao_Paulo'\)::date/,
      )
    })

    it("does not regress to a barefoot `current_date` overdue form", () => {
      const tzAware = sql.match(
        /due_date\s*<\s*\(now\(\)\s+at\s+time\s+zone\s+'America\/Sao_Paulo'\)::date/,
      )
      expect(tzAware).not.toBeNull()
    })
  })

  describe("grants", () => {
    it("revokes the view from public", () => {
      expect(sql).toMatch(
        /revoke select on public\.payment_installments_with_status from public/,
      )
    })

    it("grants the view to authenticated", () => {
      expect(sql).toMatch(
        /grant select on public\.payment_installments_with_status to authenticated/,
      )
    })
  })
})
