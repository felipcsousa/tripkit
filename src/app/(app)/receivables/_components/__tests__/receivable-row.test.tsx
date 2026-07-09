// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"
import type { ReceivableView } from "@/domains/payments/types"
import { ReceivableRow } from "../receivable-row"

vi.mock("../mark-as-paid-trigger", () => ({
  MarkAsPaidTrigger: () => <div data-testid="mark-as-paid-stub" />,
}))

afterEach(cleanup)

function mkReceivable(
  overrides: Partial<Pick<ReceivableView, "amount_cents">> & {
    total_cents?: number
  } = {}
): ReceivableView {
  return {
    id: "i-1",
    payment_plan_id: "plan-1",
    position: 1,
    amount_cents: overrides.amount_cents ?? 50000,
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
      total_cents: overrides.total_cents ?? 150000,
      currency: "BRL",
      payment_method: "pix",
      trip_groups: { id: "trip-1", name: "Trip A" },
      travelers: { id: "t-1", full_name: "Cliente" },
    },
  }
}

describe("ReceivableRow — BRL units", () => {
  it("renders the installment amount in reais, not cents/100 (no double division)", () => {
    render(<ReceivableRow receivable={mkReceivable({ amount_cents: 50000 })} />)
    // 50000 cents == R$ 500,00. A double division bug would render R$ 5,00.
    expect(screen.getByText(/R\$\s*500,00/)).toBeInTheDocument()
    expect(screen.queryByText(/R\$\s*5,00/)).not.toBeInTheDocument()
  })

  it("renders the plan total in reais, not cents/100", () => {
    render(
      <ReceivableRow
        receivable={mkReceivable({ amount_cents: 50000, total_cents: 150000 })}
      />
    )
    // 150000 cents == R$ 1.500,00. A double division bug would render R$ 15,00.
    expect(screen.getByText(/1ª de R\$\s*1\.500,00/)).toBeInTheDocument()
    expect(screen.queryByText(/R\$\s*15,00/)).not.toBeInTheDocument()
  })
})

describe("ReceivableRow — table: status vs action cells", () => {
  it("keeps the status badge and pay action in separate cells", () => {
    const { container } = render(
      <ReceivableRow receivable={mkReceivable()} variant="table" />,
    )
    const cells = container.querySelectorAll('[role="cell"]')
    expect(cells.length).toBe(6)
    const statusCell = cells[4]!
    const actionCell = cells[5]!
    expect(statusCell.textContent).toMatch(/Pendente/)
    expect(
      statusCell.querySelector('[data-testid="mark-as-paid-stub"]'),
    ).toBeNull()
    expect(
      actionCell.querySelector('[data-testid="mark-as-paid-stub"]'),
    ).not.toBeNull()
  })
})
