// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest"
import { render, screen, fireEvent, cleanup } from "@testing-library/react"
import type { ReceivableView } from "@/domains/payments/types"
import { ReceivablesList } from "../receivables-list"

afterEach(cleanup)

function mk(overrides: Partial<ReceivableView> = {}): ReceivableView {
  return {
    id: overrides.id ?? "i-1",
    payment_plan_id: "plan-1",
    position: 1,
    amount_cents: 50000,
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
      total_cents: 50000,
      currency: "BRL",
      payment_method: "pix",
      trip_groups: { id: "trip-1", name: "Jalapão" },
      travelers: { id: "t-1", full_name: "Maria Silva" },
      ...overrides.payment_plans,
    },
    ...overrides,
  } as unknown as ReceivableView
}

describe("<ReceivablesList /> search", () => {
  it("renders a free-text search input", () => {
    render(<ReceivablesList receivables={[mk()]} pendingWonLeads={[]} />)
    expect(screen.getByPlaceholderText(/buscar por cliente ou viagem/i)).toBeInTheDocument()
  })

  it("narrows rows by traveler name", () => {
    render(
      <ReceivablesList
        pendingWonLeads={[]}
        receivables={[
          mk({ id: "i-1", payment_plans: { travelers: { id: "t-1", full_name: "Maria Silva" } } as ReceivableView["payment_plans"] }),
          mk({ id: "i-2", payment_plans: { travelers: { id: "t-2", full_name: "João" } } as ReceivableView["payment_plans"] }),
        ]}
      />
    )
    // both rows present initially (checkable via the mobile count text)
    expect(screen.getByText(/2 de 2/)).toBeInTheDocument()
    fireEvent.input(screen.getByPlaceholderText(/buscar por cliente ou viagem/i), {
      target: { value: "maria" },
    })
    expect(screen.getByText(/1 de 2/)).toBeInTheDocument()
  })

  it("narrows rows by trip name", () => {
    render(
      <ReceivablesList
        pendingWonLeads={[]}
        receivables={[
          mk({ id: "i-1", payment_plans: { trip_groups: { id: "trip-1", name: "Jalapão" }, travelers: { id: "t-1", full_name: "X" } } as ReceivableView["payment_plans"] }),
          mk({ id: "i-2", payment_plans: { trip_groups: { id: "trip-2", name: "Maragogi" }, travelers: { id: "t-2", full_name: "Y" } } as ReceivableView["payment_plans"] }),
        ]}
      />
    )
    fireEvent.input(screen.getByPlaceholderText(/buscar por cliente ou viagem/i), {
      target: { value: "maragogi" },
    })
    expect(screen.getByText(/1 de 2/)).toBeInTheDocument()
  })
})

describe("<ReceivablesList /> toolbar touch targets (AGENTS.md Mobile UX)", () => {
  // AGENTS.md "Mobile UX" → "Touch targets": minimum 44x44 px on
  // mobile (Tailwind `min-h-11`), resetting to `md:min-h-9` on
  // desktop. ReceivablesToolbar is the consumer component, embedded
  // inside ReceivablesList. There is no dedicated receivables-toolbar
  // test (the plan notes: "Skip this file if no `.test.tsx` exists
  // for the toolbar yet, in which case the assertion lives on the
  // consumer component test instead"). The toolbar pill is the
  // grouped-filter affordance; locking its touch classes here is the
  // regression guard for the consumer.

  it("renders each status pill with min-h-11 (mobile 44x44)", () => {
    render(<ReceivablesList receivables={[mk()]} pendingWonLeads={[]} />)
    // The status pills render with `aria-pressed`. Walking through
    // every status pill keeps the assertion independent of label drift.
    const pills = screen.getAllByRole("button", { name: /todos|pendentes|vencidos|pagos/i })
    expect(pills.length).toBeGreaterThanOrEqual(4)
    pills.forEach((pill) => {
      expect(pill.className).toMatch(/\bmin-h-11\b/)
    })
  })

  it("renders each status pill with md:min-h-9 (desktop reset)", () => {
    render(<ReceivablesList receivables={[mk()]} pendingWonLeads={[]} />)
    const pills = screen.getAllByRole("button", { name: /todos|pendentes|vencidos|pagos/i })
    pills.forEach((pill) => {
      expect(pill.className).toMatch(/\bmd:min-h-9\b/)
    })
  })
})
