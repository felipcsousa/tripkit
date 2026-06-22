import { describe, it, expect } from "vitest"
import { installmentSchema, markInstallmentPaidSchema } from "../installment"

describe("installmentSchema", () => {
  it("accepts a valid installment", () => {
    const result = installmentSchema.safeParse({
      position: 1,
      dueDate: "2026-07-15",
      amountCents: 1000_00,
    })
    expect(result.success).toBe(true)
  })

  it("rejects zero amount", () => {
    const result = installmentSchema.safeParse({
      position: 1,
      dueDate: "2026-07-15",
      amountCents: 0,
    })
    expect(result.success).toBe(false)
  })

  it("rejects invalid date", () => {
    const result = installmentSchema.safeParse({
      position: 1,
      dueDate: "not-a-date",
      amountCents: 100,
    })
    expect(result.success).toBe(false)
  })

  it("rejects position > 360", () => {
    const result = installmentSchema.safeParse({
      position: 361,
      dueDate: "2026-07-15",
      amountCents: 100,
    })
    expect(result.success).toBe(false)
  })
})

describe("markInstallmentPaidSchema", () => {
  it("accepts minimal valid input", () => {
    const result = markInstallmentPaidSchema.safeParse({
      installmentId: "550e8400-e29b-41d4-a716-446655440000",
      paidMethod: "pix",
    })
    expect(result.success).toBe(true)
  })

  it("accepts a receipt URL with https", () => {
    const result = markInstallmentPaidSchema.safeParse({
      installmentId: "550e8400-e29b-41d4-a716-446655440000",
      paidMethod: "transfer",
      receiptUrl: "https://drive.google.com/file/d/abc",
    })
    expect(result.success).toBe(true)
  })

  it("rejects receipt URL with javascript: protocol", () => {
    const result = markInstallmentPaidSchema.safeParse({
      installmentId: "550e8400-e29b-41d4-a716-446655440000",
      paidMethod: "pix",
      receiptUrl: "javascript:alert(1)",
    })
    expect(result.success).toBe(false)
  })

  it("rejects receipt URL with ftp: protocol", () => {
    const result = markInstallmentPaidSchema.safeParse({
      installmentId: "550e8400-e29b-41d4-a716-446655440000",
      paidMethod: "pix",
      receiptUrl: "ftp://example.com/file",
    })
    expect(result.success).toBe(false)
  })

  it("rejects invalid uuid", () => {
    const result = markInstallmentPaidSchema.safeParse({
      installmentId: "not-a-uuid",
      paidMethod: "pix",
    })
    expect(result.success).toBe(false)
  })

  it("accepts a valid ISO 8601 paidAt", () => {
    const result = markInstallmentPaidSchema.safeParse({
      installmentId: "550e8400-e29b-41d4-a716-446655440000",
      paidMethod: "pix",
      paidAt: "2026-06-18T12:30:00Z",
    })
    expect(result.success).toBe(true)
  })

  it("rejects a non-ISO paidAt", () => {
    const result = markInstallmentPaidSchema.safeParse({
      installmentId: "550e8400-e29b-41d4-a716-446655440000",
      paidMethod: "pix",
      paidAt: "hoje",
    })
    expect(result.success).toBe(false)
  })

  it("rejects paidAt that exceeds the length cap", () => {
    const result = markInstallmentPaidSchema.safeParse({
      installmentId: "550e8400-e29b-41d4-a716-446655440000",
      paidMethod: "pix",
      paidAt: "2026-06-18T12:30:00Z".repeat(5),
    })
    expect(result.success).toBe(false)
  })

  it("rejects notes longer than 2000 chars", () => {
    const result = markInstallmentPaidSchema.safeParse({
      installmentId: "550e8400-e29b-41d4-a716-446655440000",
      paidMethod: "pix",
      notes: "x".repeat(2001),
    })
    expect(result.success).toBe(false)
  })

  it("rejects negative amountCents in installmentSchema", () => {
    const result = installmentSchema.safeParse({
      position: 1,
      dueDate: "2026-07-15",
      amountCents: -1,
    })
    expect(result.success).toBe(false)
  })

  it("rejects decimal amountCents in installmentSchema", () => {
    const result = installmentSchema.safeParse({
      position: 1,
      dueDate: "2026-07-15",
      amountCents: 100.5,
    })
    expect(result.success).toBe(false)
  })
})
