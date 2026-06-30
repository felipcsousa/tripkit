// @vitest-environment jsdom

import { describe, it, expect, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"

import { PaymentsTable } from "../payments-table"
import type { ReceivableView } from "@/domains/payments/types"

function makeInstallment(overrides: Partial<ReceivableView> = {}): ReceivableView {
  return {
    id: "i-1",
    payment_plan_id: "plan-1",
    position: 1,
    amount_cents: 150000,
    paid_amount_cents: null,
    paid_at: null,
    paid_method: null,
    due_date: "2026-07-15",
    effective_status: "pending",
    status: "pending",
    notes: null,
    receipt_url: null,
    payment_plans: {
      id: "plan-1",
      submission_id: "sub-1",
      total_cents: 150000,
      currency: "BRL",
      payment_method: "pix",
      trip_groups: { id: "trip-1", name: "Jalapão" },
      travelers: { id: "t-1", full_name: "Maria Silva" },
    },
    ...overrides,
  } as unknown as ReceivableView
}

afterEach(() => cleanup())

describe("PaymentsTable", () => {
  it("renders the empty state when there are no upcoming installments", () => {
    render(<PaymentsTable installments={[]} />)
    expect(screen.getByText("Próximos vencimentos")).toBeInTheDocument()
    expect(screen.getByText(/nenhum recebimento previsto/i)).toBeInTheDocument()
  })

  it("renders the upcoming installments with names, dates and a total", () => {
    render(
      <PaymentsTable
        installments={[
          makeInstallment({ id: "i-1", amount_cents: 100000 }),
          makeInstallment({
            id: "i-2",
            amount_cents: 50000,
            due_date: "2026-07-20",
            payment_plans: {
              id: "plan-2",
              submission_id: "sub-2",
              total_cents: 50000,
              currency: "BRL",
              payment_method: "pix",
              trip_groups: { id: "trip-2", name: "Maragogi" },
              travelers: { id: "t-2", full_name: "João" },
            } as ReceivableView["payment_plans"],
          }),
        ]}
      />,
    )
    expect(screen.getByText("Maria Silva")).toBeInTheDocument()
    expect(screen.getByText("João")).toBeInTheDocument()
    expect(screen.getByText(/1\.500,00/)).toBeInTheDocument()
  })

  it("caps the rendered list at the preview limit", () => {
    const installments = Array.from({ length: 8 }, (_, i) =>
      makeInstallment({ id: `i-${i}` }),
    )
    render(<PaymentsTable installments={installments} />)
    expect(screen.getAllByRole("listitem")).toHaveLength(5)
  })
})