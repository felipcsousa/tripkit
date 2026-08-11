/**
 * Cycle 2 — T13 (payment_installments privilege trigger) textual contract
 * test.
 *
 * The migration `supabase/migrations/20260810100000_priv_trigger_payment_installments.sql`
 * mirrors `trg_enforce_privileged_payment_plan_mutation` for the
 * `payment_installments` table. Without it, an authenticated role
 * that has INSERT/UPDATE on `payment_installments` via the existing
 * agency-scoped policy could mutate another agency's installments
 * via PostgREST with a forged `payment_plan_id`. The trigger closes
 * that path: any non-owner/admin caller gets 42501.
 *
 * The plan also relies on this trigger for cycle 3 (unmarkInstallmentAsPaid
 * is a direct UPDATE on `payment_installments`).
 *
 * IMPORTANT: this is a textual contract, not a live-Postgres assertion.
 * The current workspace has no Docker and no standalone Postgres. Before
 * merging, run the migration against a real Postgres and confirm a
 * member-role caller is rejected with 42501 on insert/update. The TODO
 * ledger entry `L-PG` tracks this gap.
 */
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { describe, expect, it } from "vitest"

const MIGRATION_PATH = resolve(
  __dirname,
  "../../../supabase/migrations/20260810100000_priv_trigger_payment_installments.sql",
)

const sql = readFileSync(MIGRATION_PATH, "utf8")

describe("cycle 2 — payment_installments privilege trigger migration", () => {
  it("is committed and not empty", () => {
    expect(sql.length).toBeGreaterThan(0)
  })

  describe("trigger function", () => {
    it("creates or replaces the privilege trigger function (idempotent)", () => {
      expect(sql).toMatch(
        /create or replace function\s+public\.trg_enforce_privileged_payment_installment_mutation\s*\(\s*\)\s*returns\s+trigger/,
      )
    })

    it("declares the function as plpgsql + security definer", () => {
      expect(sql).toMatch(
        /trg_enforce_privileged_payment_installment_mutation[\s\S]*?language\s+plpgsql[\s\S]*?security\s+definer/,
      )
    })

    it("pins the search_path to public (defense-in-depth)", () => {
      expect(sql).toMatch(
        /trg_enforce_privileged_payment_installment_mutation[\s\S]*?set\s+search_path\s*=\s*public/,
      )
    })

    it("resolves the parent plan's agency_id via the new row's payment_plan_id", () => {
      // The trigger must read agency_id from payment_plans, not from
      // payment_installments (which has no agency_id column). The
      // function reads auth.uid() + agency_id from the parent plan
      // and looks up the caller's role in agency_members.
      expect(sql).toMatch(
        /trg_enforce_privileged_payment_installment_mutation[\s\S]*?from\s+public\.payment_plans\s+where\s+id\s*=\s*new\.payment_plan_id/,
      )
    })

    it("raises 42501 for non-owner/admin callers (auth.uid() present)", () => {
      expect(sql).toMatch(
        /trg_enforce_privileged_payment_installment_mutation[\s\S]*?role\s+in\s*\(\s*'owner'\s*,\s*'admin'\s*\)[\s\S]*?raise\s+exception[\s\S]*?errcode\s*=\s*'42501'/,
      )
    })
  })

  describe("trigger wiring", () => {
    it("is drop-if-exists + create so the migration is idempotent", () => {
      const dropRe = /drop\s+trigger\s+if\s+exists\s+trg_enforce_privileged_payment_installment_mutation\s+on\s+public\.payment_installments/
      expect(sql).toMatch(dropRe)
      const createRe = /create\s+trigger\s+trg_enforce_privileged_payment_installment_mutation\s+before\s+insert\s+or\s+update\s+on\s+public\.payment_installments[\s\S]*?for\s+each\s+row\s+execute\s+function\s+public\.trg_enforce_privileged_payment_installment_mutation\s*\(\s*\)/
      expect(sql).toMatch(createRe)
    })

    it("covers INSERT and UPDATE (matches the cycle 1 plan trigger pattern)", () => {
      // The trigger fires on insert + update. DELETE on installments
      // is not a surface the application exposes, so omitting it
      // intentionally mirrors the cycle 1 payment_plans trigger
      // pattern at migration 20260727130000_harden_rpc_execution_boundaries.sql.
      expect(sql).toMatch(
        /before\s+insert\s+or\s+update\s+on\s+public\.payment_installments/,
      )
    })
  })

  describe("grants", () => {
    it("revokes execute on the trigger function from public", () => {
      expect(sql).toMatch(
        /revoke\s+execute\s+on\s+function\s+public\.trg_enforce_privileged_payment_installment_mutation\s*\(\s*\)\s+from\s+public/,
      )
    })
  })
})
