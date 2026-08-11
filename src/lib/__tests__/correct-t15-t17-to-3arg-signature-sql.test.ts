/**
 * Cycle 2 — T15/T17 correction: drop 4-arg overload, replace 3-arg.
 *
 * The reviewer's P0 finding: T15 and T17 created a 4-arg overload
 * while the live function (from migration 20260617130000) is the
 * 3-arg form. The 4-arg overload would have left the production 3-arg
 * function unpatched, defeating T17's revenue-exit reject.
 *
 * This test asserts the correction migration
 * `20260810100008_correct_t15_t17_to_3arg_signature.sql`:
 *   1. Drops the 4-arg overload.
 *   2. Replaces the 3-arg function.
 *   3. The 3-arg function rejects `won → {lost, new, negotiating, contacted}`.
 *   4. The 3-arg function returns `void` (matches the live 3-arg body).
 */
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { describe, expect, it } from "vitest"

const MIGRATION_PATH = resolve(
  __dirname,
  "../../../supabase/migrations/20260810100008_correct_t15_t17_to_3arg_signature.sql",
)

const sql = readFileSync(MIGRATION_PATH, "utf8")

describe("cycle 2 — T15/T17 correction drops 4-arg overload and replaces 3-arg", () => {
  it("is committed and not empty", () => {
    expect(sql.length).toBeGreaterThan(0)
  })

  it("drops the 4-arg overload introduced by T15/T17", () => {
    // The 4-arg overload is the one whose signature mismatches the
    // live 3-arg form. Dropping it ensures the app's call path hits
    // the re-defined 3-arg function.
    expect(sql).toContain(
      "drop function if exists public.transition_submission_status(uuid, text, jsonb, uuid);",
    )
  })

  it("replaces the 3-arg function (the live signature)", () => {
    // The 3-arg signature (uuid, text, jsonb) returns void and is
    // the only one the app calls. The new `create or replace` must
    // declare exactly these three parameters.
    expect(sql).toContain(
      "create or replace function public.transition_submission_status(",
    )
    expect(sql).toContain("p_submission_id uuid")
    expect(sql).toContain("p_to_status text")
    expect(sql).toContain("p_metadata jsonb")
  })

  it("declares the 3-arg return as void (no new return value)", () => {
    // The 3-arg function returns void; introducing a return type
    // would change the PostgREST contract and break callers.
    expect(sql).toContain(") returns void")
  })

  it("rejects revenue exits (won → {lost, new, negotiating, contacted}) with P0001", () => {
    // The T17 gate must be present in the 3-arg body, not in the
    // 4-arg overload (which is dropped). The atomic RPC's closed
    // set includes `contacted` (the UI offers it as a leave-won
    // target); the 3-arg legacy RPC must reject the same set so
    // direct callers cannot bypass the archive path.
    expect(sql).toContain(
      "v_current_status = 'won' and p_to_status in ('lost', 'new', 'negotiating', 'contacted')",
    )
    expect(sql).toContain(
      "raise exception 'use transition_out_of_revenue_with_archive for revenue exits'",
    )
    expect(sql).toContain("errcode = 'P0001'")
  })

  it("preserves the agency membership check (T15 contract)", () => {
    // The 3-arg body already had the agency check; the new body
    // must keep it.
    expect(sql).toContain("agency_members")
    expect(sql).toContain("v_user_id and agency_id = v_agency_id")
  })

  it("revokes from public and grants to authenticated (3-arg signature)", () => {
    expect(sql).toContain(
      "revoke execute on function public.transition_submission_status(uuid, text, jsonb) from public;",
    )
    expect(sql).toContain(
      "grant execute on function public.transition_submission_status(uuid, text, jsonb) to authenticated;",
    )
  })

  it("does not regress to a 4-arg re-defined function", () => {
    expect(sql).not.toMatch(
      /create or replace function public\.transition_submission_status\(\s*p_submission_id uuid,\s*p_to_status text,\s*p_metadata jsonb,\s*p_user_id/,
    )
  })
})
