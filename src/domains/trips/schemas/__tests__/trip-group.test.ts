import { describe, it, expect } from "vitest"
import { tripGroupCursorSchema } from "../trip-group"

const VALID_UUID = "00000000-0000-4000-8000-000000000001"

describe("tripGroupCursorSchema", () => {
  it("accepts a well-formed cursor (date + uuid)", () => {
    const parsed = tripGroupCursorSchema.parse({
      departureDate: "2026-07-08",
      id: VALID_UUID,
    })
    expect(parsed).toEqual({ departureDate: "2026-07-08", id: VALID_UUID })
  })

  it("rejects an oversized id (fail-fast: bounded before the uuid check)", () => {
    // Thermonuclear review: the cursor `id` is interpolated into a
    // PostgREST `.or()` filter (see repositories/trip-groups.ts), so input
    // is bounded by a `.max(36)` cap BEFORE the uuid regex runs
    // (AGENTS.md: chain .max() before .regex() to fail fast and bound the
    // regex engine on attacker-supplied input). This test documents the
    // rejection contract; the .max() cap is a defense-in-depth bound that
    // runs ahead of .uuid().
    const oversized = VALID_UUID + "x" // 37 chars
    expect(() =>
      tripGroupCursorSchema.parse({ departureDate: "2026-07-08", id: oversized })
    ).toThrow()
  })

  it("rejects an oversized departureDate (fail-fast .max(10) before .regex())", () => {
    expect(() =>
      tripGroupCursorSchema.parse({
        departureDate: "2026-07-08-extra",
        id: VALID_UUID,
      })
    ).toThrow()
  })
})
