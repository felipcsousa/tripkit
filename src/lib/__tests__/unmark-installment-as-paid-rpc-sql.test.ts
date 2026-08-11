/**
 * Cycle 3 — T25 (unmark_installment_as_paid RPC) textual contract test.
 *
 * The migration `supabase/migrations/20260810100009_unmark_installment_as_paid_rpc.sql`
 * defines the SECURITY DEFINER RPC that reverses a paid installment
 * back to pending. The migration is committed only — there is no
 * `supabase db push` in the agent's contract — so the assertions below
 * are textual, reading the migration text and matching against the
 * required SQL primitives.
 *
 * Live-Postgres verification (L-PG queue):
 *   - Non-owner/admin caller → 42501
 *   - Installment already pending → P0001
 *   - Installment on archived plan → P0001
 *   - Missing reason → P0001
 */
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { describe, expect, it } from "vitest"

const MIGRATION_PATH = resolve(
  __dirname,
  "../../../supabase/migrations/20260810100009_unmark_installment_as_paid_rpc.sql",
)

const sql = readFileSync(MIGRATION_PATH, "utf8")

describe("cycle 3 — T25 unmark_installment_as_paid RPC migration", () => {
  it("is committed and not empty", () => {
    expect(sql.length).toBeGreaterThan(0)
  })

  describe("function signature", () => {
    it("creates or replaces the RPC (idempotent)", () => {
      expect(sql).toMatch(
        /create or replace function\s+public\.unmark_installment_as_paid\s*\(/,
      )
    })

    it("declares the four-argument signature (installment_id, agency_id, user_id, reason)", () => {
      expect(sql).toMatch(
        /unmark_installment_as_paid\s*\(\s*p_installment_id\s+uuid\s*,\s*p_agency_id\s+uuid\s*,\s*p_user_id\s+uuid\s*,\s*p_reason\s+text\s*\)/,
      )
    })

    it("returns void (the action layer reads the row state via its own post-update revalidation)", () => {
      expect(sql).toMatch(
        /unmark_installment_as_paid\s*\([\s\S]*?returns\s+void/,
      )
    })

    it("declares the function as plpgsql + security definer", () => {
      expect(sql).toMatch(
        /unmark_installment_as_paid\s*\([\s\S]*?language\s+plpgsql[\s\S]*?security\s+definer/,
      )
    })

    it("pins the search_path to public (defense-in-depth)", () => {
      expect(sql).toMatch(
        /unmark_installment_as_paid\s*\([\s\S]*?set\s+search_path\s*=\s*public/,
      )
    })
  })

  describe("gates", () => {
    it("rejects null auth.uid() with 42501", () => {
      expect(sql).toMatch(
        /unmark_installment_as_paid\s*\([\s\S]*?if\s+v_user_id\s+is\s+null[\s\S]*?42501/,
      )
    })

    it("rejects mismatched p_user_id with 42501 (defense-in-depth parity with cycle 1)", () => {
      // The cycle 1 hardening on transition_submission_status rejects
      // p_user_id ≠ auth.uid() so a stolen session can't attribute the
      // mutation to another user. The unmark RPC mirrors that gate.
      expect(sql).toMatch(
        /unmark_installment_as_paid\s*\([\s\S]*?p_user_id\s+is\s+distinct\s+from\s+v_user_id[\s\S]*?42501/,
      )
    })

    it("rejects an empty/whitespace reason with P0001", () => {
      // The schema layer (Zod) already rejects empty reasons, but the
      // RPC is the authoritative gate — defense-in-depth.
      expect(sql).toMatch(
        /unmark_installment_as_paid\s*\([\s\S]*?p_reason\s+is\s+null\s+or\s+btrim\s*\(\s*p_reason\s*\)\s*=\s*''[\s\S]*?P0001/,
      )
    })

    it("rejects a missing installment with P0002 (DB not-found code)", () => {
      expect(sql).toMatch(
        /unmark_installment_as_paid\s*\([\s\S]*?if\s+not\s+found[\s\S]*?P0002/,
      )
    })

    it("rejects cross-agency installment with 42501 (agency parity check)", () => {
      expect(sql).toMatch(
        /unmark_installment_as_paid\s*\([\s\S]*?v_plan_agency\s+is\s+distinct\s+from\s+p_agency_id[\s\S]*?42501/,
      )
    })

    it("rejects a caller outside agency_members with 42501", () => {
      expect(sql).toMatch(
        /unmark_installment_as_paid\s*\([\s\S]*?not\s+exists\s*\(\s*select\s+1\s+from\s+public\.agency_members[\s\S]*?42501/,
      )
    })

    it("requires owner/admin role in agency_members (member/viewer → 42501)", () => {
      // H5 parity: payment mutations require owner/admin, not just
      // membership. A bare `select 1 from agency_members where user_id
      // and agency_id` lets a `member` reverse payments via PostgREST,
      // bypassing the action's role check. The RPC must filter on
      // `role in ('owner', 'admin')`.
      expect(sql).toMatch(
        /agency_members[\s\S]*?role\s+in\s*\(\s*'owner'\s*,\s*'admin'\s*\)/,
      )
    })

    it("rejects reason > 500 chars at the RPC layer (audit budget, defense-in-depth)", () => {
      // The JS schema caps reason at 500 chars, but a direct PostgREST
      // call to the RPC bypasses that schema. The RPC must independently
      // reject oversized reasons so the audit row's notes column stays
      // bounded and a single reversal cannot exhaust the 2000-char notes
      // ceiling with a multi-MB string.
      expect(sql).toMatch(
        /char_length\(\s*p_reason\s*\)\s*>\s*500[\s\S]*?P0001/,
      )
    })


    it("rejects an installment on an archived plan with P0001", () => {
      expect(sql).toMatch(
        /unmark_installment_as_paid\s*\([\s\S]*?v_archived_at\s+is\s+not\s+null[\s\S]*?P0001/,
      )
    })

    it("rejects a non-paid installment with P0001 (only paid rows can be unmarked)", () => {
      expect(sql).toMatch(
        /unmark_installment_as_paid\s*\([\s\S]*?v_status\s+is\s+distinct\s+from\s+'paid'[\s\S]*?P0001/,
      )
    })
  })

  describe("audit row format", () => {
    it("writes the audit line in the `[revertido YYYY-MM-DD por user X — motivo: REASON]` format", () => {
      // The format() call must use the to_char 'YYYY-MM-DD' pattern
      // and concatenate the literal "por user" + "— motivo:" tokens
      // so downstream tools can grep the audit log.
      expect(sql).toMatch(
        /format\(\s*'\[revertido %s por user %s — motivo: %s\]'/,
      )
    })

    it("uses São Paulo civil time for the audit date (timezone-stable)", () => {
      // Mirrors the existing payment-collection serialization in
      // services/. The RPC must NOT use now()::date directly (that
      // gives UTC) — it must project onto America/Sao_Paulo first.
      expect(sql).toMatch(/at\s+time\s+zone\s+'America\/Sao_Paulo'/)
    })

    it("prepends the audit line to existing notes (newline separator when notes is non-empty)", () => {
      // The cycle 3 T28 spec requires the audit row to be PREPENDED
      // (newest-first). The migration uses case/when to keep the
      // existing notes appended below the audit line.
      expect(sql).toMatch(/E'\\n'/)
    })
  })

  describe("update payload", () => {
    it("nulls paid_at, paid_method, paid_amount_cents, receipt_url", () => {
      // The symmetric chk_paid_installment_complete CHECK accepts the
      // new row because the pending arm covers paid_* IS NULL.
      const updateBlock = sql.match(
        /update\s+public\.payment_installments[\s\S]*?where\s+id\s*=\s*p_installment_id\s*;/,
      )
      expect(updateBlock).not.toBeNull()
      const body = updateBlock![0]
      expect(body).toMatch(/paid_at\s*=\s*null/)
      expect(body).toMatch(/paid_method\s*=\s*null/)
      expect(body).toMatch(/paid_amount_cents\s*=\s*null/)
      expect(body).toMatch(/receipt_url\s*=\s*null/)
    })

    it("resets status to pending", () => {
      const updateBlock = sql.match(
        /update\s+public\.payment_installments[\s\S]*?where\s+id\s*=\s*p_installment_id\s*;/,
      )
      expect(updateBlock).not.toBeNull()
      expect(updateBlock![0]).toMatch(/status\s*=\s*'pending'/)
    })
  })

  describe("grants", () => {
    it("revokes execute from public", () => {
      expect(sql).toMatch(
        /revoke\s+execute\s+on\s+function\s+public\.unmark_installment_as_paid\([\s\S]*?\)\s+from\s+public/,
      )
    })

    it("grants execute to authenticated", () => {
      expect(sql).toMatch(
        /grant\s+execute\s+on\s+function\s+public\.unmark_installment_as_paid\([\s\S]*?\)\s+to\s+authenticated/,
      )
    })
  })
})
