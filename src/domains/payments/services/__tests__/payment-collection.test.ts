import { describe, expect, it } from "vitest"
import type { PaymentPlanWithInstallments } from "@/domains/payments"
import {
  selectNextCollectionInstallment,
  splitInstallmentsForSchedule,
} from "../payment-collection"

type Installment = PaymentPlanWithInstallments["payment_installments"][number]

const TODAY = "2026-07-10"

function installment(overrides: Partial<Installment> = {}): Installment {
  return {
    id: "installment-1",
    position: 1,
    due_date: "2026-07-10",
    amount_cents: 100_00,
    status: "pending",
    paid_at: null,
    paid_amount_cents: null,
    paid_method: null,
    ...overrides,
  }
}

describe("selectNextCollectionInstallment", () => {
  it("selects the oldest overdue pending installment before any other one", () => {
    const installments = [
      installment({
        id: "overdue-oldest",
        position: 1,
        due_date: "2026-07-01",
      }),
      installment({
        id: "overdue-newer",
        position: 2,
        due_date: "2026-07-09",
      }),
      installment({ id: "due-today", position: 3 }),
      installment({
        id: "future",
        position: 4,
        due_date: "2026-07-12",
      }),
      installment({
        id: "paid-earlier",
        position: 5,
        due_date: "2026-06-01",
        status: "paid",
      }),
    ]

    expect(selectNextCollectionInstallment(installments, TODAY)?.id).toBe(
      "overdue-oldest",
    )
  })

  it("selects an installment due today before a future pending one", () => {
    const installments = [
      installment({
        id: "future",
        position: 1,
        due_date: "2026-07-12",
      }),
      installment({ id: "due-today", position: 2 }),
      installment({
        id: "canceled-today",
        position: 3,
        status: "canceled",
      }),
    ]

    expect(selectNextCollectionInstallment(installments, TODAY)?.id).toBe(
      "due-today",
    )
  })

  it("selects the nearest future pending installment when none is due", () => {
    const installments = [
      installment({
        id: "future-later",
        position: 3,
        due_date: "2026-07-12",
      }),
      installment({
        id: "due-next-position-2",
        position: 2,
        due_date: "2026-07-11",
      }),
      installment({
        id: "due-next",
        position: 1,
        due_date: "2026-07-11",
      }),
      installment({
        id: "paid-nearest",
        position: 4,
        due_date: "2026-07-10",
        status: "paid",
      }),
    ]

    expect(selectNextCollectionInstallment(installments, TODAY)?.id).toBe(
      "due-next",
    )
  })

  it("returns null for settled or canceled schedules", () => {
    const settled = [
      installment({
        id: "paid",
        due_date: "2026-07-01",
        status: "paid",
      }),
      installment({
        id: "canceled",
        position: 2,
        due_date: "2026-07-02",
        status: "canceled",
      }),
    ]

    expect(selectNextCollectionInstallment(settled, TODAY)).toBeNull()
  })
})

describe("splitInstallmentsForSchedule", () => {
  it("splits pending and settled entries in due-date and position order", () => {
    const installments = [
      installment({
        id: "settled-later",
        position: 3,
        due_date: "2026-07-12",
        status: "canceled",
      }),
      installment({
        id: "pending-same-date-later-position",
        position: 2,
        due_date: "2026-07-10",
      }),
      installment({
        id: "settled-same-date-earlier-position",
        position: 1,
        due_date: "2026-07-10",
        status: "paid",
      }),
      installment({
        id: "pending-earlier-later-position",
        position: 5,
        due_date: "2026-07-01",
      }),
      installment({
        id: "pending-earlier-earlier-position",
        position: 1,
        due_date: "2026-07-01",
      }),
    ]

    expect(splitInstallmentsForSchedule(installments)).toEqual({
      pending: [
        expect.objectContaining({ id: "pending-earlier-earlier-position" }),
        expect.objectContaining({ id: "pending-earlier-later-position" }),
        expect.objectContaining({ id: "pending-same-date-later-position" }),
      ],
      settled: [
        expect.objectContaining({ id: "settled-same-date-earlier-position" }),
        expect.objectContaining({ id: "settled-later" }),
      ],
    })
  })
})
