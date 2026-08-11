import { describe, it, expect } from "vitest"
import {
  createPaymentPlanSchema,
  createPaymentPlanForSubmissionSchema,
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

  it("rejects submissionId longer than 36 chars via the explicit .max(36) cap (defense-in-depth, AGENTS.md ReDoS rule)", () => {
    // AGENTS.md "Security & Performance": always chain .max() before
    // .regex() on string schemas to fail fast on oversized inputs and
    // prevent ReDoS. UUIDs are exactly 36 chars; any longer string
    // cannot be a valid UUID. The .max(36) cap layered BEFORE the
    // uuid regex rejects oversized inputs without spending regex
    // cycles. A valid UUID prefix + one extra char (37 chars) is
    // rejected — the same string would also fail .uuid() so this is
    // a defense-in-depth regression guard, not a behavior change.
    const oversized = "550e8400-e29b-41d4-a716-446655440000" + "a"
    expect(oversized.length).toBe(37)
    const result = createPaymentPlanSchema.safeParse({
      ...validPayload,
      submissionId: oversized,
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

// Regression for BLOCKER 5: the action-schema export was renamed from
// `createPaymentPlanForSubmissionActionSchema` to
// `createPaymentPlanForSubmissionSchema` so the client-safe barrel
// stops leaking the server-only "Action" suffix. The renamed export
// must still validate the same shape, and the client-safe surface
// (`@/domains/payments`) must re-export the renamed symbol under the
// new name.
describe("createPaymentPlanForSubmissionSchema (renamed from ...ActionSchema)", () => {
  it("exports the renamed symbol from the schema module", () => {
    // The named export must exist with the new name. Importing it at
    // the top of this file would have failed TypeScript compilation
    // before the rename — exercising the symbol here guarantees the
    // export is reachable at runtime.
    expect(typeof createPaymentPlanForSubmissionSchema.safeParse).toBe(
      "function",
    )
  })

  it("accepts the same valid wire shape as the action consumes", () => {
    const result = createPaymentPlanForSubmissionSchema.safeParse({
      submissionId: "550e8400-e29b-41d4-a716-446655440000",
      totalCents: 480_000,
      paymentPlan: {
        depositCents: 0,
        installmentCount: 3,
        firstDueDate: "2026-07-02",
        paymentMethod: "pix",
      },
    })
    expect(result.success).toBe(true)
  })

  it("is re-exported from the client-safe payments barrel under the new name", async () => {
    // The barrel must surface the renamed symbol (without the "Action"
    // suffix) so client code never reaches into a server-only path.
    const barrel = await import("@/domains/payments")
    expect(barrel.createPaymentPlanForSubmissionSchema).toBeDefined()
    // And the old name MUST NOT leak into the client-safe surface.
    expect(
      (barrel as unknown as Record<string, unknown>)
        .createPaymentPlanForSubmissionActionSchema,
    ).toBeUndefined()
  })
})

// Cycle 1 — T2: prior-deposit-paid Zod schema
// The "Já recebi a entrada" toggle exposes a sub-form with paidAt,
// paidMethod, optional receiptUrl, and optional notes. The schema
// mirrors the cross-field guards: priorDepositPaid requires a
// non-zero deposit AND at least 2 installments (deposit === total is
// the existing "single installment" path, which is the legacy
// toggle-OFF behavior).
describe("priorDepositPaid schema", () => {
  it("accepts priorDepositPaid when deposit > 0 and installmentCount >= 2", () => {
    const schema = makePaymentPlanFormFieldsSchema(1000_00)
    const result = schema.safeParse({
      depositCents: 200_00,
      installmentCount: 3,
      firstDueDate: "2026-07-15",
      paymentMethod: "pix",
      priorDepositPaid: {
        paidAt: "2026-07-01",
        paidMethod: "pix",
        receiptUrl: "https://example.com/receipt",
        notes: "Recebido via WhatsApp",
      },
    })
    expect(result.success).toBe(true)
  })

  it("accepts priorDepositPaid without optional receiptUrl and notes", () => {
    const schema = makePaymentPlanFormFieldsSchema(1000_00)
    const result = schema.safeParse({
      depositCents: 200_00,
      installmentCount: 3,
      firstDueDate: "2026-07-15",
      paymentMethod: "pix",
      priorDepositPaid: {
        paidAt: "2026-07-01",
        paidMethod: "pix",
      },
    })
    expect(result.success).toBe(true)
  })

  it("rejects priorDepositPaid when depositCents === 0", () => {
    const schema = makePaymentPlanFormFieldsSchema(1000_00)
    const result = schema.safeParse({
      depositCents: 0,
      installmentCount: 3,
      firstDueDate: "2026-07-15",
      paymentMethod: "pix",
      priorDepositPaid: {
        paidAt: "2026-07-01",
        paidMethod: "pix",
      },
    })
    expect(result.success).toBe(false)
  })

  it("rejects priorDepositPaid when installmentCount === 1", () => {
    const schema = makePaymentPlanFormFieldsSchema(1000_00)
    const result = schema.safeParse({
      depositCents: 200_00,
      installmentCount: 1,
      firstDueDate: "2026-07-15",
      paymentMethod: "pix",
      priorDepositPaid: {
        paidAt: "2026-07-01",
        paidMethod: "pix",
      },
    })
    expect(result.success).toBe(false)
  })

  it("rejects priorDepositPaid when paidAt is in the future", () => {
    const schema = makePaymentPlanFormFieldsSchema(1000_00)
    const future = "2999-12-31"
    const result = schema.safeParse({
      depositCents: 200_00,
      installmentCount: 3,
      firstDueDate: "2026-07-15",
      paymentMethod: "pix",
      priorDepositPaid: {
        paidAt: future,
        paidMethod: "pix",
      },
    })
    expect(result.success).toBe(false)
  })

  it("rejects priorDepositPaid when paidAt is after firstDueDate", () => {
    const schema = makePaymentPlanFormFieldsSchema(1000_00)
    const result = schema.safeParse({
      depositCents: 200_00,
      installmentCount: 3,
      firstDueDate: "2026-07-15",
      paymentMethod: "pix",
      priorDepositPaid: {
        paidAt: "2026-07-20",
        paidMethod: "pix",
      },
    })
    expect(result.success).toBe(false)
  })

  it("rejects priorDepositPaid when paidMethod is outside the enum", () => {
    const schema = makePaymentPlanFormFieldsSchema(1000_00)
    const result = schema.safeParse({
      depositCents: 200_00,
      installmentCount: 3,
      firstDueDate: "2026-07-15",
      paymentMethod: "pix",
      priorDepositPaid: {
        paidAt: "2026-07-01",
        // Force the literal "crypto" through the schema's strict
        // PaymentMethod enum. Using `as never` keeps TypeScript quiet
        // without the unused @ts-expect-error directive.
        paidMethod: "crypto" as never,
      },
    })
    expect(result.success).toBe(false)
  })

  it("rejects priorDepositPaid when paidAt does not match ISO 8601 YYYY-MM-DD", () => {
    const schema = makePaymentPlanFormFieldsSchema(1000_00)
    const result = schema.safeParse({
      depositCents: 200_00,
      installmentCount: 3,
      firstDueDate: "2026-07-15",
      paymentMethod: "pix",
      priorDepositPaid: {
        paidAt: "01/07/2026",
        paidMethod: "pix",
      },
    })
    expect(result.success).toBe(false)
  })
})
