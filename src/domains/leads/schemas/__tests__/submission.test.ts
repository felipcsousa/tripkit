import { describe, it, expect } from "vitest"
import { SubmissionListItemSchema } from "../submission"

const VALID = {
  id: "11111111-1111-4111-8111-111111111111",
  tripGroupId: "22222222-2222-4222-8222-222222222222",
  tripName: "Fernando de Noronha",
  tripSlug: "fernando-de-noronha-2026",
  status: "won",
  partySize: 2,
  submittedAt: "2026-06-15T12:30:00.000Z",
  source: "public_form",
}

describe("SubmissionListItemSchema", () => {
  it("accepts a valid item", () => {
    const result = SubmissionListItemSchema.parse(VALID)
    expect(result.status).toBe("won")
  })

  it("rejects unknown status values", () => {
    expect(() =>
      SubmissionListItemSchema.parse({ ...VALID, status: "archived" })
    ).toThrow()
  })

  it("rejects partySize below 1", () => {
    expect(() =>
      SubmissionListItemSchema.parse({ ...VALID, partySize: 0 })
    ).toThrow()
  })

  it("rejects partySize above 50", () => {
    expect(() =>
      SubmissionListItemSchema.parse({ ...VALID, partySize: 51 })
    ).toThrow()
  })

  it("rejects tripName longer than 200 chars", () => {
    expect(() =>
      SubmissionListItemSchema.parse({ ...VALID, tripName: "x".repeat(201) })
    ).toThrow()
  })

  it("rejects tripSlug longer than 120 chars", () => {
    expect(() =>
      SubmissionListItemSchema.parse({ ...VALID, tripSlug: "x".repeat(121) })
    ).toThrow()
  })

  it("accepts both known source values: 'public_form' and 'manual'", () => {
    expect(SubmissionListItemSchema.parse({ ...VALID, source: "public_form" }).source).toBe("public_form")
    expect(SubmissionListItemSchema.parse({ ...VALID, source: "manual" }).source).toBe("manual")
  })

  it("rejects unknown source values", () => {
    expect(() =>
      SubmissionListItemSchema.parse({ ...VALID, source: "import" })
    ).toThrow()
    expect(() =>
      SubmissionListItemSchema.parse({ ...VALID, source: "" })
    ).toThrow()
  })

  describe("submittedAt", () => {
    // Regression for B1: Supabase returns timestamps in offset form
    // (e.g. "2026-06-24T11:51:59.309347+00:00"), not just Z form. The
    // previous schema used `z.string().datetime()` without `{ offset: true }`,
    // which silently dropped every real submission and made the
    // Submissões panel render the empty state.
    it("accepts the Z-suffixed ISO form used in unit tests", () => {
      const result = SubmissionListItemSchema.parse({
        ...VALID,
        submittedAt: "2026-06-01T00:00:00.000Z",
      })
      expect(result.submittedAt).toBe("2026-06-01T00:00:00.000Z")
    })

    it("accepts the offset-suffixed ISO form Supabase returns in production", () => {
      const result = SubmissionListItemSchema.parse({
        ...VALID,
        submittedAt: "2026-06-24T11:51:59.309347+00:00",
      })
      expect(result.submittedAt).toBe("2026-06-24T11:51:59.309347+00:00")
    })

    it("accepts an offset with non-zero hours (e.g. -03:00)", () => {
      const result = SubmissionListItemSchema.parse({
        ...VALID,
        submittedAt: "2026-06-24T08:51:59.000-03:00",
      })
      expect(result.submittedAt).toBe("2026-06-24T08:51:59.000-03:00")
    })

    it("rejects a non-ISO timestamp", () => {
      expect(() =>
        SubmissionListItemSchema.parse({
          ...VALID,
          submittedAt: "24/06/2026 11:51",
        })
      ).toThrow()
    })

    it("rejects a string longer than 40 chars (defensive cap)", () => {
      expect(() =>
        SubmissionListItemSchema.parse({
          ...VALID,
          submittedAt: "2026-06-24T11:51:59.123456789+00:00".padEnd(50, "0"),
        })
      ).toThrow()
    })
  })
})