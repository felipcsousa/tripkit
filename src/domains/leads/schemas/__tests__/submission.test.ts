import { describe, it, expect, expectTypeOf } from "vitest"
import {
  SubmissionListItemSchema,
  validateStatusMetadata,
  type LossReason,
  type LostTransitionMetadata,
  type TerminalTransitionMetadata,
  type WonTransitionMetadata,
} from "../submission"
import { STATUS_EXTRAS } from "../status-extras"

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

describe("validateStatusMetadata", () => {
  it("accepts won metadata with a closed value only", () => {
    expect(() =>
      validateStatusMetadata("won", { closed_value_cents: 100_00 })
    ).not.toThrow()
  })

  it("rejects won metadata with zero closed value", () => {
    expect(() =>
      validateStatusMetadata("won", { closed_value_cents: 0 })
    ).toThrow()
  })

  it("rejects booking confirmation metadata for won status", () => {
    expect(() =>
      validateStatusMetadata("won", {
        closed_value_cents: 100_00,
        booking_confirmed: true,
      })
    ).toThrow()
  })

  it("rejects booking_confirmed via .strict() on the won status schema (M9 lock)", () => {
    // The same regression is captured by a plain success=false plus a
    // check that the localized error mentions the offending key. If
    // the schema is loosened back to accepting the legacy key, this
    // test fails — review work.md M10 (scrub migration) before
    // relaxing it.
    const result = STATUS_EXTRAS.won.safeParse({
      closed_value_cents: 100_00,
      booking_confirmed: true,
    })
    expect(result.success).toBe(false)
    if (result.success) return
    expect(result.error.issues.length).toBeGreaterThan(0)
    // The strict-mode rejection's `path` is `[]` and the offending
    // key surfaces on the issue's localized message. Pin the public
    // message contract so the assertion stays version-independent.
    const flattened = result.error.flatten()
    const mentions =
      flattened.formErrors.some((m: string) => m.includes("booking_confirmed")) ||
      Object.values(flattened.fieldErrors).some(
        (ms) => Array.isArray(ms) && ms.some((m) => m.includes("booking_confirmed"))
      ) ||
      result.error.issues.some((i) =>
        typeof i.message === "string" && i.message.includes("booking_confirmed")
      )
    expect(mentions).toBe(true)
  })

  it("propagates the booking_confirmed rejection via validateStatusMetadata (M9 end-to-end)", () => {
    let captured: unknown = null
    try {
      validateStatusMetadata("won", {
        closed_value_cents: 100_00,
        booking_confirmed: true,
      })
    } catch (e) {
      captured = e
    }
    expect(captured).not.toBeNull()
    if (!captured || typeof captured !== "object") return
    expect((captured as { name?: string }).name).toBe("ZodError")
  })
})

describe("terminal transition metadata contract", () => {
  it("exposes explicit won/lost payload types", () => {
    expectTypeOf<WonTransitionMetadata>().toEqualTypeOf<{ closed_value_cents: number }>()
    expectTypeOf<LostTransitionMetadata>().toEqualTypeOf<{ loss_reason: LossReason }>()
    expectTypeOf<TerminalTransitionMetadata>().toEqualTypeOf<
      WonTransitionMetadata | LostTransitionMetadata
    >()
  })
})
