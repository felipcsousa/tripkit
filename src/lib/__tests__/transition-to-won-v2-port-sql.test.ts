/**
 * Cycle 2 — T19a (port v2 hardening to transition_to_won_with_payment_plan)
 * textual contract test.
 *
 * Asserts the migration contains the helpers, the T14-aligned bigint
 * boundary, the per-element validation loop, and the bounded numeric
 * parsing. Live-Postgres assertions are tracked in `L-PG`.
 */
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { describe, expect, it } from "vitest"

const MIGRATION_PATH = resolve(
  __dirname,
  "../../../supabase/migrations/20260810100007_port_v2_hardening_to_transition_to_won_rpc.sql",
)

const sql = readFileSync(MIGRATION_PATH, "utf8")

describe("cycle 2 — T19a port v2 hardening to transition_to_won_with_payment_plan", () => {
  it("is committed and not empty", () => {
    expect(sql.length).toBeGreaterThan(0)
  })

  it("uses `create or replace function` (idempotent)", () => {
    expect(sql).toContain("create or replace function public.transition_to_won_with_payment_plan(")
  })

  it("preserves the T19 already-won unconditional rejection", () => {
    expect(sql).toContain("v_current_status = 'won'")
    expect(sql).toContain(
      "raise exception 'submission is already won; use create_payment_plan_for_submission'",
    )
    expect(sql).toContain("errcode = 'P0001'")
  })

  describe("safe_to_bigint helper", () => {
    it("has a valid `create or replace function ... returns bigint` signature", () => {
      expect(sql).toContain(
        "create or replace function public.safe_to_bigint(",
      )
      expect(sql).toMatch(
        /create or replace function public\.safe_to_bigint\([\s\S]*?\)\s*returns bigint/i,
      )
    })

    it("uses `language plpgsql immutable`", () => {
      expect(sql).toMatch(
        /create or replace function public\.safe_to_bigint[\s\S]*?language plpgsql immutable/i,
      )
    })

    it("uses `set search_path = public`", () => {
      expect(sql).toMatch(
        /create or replace function public\.safe_to_bigint[\s\S]*?set search_path = public/i,
      )
    })

    it("implements the T14-aligned bigint boundary (lexical ≤ max_value_str at max_value_len digits)", () => {
      expect(sql).toContain("max_value::text")
      expect(sql).toContain("octet_length")
      expect(sql).toContain("p_text > v_max_value_str")
    })

    it("rejects 13+ digit strings unconditionally (digit-length cap)", () => {
      expect(sql).toContain("v_len > v_max_value_len")
    })

    it("does not regress to a cast-then-compare gate (the original 22003 leak)", () => {
      expect(sql).not.toMatch(/p_text::bigint\s*>\s*max_value/)
    })
  })

  describe("safe_to_int helper", () => {
    it("has a valid `create or replace function ... returns int` signature", () => {
      expect(sql).toContain(
        "create or replace function public.safe_to_int(",
      )
      expect(sql).toMatch(
        /create or replace function public\.safe_to_int\([\s\S]*?\)\s*returns int/i,
      )
    })

    it("uses `language plpgsql immutable`", () => {
      expect(sql).toMatch(
        /create or replace function public\.safe_to_int[\s\S]*?language plpgsql immutable/i,
      )
    })

    it("uses `set search_path = public`", () => {
      expect(sql).toMatch(
        /create or replace function public\.safe_to_int[\s\S]*?set search_path = public/i,
      )
    })
  })

  describe("per-element validation parity (v2 contract)", () => {
    it("rejects cardinality mismatch (length != installmentCount)", () => {
      expect(sql).toContain("jsonb_array_length(p_installments)")
    })

    it("rejects non-object elements (per-element jsonb_typeof)", () => {
      expect(sql).toMatch(/jsonb_typeof\(.*\)\s*<>\s*'object'/)
    })

    it("rejects non-positive integer `position` per element (regex + safe_to_int)", () => {
      expect(sql).toContain("v_position_text !~ '^[0-9]+$'")
      expect(sql).toContain("safe_to_int(v_position_text, 3, 360)")
    })

    it("rejects non-calendar `dueDate` per element (strict round-trip)", () => {
      expect(sql).toContain("v_due_date_text !~ '^\\d{4}-\\d{2}-\\d{2}$'")
      expect(sql).toContain(
        "to_char(to_date(v_due_date_text, 'YYYY-MM-DD'), 'YYYY-MM-DD')",
      )
    })

    it("rejects non-positive `amountCents` per element (regex + safe_to_bigint)", () => {
      expect(sql).toContain("v_amount_text !~ '^[0-9]+$'")
      expect(sql).toContain("safe_to_bigint(v_amount_text, 12, 100000000000)")
    })

    it("rejects non-sequential `position` (1, 2, 3, …, installmentCount)", () => {
      expect(sql).toMatch(/with ordinality[\s\S]*?x\.ord/)
    })
  })

  describe("bounded numeric parsing for plan-level fields", () => {
    it("uses safe_to_bigint at least 3 times (closed_value_cents, totalCents, depositCents)", () => {
      const bigintCalls = (sql.match(/safe_to_bigint\s*\(/g) ?? []).length
      expect(bigintCalls).toBeGreaterThanOrEqual(3)
    })

    it("uses safe_to_int at least 2 times (installmentCount, position)", () => {
      const intCalls = (sql.match(/safe_to_int\s*\(/g) ?? []).length
      expect(intCalls).toBeGreaterThanOrEqual(2)
    })

    it("rejects oversized all-digit inputs BEFORE the cast (oversized regression)", () => {
      expect(sql).not.toMatch(
        /\(p_metadata->>'closed_value_cents'\)\s*::bigint\s*<\s*=/,
      )
      expect(sql).not.toMatch(
        /\(p_plan->>'totalCents'\)\s*::bigint\s*<\s*=/,
      )
    })
  })

  it("does not regress to a bare `::int` / `::date` / `::bigint` cast inside the INSERT", () => {
    const insertIdx = sql.search(/insert into public\.payment_installments/i)
    const loopIdx = sql.search(/for i in 0 \.\. jsonb_array_length\(p_installments\)/i)
    expect(insertIdx).toBeGreaterThan(-1)
    expect(loopIdx).toBeGreaterThan(-1)
    expect(loopIdx).toBeLessThan(insertIdx)
  })

  it("revokes from public and grants to authenticated", () => {
    expect(sql).toMatch(
      /revoke execute on function public\.transition_to_won_with_payment_plan\([\s\S]*?\) from public/,
    )
    expect(sql).toMatch(
      /grant execute on function public\.transition_to_won_with_payment_plan\([\s\S]*?\) to authenticated/,
    )
  })
})
