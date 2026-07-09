import { describe, it, expect } from "vitest"
import { InstallmentListItemSchema } from "../installment"

const VALID = {
  id: "11111111-1111-4111-8111-111111111111",
  tripGroupId: "22222222-2222-4222-8222-222222222222",
  tripName: "Fernando de Noronha",
  paymentPlanId: "33333333-3333-4333-8333-333333333333",
  position: 1,
  dueDate: "2026-07-15",
  amountCents: 150000,
  effectiveStatus: "pending",
  currency: "BRL",
  paidAmountCents: null,
  paidAt: null,
}

describe("InstallmentListItemSchema", () => {
  it("accepts a valid item with null paidAmountCents / paidAt", () => {
    const result = InstallmentListItemSchema.parse(VALID)
    expect(result.effectiveStatus).toBe("pending")
    expect(result.paidAmountCents).toBeNull()
    expect(result.paidAt).toBeNull()
  })

  it("accepts a paid installment with paidAmountCents + paidAt", () => {
    const result = InstallmentListItemSchema.parse({
      ...VALID,
      effectiveStatus: "paid",
      paidAmountCents: 150000,
      paidAt: "2026-07-15T10:00:00.000Z",
    })
    expect(result.effectiveStatus).toBe("paid")
    expect(result.paidAmountCents).toBe(150000)
  })

  it("rejects unknown effectiveStatus values", () => {
    expect(() =>
      InstallmentListItemSchema.parse({ ...VALID, effectiveStatus: "refunded" })
    ).toThrow()
  })

  it("rejects position above 360", () => {
    expect(() =>
      InstallmentListItemSchema.parse({ ...VALID, position: 361 })
    ).toThrow()
  })

  it("rejects negative amountCents", () => {
    expect(() =>
      InstallmentListItemSchema.parse({ ...VALID, amountCents: -1 })
    ).toThrow()
  })

  it("rejects dueDate longer than 40 chars", () => {
    expect(() =>
      InstallmentListItemSchema.parse({ ...VALID, dueDate: "x".repeat(41) })
    ).toThrow()
  })

  it("rejects id longer than 36 chars via the explicit .max(36) cap on uuid fields (defense-in-depth, AGENTS.md ReDoS rule)", () => {
    // UUIDs are exactly 36 chars. The legacy schema had `.max(64)` AFTER
    // `.uuid()` (wrong order per AGENTS.md) and a too-loose ceiling. The
    // fixed schema layers `.max(36)` BEFORE `.uuid()` so a pathologically
    // long input cannot spend regex cycles before being rejected.
    const oversized = "11111111-1111-4111-8111-111111111111" + "a"
    expect(oversized.length).toBe(37)
    expect(() =>
      InstallmentListItemSchema.parse({ ...VALID, id: oversized })
    ).toThrow()
  })

  it("rejects tripGroupId longer than 36 chars via the explicit .max(36) cap (defense-in-depth)", () => {
    const oversized = "22222222-2222-4222-8222-222222222222" + "a"
    expect(oversized.length).toBe(37)
    expect(() =>
      InstallmentListItemSchema.parse({ ...VALID, tripGroupId: oversized })
    ).toThrow()
  })

  it("rejects paymentPlanId longer than 36 chars via the explicit .max(36) cap (defense-in-depth)", () => {
    const oversized = "33333333-3333-4333-8333-333333333333" + "a"
    expect(oversized.length).toBe(37)
    expect(() =>
      InstallmentListItemSchema.parse({ ...VALID, paymentPlanId: oversized })
    ).toThrow()
  })

  it("rejects tripName longer than 200 chars", () => {
    expect(() =>
      InstallmentListItemSchema.parse({ ...VALID, tripName: "x".repeat(201) })
    ).toThrow()
  })

  it("accepts all known effectiveStatus values", () => {
    for (const s of ["pending", "paid", "overdue", "canceled"] as const) {
      const result = InstallmentListItemSchema.parse({ ...VALID, effectiveStatus: s })
      expect(result.effectiveStatus).toBe(s)
    }
  })

  it("rejects currency strings that are not exactly 3 chars", () => {
    expect(() =>
      InstallmentListItemSchema.parse({ ...VALID, currency: "BR" })
    ).toThrow()
    expect(() =>
      InstallmentListItemSchema.parse({ ...VALID, currency: "BRLL" })
    ).toThrow()
  })

  it("uses the same amountCents ceiling as positiveCents (100_000_000_000)", () => {
    // The schema's max should match the installmentSchema ceiling so a
    // roundtrip between the two schemas doesn't reject a value the other
    // accepted. The two used to disagree (1B vs 100B).
    expect(() =>
      InstallmentListItemSchema.parse({
        ...VALID,
        amountCents: 50_000_000_000, // R$ 500M
      })
    ).not.toThrow()
  })

  it("rejects amountCents above the shared ceiling", () => {
    expect(() =>
      InstallmentListItemSchema.parse({
        ...VALID,
        amountCents: 200_000_000_000, // R$ 2B, above 100B ceiling
      })
    ).toThrow()
  })
})