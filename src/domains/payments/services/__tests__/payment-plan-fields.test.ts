import { describe, it, expect } from "vitest"
import {
  parsePaymentPlanField,
  PAYMENT_PLAN_FIELD_MAX_CHARS,
} from "../payment-plan-fields"

const INVALID = "INVALID_PAYMENT_PLAN"

describe("parsePaymentPlanField", () => {
  it("returns absent for null / undefined FormData entries", () => {
    expect(parsePaymentPlanField(null, INVALID)).toEqual({ status: "absent" })
    expect(parsePaymentPlanField(undefined, INVALID)).toEqual({ status: "absent" })
  })

  it("returns absent for an empty string (legacy forms set the key with an empty body)", () => {
    // CR4 M4: empty string is treated as absent so the legacy
    // `transition_submission_status` RPC fall-through fires. CR3
    // previously flipped this to `invalid`; CR4 reversed that change
    // to keep the legacy form path working without a separate code
    // path in the caller.
    expect(parsePaymentPlanField("", INVALID)).toEqual({ status: "absent" })
  })

  it("returns absent for non-string FormData entries (e.g. File)", () => {
    const file = new File(["x"], "plan.json", { type: "application/json" })
    expect(parsePaymentPlanField(file as unknown as FormDataEntryValue, INVALID)).toEqual({
      status: "absent",
    })
  })

  it("returns invalid with the supplied error message for malformed JSON", () => {
    expect(parsePaymentPlanField("{not-json", INVALID)).toEqual({
      status: "invalid",
      error: INVALID,
    })
  })

  it("returns invalid when the payload parses but is not a JSON object", () => {
    expect(parsePaymentPlanField(JSON.stringify([1, 2, 3]), INVALID)).toEqual({
      status: "invalid",
      error: INVALID,
    })
  })

  it(`returns invalid when the payload exceeds ${PAYMENT_PLAN_FIELD_MAX_CHARS} characters`, () => {
    const oversized = JSON.stringify({ depositCents: 0 }).padEnd(
      PAYMENT_PLAN_FIELD_MAX_CHARS + 1,
      "x"
    )
    expect(parsePaymentPlanField(oversized, INVALID)).toEqual({
      status: "invalid",
      error: INVALID,
    })
  })

  it("returns ok with the parsed record for valid JSON objects", () => {
    const result = parsePaymentPlanField(
      JSON.stringify({ depositCents: 0, installmentCount: 3 }),
      INVALID
    )
    expect(result).toEqual({
      status: "ok",
      value: { depositCents: 0, installmentCount: 3 },
    })
  })

  it("forwards the caller-supplied error message verbatim", () => {
    const custom = "Revise os dados do plano e tente novamente."
    expect(parsePaymentPlanField("{not-json", custom)).toEqual({
      status: "invalid",
      error: custom,
    })
  })
})
