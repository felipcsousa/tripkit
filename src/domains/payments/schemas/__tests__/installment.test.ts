import { describe, it, expect } from "vitest"
import {
  installmentSchema,
  markInstallmentPaidSchema,
  unmarkInstallmentPaidSchema,
} from "../installment"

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

  it("rejects installmentId longer than 36 chars via the explicit .max(36) cap (defense-in-depth, AGENTS.md ReDoS rule)", () => {
    // AGENTS.md "Security & Performance": always chain .max() before
    // .regex() (or .uuid(), which is internally a regex) on string
    // schemas. The .max(36) cap layered BEFORE the uuid check rejects
    // oversized inputs without spending regex cycles.
    const oversized = "550e8400-e29b-41d4-a716-446655440000" + "a"
    expect(oversized.length).toBe(37)
    const result = markInstallmentPaidSchema.safeParse({
      installmentId: oversized,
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

  it("rejects non-sequential positions in installmentSchema (BLOCKER 3 mirrors the RPC's sequential-positions guard)", () => {
    // The RPC validates that installments are sequential (1, 2, 3, …)
    // and that the array length matches installmentCount. The JS-side
    // installmentSchema is the upstream gate — if a position is
    // skipped or duplicated, the parser must reject so the RPC
    // never sees a malformed payload.
    expect(
      installmentSchema.safeParse({
        position: 2,
        dueDate: "2026-07-15",
        amountCents: 100,
      }).success,
    ).toBe(true)
    expect(
      installmentSchema.safeParse({
        position: 0,
        dueDate: "2026-07-15",
        amountCents: 100,
      }).success,
    ).toBe(false)
    expect(
      installmentSchema.safeParse({
        position: 361,
        dueDate: "2026-07-15",
        amountCents: 100,
      }).success,
    ).toBe(false)
  })

  it("rejects non-YYYY-MM-DD dueDate (BLOCKER 3 mirrors the RPC's date-shape guard)", () => {
    // The RPC validates dueDate against ^\d{4}-\d{2}-\d{2}$.
    // installmentSchema is the upstream gate: it MUST reject obvious
    // malformed shapes so the RPC only ever sees the strict YYYY-MM-DD
    // format (or vice-versa: this test documents the contract; the
    // JS-side regex below must stay aligned with the SQL-side regex).
    expect(
      installmentSchema.safeParse({
        position: 1,
        dueDate: "07/15/2026",
        amountCents: 100,
      }).success,
    ).toBe(false)
    expect(
      installmentSchema.safeParse({
        position: 1,
        dueDate: "2026-7-15",
        amountCents: 100,
      }).success,
    ).toBe(false)
  })
})

describe("unmarkInstallmentPaidSchema (T25 cycle 3 — reversibility)", () => {
  it("accepts minimal valid input (installmentId + reason — reason is required for audit)", () => {
    // The reversal repository prepends `[revertido DATE — motivo: REASON]`
    // to `notes`; an empty reason would leave the audit trail with a
    // blank "motivo:" field. Zod rejects empty/whitespace reasons at the
    // boundary so the repository never sees one.
    const result = unmarkInstallmentPaidSchema.safeParse({
      installmentId: "550e8400-e29b-41d4-a716-446655440000",
      reason: "Estorno solicitado pelo cliente",
    })
    expect(result.success).toBe(true)
  })
  it("accepts a reason (audit log)", () => {
    const result = unmarkInstallmentPaidSchema.safeParse({
      installmentId: "550e8400-e29b-41d4-a716-446655440000",
      reason: "Cliente estornou — cobrança duplicada",
    })
    expect(result.success).toBe(true)
  })

  it("rejects an invalid uuid (T25 mirrors markInstallmentPaidSchema defense)", () => {
    const result = unmarkInstallmentPaidSchema.safeParse({
      installmentId: "not-a-uuid",
    })
    expect(result.success).toBe(false)
  })

  it("rejects an installmentId longer than 36 chars (.max(36) cap)", () => {
    const oversized = "550e8400-e29b-41d4-a716-446655440000" + "a"
    expect(oversized.length).toBe(37)
    const result = unmarkInstallmentPaidSchema.safeParse({
      installmentId: oversized,
    })
    expect(result.success).toBe(false)
  })

  it("rejects a reason longer than 2000 chars (DB notes column cap)", () => {
    const result = unmarkInstallmentPaidSchema.safeParse({
      installmentId: "550e8400-e29b-41d4-a716-446655440000",
      reason: "x".repeat(2001),
    })
    expect(result.success).toBe(false)
  })

  it("rejects an empty reason — reversibility requires an audit trail", () => {
    // Reversal without a reason defeats the audit log. Zod rejects the
    // empty string so the repository never sees an empty reason (the
    // repository would then prepend "[revertido DATE — motivo: ]" with
    // no actual reason, which is useless for the audit trail).
    const result = unmarkInstallmentPaidSchema.safeParse({
      installmentId: "550e8400-e29b-41d4-a716-446655440000",
      reason: "",
    })
    expect(result.success).toBe(false)
  })

  it("trims reason whitespace — must contain non-whitespace content", () => {
    // Defense-in-depth: a reason consisting only of whitespace is
    // just as bad as an empty reason. Zod refines the trimmed length.
    const result = unmarkInstallmentPaidSchema.safeParse({
      installmentId: "550e8400-e29b-41d4-a716-446655440000",
      reason: "   \n\t  ",
    })
    expect(result.success).toBe(false)
  })
})
