import { describe, it, expect } from "vitest"
import {
  createPaymentPlanSchema,
  makePaymentPlanFormFieldsSchema,
  MAX_PAYMENT_CENTS,
} from "../payment-plan"

const validPayload = {
  submissionId: "550e8400-e29b-41d4-a716-446655440000",
  totalCents: 1000_00,
  depositCents: 200_00,
  installmentCount: 3,
  firstDueDate: "2026-07-15",
  paymentMethod: "pix",
  notes: "Cliente solicitou parcelamento em 3x.",
}

describe("createPaymentPlanSchema", () => {
  it("accepts a valid payload", () => {
    const result = createPaymentPlanSchema.safeParse(validPayload)
    expect(result.success).toBe(true)
  })

  it("accepts a valid payload without optional notes", () => {
    const { notes: _notes, ...withoutNotes } = validPayload
    const result = createPaymentPlanSchema.safeParse(withoutNotes)
    expect(result.success).toBe(true)
  })

  it("rejects an invalid date format", () => {
    const result = createPaymentPlanSchema.safeParse({
      ...validPayload,
      firstDueDate: "15/07/2026",
    })
    expect(result.success).toBe(false)
  })

  it("rejects an invalid payment method", () => {
    const result = createPaymentPlanSchema.safeParse({
      ...validPayload,
      paymentMethod: "crypto",
    })
    expect(result.success).toBe(false)
  })

  it("rejects a deposit greater than the total", () => {
    const result = createPaymentPlanSchema.safeParse({
      ...validPayload,
      depositCents: 1200_00,
      totalCents: 1000_00,
    })
    expect(result.success).toBe(false)
  })

  it("rejects installmentCount > 1 when deposit equals total", () => {
    const result = createPaymentPlanSchema.safeParse({
      ...validPayload,
      totalCents: 1000_00,
      depositCents: 1000_00,
      installmentCount: 3,
    })
    expect(result.success).toBe(false)
  })

  it("attaches the installmentCount=total-deposit rule to the installmentCount path (M20)", () => {
    // Regression for the superRefine path: the rule "Entrada total exige
    // parcela única" is about the installment layout, so its issue
    // path must be `["installmentCount"]` (where the user can change
    // it), not `["depositCents"]` (the field they're not changing).
    const result = createPaymentPlanSchema.safeParse({
      ...validPayload,
      totalCents: 1000_00,
      depositCents: 1000_00,
      installmentCount: 3,
    })
    expect(result.success).toBe(false)
    if (result.success) return
    const issue = result.error.issues.find(
      (i) => i.message === "Entrada total exige parcela única."
    )
    expect(issue?.path).toEqual(["installmentCount"])
  })

  it("accepts deposit equal to total with a single installment", () => {
    const result = createPaymentPlanSchema.safeParse({
      ...validPayload,
      totalCents: 1000_00,
      depositCents: 1000_00,
      installmentCount: 1,
    })
    expect(result.success).toBe(true)
  })

  it("rejects notes exceeding 2000 chars", () => {
    const result = createPaymentPlanSchema.safeParse({
      ...validPayload,
      notes: "x".repeat(2001),
    })
    expect(result.success).toBe(false)
  })

  it("rejects totalCents = 0", () => {
    const result = createPaymentPlanSchema.safeParse({
      ...validPayload,
      totalCents: 0,
      depositCents: 0,
    })
    expect(result.success).toBe(false)
  })

  it("rejects a negative totalCents", () => {
    const result = createPaymentPlanSchema.safeParse({
      ...validPayload,
      totalCents: -1,
    })
    expect(result.success).toBe(false)
  })

  it("rejects an invalid submissionId (non-uuid)", () => {
    const result = createPaymentPlanSchema.safeParse({
      ...validPayload,
      submissionId: "not-a-uuid",
    })
    expect(result.success).toBe(false)
  })

  it("rejects installmentCount below 1", () => {
    const result = createPaymentPlanSchema.safeParse({
      ...validPayload,
      installmentCount: 0,
    })
    expect(result.success).toBe(false)
  })

  it("rejects installmentCount above 360", () => {
    const result = createPaymentPlanSchema.safeParse({
      ...validPayload,
      installmentCount: 361,
    })
    expect(result.success).toBe(false)
  })

  it("accepts installmentCount at the upper bound (360)", () => {
    const result = createPaymentPlanSchema.safeParse({
      ...validPayload,
      installmentCount: 360,
    })
    expect(result.success).toBe(true)
  })

  it("rejects totalCents above MAX_PAYMENT_CENTS", () => {
    const result = createPaymentPlanSchema.safeParse({
      ...validPayload,
      totalCents: MAX_PAYMENT_CENTS + 1,
    })
    expect(result.success).toBe(false)
  })

  it("accepts totalCents at the cap (MAX_PAYMENT_CENTS)", () => {
    const result = createPaymentPlanSchema.safeParse({
      ...validPayload,
      totalCents: MAX_PAYMENT_CENTS,
      // Adjust deposit/installments to satisfy the cross-field rules
      // at the cap: deposit must be <= total; with 360 installments
      // the deposit must be < total to avoid the
      // "Entrada total exige parcela única" rule.
      depositCents: 0,
      installmentCount: 360,
    })
    expect(result.success).toBe(true)
  })

  it("rejects a negative depositCents", () => {
    const result = createPaymentPlanSchema.safeParse({
      ...validPayload,
      depositCents: -1,
    })
    expect(result.success).toBe(false)
  })

  it("rejects depositCents above MAX_PAYMENT_CENTS", () => {
    const result = createPaymentPlanSchema.safeParse({
      ...validPayload,
      depositCents: MAX_PAYMENT_CENTS + 1,
    })
    expect(result.success).toBe(false)
  })

  it("rejects depositCents above totalCents by exactly 1 (off-by-one guard)", () => {
    const result = createPaymentPlanSchema.safeParse({
      ...validPayload,
      totalCents: 1000_00,
      depositCents: 1000_01,
    })
    expect(result.success).toBe(false)
  })

  it("emits a Portuguese localized message (not Zod's English default) for installmentCount below 1", () => {
    // Regression for M1: the form's empty-input path used to surface
    // Zod's "Too small: expected number to be >=1" English error in
    // the PT-BR UI. The schema now ships a stable Portuguese message
    // so the form can assert on a known token instead of internal
    // Zod copy.
    const result = createPaymentPlanSchema.safeParse({
      ...validPayload,
      installmentCount: 0,
    })
    expect(result.success).toBe(false)
    if (result.success) return
    const issue = result.error.issues.find((i) =>
      i.path.includes("installmentCount")
    )
    expect(issue?.message).toBe("Número de parcelas deve ser entre 1 e 360.")
  })
})

describe("makePaymentPlanFormFieldsSchema", () => {
  const formPayload = {
    depositCents: 200_00,
    installmentCount: 3,
    firstDueDate: "2026-07-15",
    paymentMethod: "pix" as const,
  }

  it("uses the same Portuguese message for the min(1) rule on installmentCount", () => {
    const schema = makePaymentPlanFormFieldsSchema(1000_00)
    const result = schema.safeParse({ ...formPayload, installmentCount: 0 })
    expect(result.success).toBe(false)
    if (result.success) return
    const issue = result.error.issues.find((i) =>
      i.path.includes("installmentCount")
    )
    expect(issue?.message).toBe("Número de parcelas deve ser entre 1 e 360.")
  })

  it("shares the cross-field rules with createPaymentPlanSchema", () => {
    // Both schemas must emit the same "Entrada não pode exceder o
    // valor total." message for the same deposit/total pair so the
    // UI and the server never disagree.
    const schema = makePaymentPlanFormFieldsSchema(1000_00)
    const result = schema.safeParse({ ...formPayload, depositCents: 2000_00 })
    expect(result.success).toBe(false)
    if (result.success) return
    const issue = result.error.issues.find(
      (i) => i.message === "Entrada não pode exceder o valor total."
    )
    expect(issue?.path).toEqual(["depositCents"])
  })
})
