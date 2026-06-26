import { describe, it, expect } from "vitest"
import { summarizeReceivables } from "../receivables"
import type { ReceivableView } from "@/domains/payments/types"

type Override = {
  id?: string
  amount_cents?: number
  paid_amount_cents?: number | null
  effective_status?: ReceivableView["effective_status"]
  paid_at?: string | null
}

function mk(overrides: Override = {}): ReceivableView {
  return {
    id: overrides.id ?? "i-1",
    payment_plan_id: "pp-1",
    position: 1,
    amount_cents: overrides.amount_cents ?? 100_00,
    paid_amount_cents: overrides.paid_amount_cents ?? null,
    paid_at: overrides.paid_at ?? null,
    paid_method: null,
    due_date: "2026-06-15",
    effective_status: overrides.effective_status ?? "pending",
    status: "pending",
    notes: null,
    receipt_url: null,
    payment_plans: null,
  }
}

describe("summarizeReceivables", () => {
  it("returns zeros for an empty list", () => {
    const r = summarizeReceivables([])
    expect(r).toEqual({
      activeCount: 0,
      overdueCount: 0,
      unpaidAmountCents: 0,
      overdueAmountCents: 0,
    })
  })

  it("counts pending installments as active (not overdue)", () => {
    const r = summarizeReceivables([
      mk({ amount_cents: 10_000, effective_status: "pending" }),
      mk({ amount_cents: 20_000, effective_status: "pending" }),
    ])
    expect(r.activeCount).toBe(2)
    expect(r.overdueCount).toBe(0)
    expect(r.unpaidAmountCents).toBe(30_000)
    expect(r.overdueAmountCents).toBe(0)
  })

  it("counts overdue installments separately and includes them in active + pending amounts", () => {
    const r = summarizeReceivables([
      mk({ amount_cents: 10_000, effective_status: "pending" }),
      mk({ amount_cents: 30_000, effective_status: "overdue" }),
    ])
    expect(r.activeCount).toBe(2)
    expect(r.overdueCount).toBe(1)
    expect(r.overdueAmountCents).toBe(30_000)
    expect(r.unpaidAmountCents).toBe(40_000)
  })

  it("excludes paid and canceled installments from active/overdue counts", () => {
    const r = summarizeReceivables([
      mk({ amount_cents: 10_000, effective_status: "pending" }),
      mk({
        amount_cents: 50_000,
        paid_amount_cents: 50_000,
        effective_status: "paid",
      }),
      mk({ amount_cents: 25_000, effective_status: "canceled" }),
    ])
    expect(r.activeCount).toBe(1)
    expect(r.overdueCount).toBe(0)
    expect(r.unpaidAmountCents).toBe(10_000)
    expect(r.overdueAmountCents).toBe(0)
  })

  it("treats the unpaid+overdue+paid set together so unpaidAmountCents covers everything active", () => {
    const r = summarizeReceivables([
      mk({ id: "i1", amount_cents: 10_000, effective_status: "pending" }),
      mk({ id: "i2", amount_cents: 20_000, effective_status: "pending" }),
      mk({ id: "i3", amount_cents: 30_000, effective_status: "overdue" }),
      mk({ id: "i4", amount_cents: 40_000, effective_status: "pending" }),
      mk({ id: "i5", amount_cents: 50_000, effective_status: "pending" }),
      mk({ id: "i6", amount_cents: 60_000, effective_status: "pending" }),
      mk({ id: "i7", amount_cents: 70_000, effective_status: "pending" }),
      mk({ id: "i8", amount_cents: 80_000, effective_status: "pending" }),
      mk({
        id: "i9",
        amount_cents: 99_000,
        paid_amount_cents: 99_000,
        effective_status: "paid",
      }),
    ])
    expect(r.activeCount).toBe(8)
    expect(r.overdueCount).toBe(1)
    expect(r.unpaidAmountCents).toBe(360_000)
    expect(r.overdueAmountCents).toBe(30_000)
  })
})
