import { describe, it, expect } from "vitest"
import { computeKpis } from "../payments"
import type { ReceivableView } from "@/domains/payments/types"

const today = new Date("2026-06-18T00:00:00Z")

type ReceivableOverride = {
  amount_cents?: number
  paid_amount_cents?: number | null
  paid_at?: string | null
  due_date?: string
  effective_status?: ReceivableView["effective_status"]
  position?: number
  plan_id?: string
  total_cents?: number
}

function mkReceivable(overrides: ReceivableOverride = {}): ReceivableView {
  const planId = overrides.plan_id ?? "plan-1"
  return {
    id: `${planId}-i1`,
    payment_plan_id: planId,
    position: overrides.position ?? 1,
    amount_cents: overrides.amount_cents ?? 100_00,
    paid_amount_cents: overrides.paid_amount_cents ?? null,
    paid_at: overrides.paid_at ?? null,
    paid_method: null,
    due_date: overrides.due_date ?? "2026-07-15",
    effective_status: overrides.effective_status ?? "pending",
    status: "pending",
    notes: null,
    receipt_url: null,
    payment_plans: {
      id: planId,
      submission_id: "sub-1",
      total_cents: overrides.total_cents ?? 300_00,
      currency: "BRL",
      payment_method: "pix",
      trip_groups: { id: "trip-1", name: "Trip A" },
      travelers: { id: "t-1", full_name: "Cliente" },
    },
  }
}

describe("computeKpis", () => {
  it("sums pending installments due this month", () => {
    const k = computeKpis(
      [
        mkReceivable({ amount_cents: 50_00, due_date: "2026-06-10", effective_status: "pending" }),
        mkReceivable({ amount_cents: 30_00, due_date: "2026-06-25", effective_status: "pending" }),
        mkReceivable({ amount_cents: 999_00, due_date: "2026-07-15", effective_status: "pending" }),
      ],
      today
    )
    expect(k.toReceiveThisMonthCents).toBe(80_00)
  })

  it("treats the last day of the month as inside the month (date-only comparison)", () => {
    const k = computeKpis(
      [
        mkReceivable({ amount_cents: 25_00, due_date: "2026-06-30", effective_status: "pending" }),
      ],
      today
    )
    expect(k.toReceiveThisMonthCents).toBe(25_00)
  })

  it("classifies a paid installment whose paid_at is in this month regardless of UTC time", () => {
    // 2026-06-30T23:30:00Z is 2026-06-30 20:30 in São Paulo (still June).
    const k = computeKpis(
      [
        mkReceivable({
          amount_cents: 100_00,
          paid_amount_cents: 100_00,
          paid_at: "2026-06-30T23:30:00Z",
          effective_status: "paid",
        }),
      ],
      today
    )
    expect(k.receivedThisMonthCents).toBe(100_00)
  })

  it("sums overdue pending installments", () => {
    const k = computeKpis(
      [
        mkReceivable({ amount_cents: 50_00, due_date: "2026-05-15", effective_status: "overdue" }),
        mkReceivable({ amount_cents: 30_00, due_date: "2026-06-25", effective_status: "pending" }),
      ],
      today
    )
    expect(k.overdueCents).toBe(50_00)
  })

  it("sums paid installments this month", () => {
    const k = computeKpis(
      [
        mkReceivable({
          amount_cents: 100_00,
          paid_amount_cents: 100_00,
          paid_at: "2026-06-15T12:00:00Z",
          effective_status: "paid",
        }),
        mkReceivable({
          amount_cents: 100_00,
          paid_amount_cents: 100_00,
          paid_at: "2026-05-15T12:00:00Z",
          effective_status: "paid",
        }),
      ],
      today
    )
    expect(k.receivedThisMonthCents).toBe(100_00)
  })

  it("sums total contracted per plan once, regardless of installment count", () => {
    const k = computeKpis(
      [
        mkReceivable({ position: 1, total_cents: 500_00, plan_id: "plan-A" }),
        mkReceivable({ position: 2, total_cents: 500_00, plan_id: "plan-A" }),
        mkReceivable({ position: 3, total_cents: 500_00, plan_id: "plan-A" }),
        mkReceivable({ position: 1, total_cents: 800_00, plan_id: "plan-B" }),
      ],
      today
    )
    expect(k.totalContractedCents).toBe(500_00 + 800_00)
  })

  it("returns zeros for empty input", () => {
    const k = computeKpis([], today)
    expect(k.toReceiveThisMonthCents).toBe(0)
    expect(k.overdueCents).toBe(0)
    expect(k.receivedThisMonthCents).toBe(0)
    expect(k.totalContractedCents).toBe(0)
  })

  // A1-cobrança regression: page feeds global overdue ∪ month pending ∪ paid-this-month.
  // computeKpis must not re-scope overdue to the current due_date month.
  it("counts May overdue when July pending also present", () => {
    const k = computeKpis(
      [
        mkReceivable({
          amount_cents: 100_00,
          due_date: "2026-05-02",
          effective_status: "overdue",
        }),
        mkReceivable({
          amount_cents: 50_00,
          due_date: "2026-07-15",
          effective_status: "pending",
        }),
      ],
      new Date("2026-07-09T15:00:00-03:00")
    )
    expect(k.overdueCents).toBe(100_00)
    expect(k.overdueCount).toBe(1)
    expect(k.toReceiveThisMonthCents).toBe(50_00)
    expect(k.pendingCount).toBe(1)
  })

  it("counts paid_at in month even when due_date is prior month", () => {
    const k = computeKpis(
      [
        mkReceivable({
          amount_cents: 200_00,
          paid_amount_cents: 200_00,
          due_date: "2026-05-10",
          paid_at: "2026-07-03T18:00:00.000Z",
          effective_status: "paid",
        }),
      ],
      new Date("2026-07-09T15:00:00-03:00")
    )
    expect(k.receivedThisMonthCents).toBe(200_00)
  })
})
