import { describe, it, expect } from "vitest"
import { generateInstallments } from "../generate-installments"

describe("generateInstallments", () => {
  it("splits totalCents evenly with no deposit, no rounding", () => {
    const result = generateInstallments({
      totalCents: 1000_00,
      depositCents: 0,
      installmentCount: 10,
      firstDueDate: new Date("2026-07-15T00:00:00Z"),
      today: new Date("2026-06-18T00:00:00Z"),
    })
    expect(result).toHaveLength(10)
    expect(result[0]?.amountCents).toBe(100_00)
    expect(result[9]?.amountCents).toBe(100_00)
    expect(result.reduce((sum, i) => sum + i.amountCents, 0)).toBe(1000_00)
  })

  it("puts deposit on position 1 (due today) and remaining on subsequent positions", () => {
    const today = new Date("2026-06-18T00:00:00Z")
    const result = generateInstallments({
      totalCents: 1000_00,
      depositCents: 200_00,
      installmentCount: 5,
      firstDueDate: new Date("2026-07-15T00:00:00Z"),
      today,
    })
    expect(result).toHaveLength(5)
    expect(result[0]?.amountCents).toBe(200_00)
    expect(result[0]?.dueDate).toEqual(today)
    for (let i = 1; i < 5; i++) {
      expect(result[i]?.amountCents).toBe(200_00)
    }
    expect(result.reduce((sum, i) => sum + i.amountCents, 0)).toBe(1000_00)
  })

  it("with count=1 and deposit=0, returns single installment on firstDueDate with full total", () => {
    const result = generateInstallments({
      totalCents: 500_00,
      depositCents: 0,
      installmentCount: 1,
      firstDueDate: new Date("2026-07-15T00:00:00Z"),
      today: new Date("2026-06-18T00:00:00Z"),
    })
    expect(result).toHaveLength(1)
    expect(result[0]?.amountCents).toBe(500_00)
    expect(result[0]?.dueDate).toEqual(new Date("2026-07-15T00:00:00Z"))
  })

  it("with count=1 and deposit=total, returns single installment today with full total", () => {
    const today = new Date("2026-06-18T00:00:00Z")
    const result = generateInstallments({
      totalCents: 500_00,
      depositCents: 500_00,
      installmentCount: 1,
      firstDueDate: new Date("2026-07-15T00:00:00Z"),
      today,
    })
    expect(result).toHaveLength(1)
    expect(result[0]?.amountCents).toBe(500_00)
    expect(result[0]?.dueDate).toEqual(today)
  })

  it("absorbs rounding remainder on the last installment", () => {
    const result = generateInstallments({
      totalCents: 100,
      depositCents: 0,
      installmentCount: 3,
      firstDueDate: new Date("2026-07-15T00:00:00Z"),
      today: new Date("2026-06-18T00:00:00Z"),
    })
    expect(result).toHaveLength(3)
    expect(result[0]?.amountCents).toBe(33)
    expect(result[1]?.amountCents).toBe(33)
    expect(result[2]?.amountCents).toBe(34)
    expect(result.reduce((sum, i) => sum + i.amountCents, 0)).toBe(100)
  })

  it("snaps to Feb 28 in non-leap year when firstDueDate is Jan 31", () => {
    const result = generateInstallments({
      totalCents: 300_00,
      depositCents: 0,
      installmentCount: 3,
      firstDueDate: new Date("2025-01-31T00:00:00Z"),
      today: new Date("2026-06-18T00:00:00Z"),
    })
    expect(result).toHaveLength(3)
    expect(result[2]?.dueDate.getUTCMonth()).toBe(1)
    expect(result[2]?.dueDate.getUTCDate()).toBe(28)
  })

  it("preserves Feb 29 in leap years when firstDueDate is Jan 31", () => {
    const result = generateInstallments({
      totalCents: 300_00,
      depositCents: 0,
      installmentCount: 3,
      firstDueDate: new Date("2024-01-31T00:00:00Z"),
      today: new Date("2026-06-18T00:00:00Z"),
    })
    expect(result[2]?.dueDate.getUTCMonth()).toBe(1)
    expect(result[2]?.dueDate.getUTCDate()).toBe(29)
  })

  it("throws on totalCents <= 0", () => {
    expect(() =>
      generateInstallments({
        totalCents: 0,
        depositCents: 0,
        installmentCount: 1,
        firstDueDate: new Date("2026-07-15T00:00:00Z"),
        today: new Date("2026-06-18T00:00:00Z"),
      })
    ).toThrow()
  })

  it("throws when deposit exceeds total", () => {
    expect(() =>
      generateInstallments({
        totalCents: 100,
        depositCents: 200,
        installmentCount: 3,
        firstDueDate: new Date("2026-07-15T00:00:00Z"),
        today: new Date("2026-06-18T00:00:00Z"),
      })
    ).toThrow()
  })

  it("throws on installmentCount < 1", () => {
    expect(() =>
      generateInstallments({
        totalCents: 100,
        depositCents: 0,
        installmentCount: 0,
        firstDueDate: new Date("2026-07-15T00:00:00Z"),
        today: new Date("2026-06-18T00:00:00Z"),
      })
    ).toThrow()
  })

  it("preserves invariant: sum(installments.amount_cents) === totalCents", () => {
    const cases = [
      { totalCents: 100, depositCents: 0, installmentCount: 7 },
      { totalCents: 333_33, depositCents: 50_00, installmentCount: 6 },
      { totalCents: 999_99, depositCents: 999_99, installmentCount: 1 },
      { totalCents: 12_345_67, depositCents: 1_000_00, installmentCount: 24 },
    ]
    for (const c of cases) {
      const result = generateInstallments({
        ...c,
        firstDueDate: new Date("2026-07-15T00:00:00Z"),
        today: new Date("2026-06-18T00:00:00Z"),
      })
      expect(result.reduce((sum, i) => sum + i.amountCents, 0)).toBe(
        c.totalCents
      )
    }
  })

  it("positions are 1..N in order", () => {
    const result = generateInstallments({
      totalCents: 1000_00,
      depositCents: 100_00,
      installmentCount: 5,
      firstDueDate: new Date("2026-07-15T00:00:00Z"),
      today: new Date("2026-06-18T00:00:00Z"),
    })
    expect(result.map((i) => i.position)).toEqual([1, 2, 3, 4, 5])
  })

  // Cycle 1 — T3: prior-deposit-paid propagates paidAt / paidMethod /
  // paidAmountCents / receiptUrl / notes into position 1's metadata.
  // Positions 2..N stay flat (no paidAt, no paidAmount).
  it("with priorDepositPaid + deposit > 0 + installmentCount >= 2, position 1 carries the paid metadata; positions 2..N remain unpaid", () => {
    const result = generateInstallments({
      totalCents: 1000_00,
      depositCents: 200_00,
      installmentCount: 3,
      firstDueDate: new Date("2026-07-15T00:00:00Z"),
      today: new Date("2026-06-18T00:00:00Z"),
      priorDepositPaid: {
        paidAt: new Date("2026-06-10T12:00:00.000Z"),
        paidMethod: "pix",
        paidAmountCents: 200_00,
        receiptUrl: "https://example.com/r",
        notes: "ok",
      },
    })
    expect(result).toHaveLength(3)
    expect(result[0]?.paidAt?.toISOString()).toBe("2026-06-10T12:00:00.000Z")
    expect(result[0]?.paidMethod).toBe("pix")
    expect(result[0]?.paidAmountCents).toBe(200_00)
    expect(result[0]?.receiptUrl).toBe("https://example.com/r")
    expect(result[0]?.notes).toBe("ok")
    for (let i = 1; i < 3; i++) {
      expect(result[i]?.paidAt).toBeUndefined()
      expect(result[i]?.paidMethod).toBeUndefined()
      expect(result[i]?.paidAmountCents).toBeUndefined()
    }
  })

  it("with priorDepositPaid + installmentCount === 1, position 1 amount equals total (single-installment paid-in-full path)", () => {
    const result = generateInstallments({
      totalCents: 500_00,
      depositCents: 500_00,
      installmentCount: 1,
      firstDueDate: new Date("2026-07-15T00:00:00Z"),
      today: new Date("2026-06-18T00:00:00Z"),
      priorDepositPaid: {
        paidAt: new Date("2026-06-10T12:00:00.000Z"),
        paidMethod: "pix",
        paidAmountCents: 500_00,
      },
    })
    expect(result).toHaveLength(1)
    expect(result[0]?.amountCents).toBe(500_00)
    expect(result[0]?.paidAt?.toISOString()).toBe("2026-06-10T12:00:00.000Z")
    expect(result[0]?.paidAmountCents).toBe(500_00)
  })

  it("with priorDepositPaid + depositCents === 0, throws (mirrors the schema cross-field)", () => {
    expect(() =>
      generateInstallments({
        totalCents: 1000_00,
        depositCents: 0,
        installmentCount: 3,
        firstDueDate: new Date("2026-07-15T00:00:00Z"),
        today: new Date("2026-06-18T00:00:00Z"),
        priorDepositPaid: {
          paidAt: new Date("2026-06-10T12:00:00.000Z"),
          paidMethod: "pix",
          paidAmountCents: 0,
        },
      })
    ).toThrow()
  })

  it("paidAt defaults behave the same as before when priorDepositPaid is absent", () => {
    // Without priorDepositPaid the legacy behavior is unchanged:
    // generated installments have no paid* metadata, even when there
    // is a deposit (the deposit is a future payment, not a past one).
    const result = generateInstallments({
      totalCents: 1000_00,
      depositCents: 200_00,
      installmentCount: 3,
      firstDueDate: new Date("2026-07-15T00:00:00Z"),
      today: new Date("2026-06-18T00:00:00Z"),
    })
    for (const inst of result) {
      expect(inst.paidAt).toBeUndefined()
      expect(inst.paidMethod).toBeUndefined()
      expect(inst.paidAmountCents).toBeUndefined()
    }
  })
})
