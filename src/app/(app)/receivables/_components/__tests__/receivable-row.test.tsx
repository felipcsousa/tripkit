// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"
import type { ReceivableView } from "@/domains/payments/types"
import { ReceivableRow } from "../receivable-row"

vi.mock("next/link", () => ({
  default: ({
    children,
    href,
    ...rest
  }: {
    children: React.ReactNode
    href: string
  } & React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))

vi.mock("../mark-as-paid-trigger", () => ({
  MarkAsPaidTrigger: () => <div data-testid="mark-as-paid-stub" />,
}))

vi.mock("../collect-on-whatsapp-trigger", () => ({
  CollectOnWhatsappTrigger: () => <div data-testid="collect-on-whatsapp-stub" />,
}))

afterEach(cleanup)

function mkReceivable(
  overrides: Partial<Pick<ReceivableView, "amount_cents" | "position" | "effective_status">> & {
    total_cents?: number
    travelerName?: string
    tripName?: string
    travelerId?: string
    tripId?: string
    submissionId?: string
    phone?: string | null
  } = {}
): ReceivableView {
  return {
    id: "i-1",
    payment_plan_id: "plan-1",
    position: overrides.position ?? 1,
    amount_cents: overrides.amount_cents ?? 50000,
    paid_amount_cents: null,
    paid_at: null,
    paid_method: null,
    due_date: "2026-07-15",
    effective_status: overrides.effective_status ?? "pending",
    status: "pending",
    notes: null,
    receipt_url: null,
    payment_plans: {
      id: "plan-1",
      submission_id: overrides.submissionId ?? "sub-1",
      total_cents: overrides.total_cents ?? 150000,
      currency: "BRL",
      payment_method: "pix",
      trip_groups: {
        id: overrides.tripId ?? "trip-1",
        name: overrides.tripName ?? "Trip A",
      },
      travelers: {
        id: overrides.travelerId ?? "t-1",
        full_name: overrides.travelerName ?? "Cliente",
        phone: overrides.phone,
      },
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

describe("ReceivableRow — navigation and plan context (BUG-004 + mobile parity)", () => {
  it("links client name to Customer 360 and trip name to trip detail (table)", () => {
    render(
      <ReceivableRow
        receivable={mkReceivable({
          travelerName: "Round2 Public",
          tripName: "BATATA COM ARROZ",
          travelerId: "trav-99",
          tripId: "trip-77",
        })}
        variant="table"
      />,
    )
    const client = screen.getByRole("link", { name: "Round2 Public" })
    expect(client).toHaveAttribute("href", "/travelers/trav-99")
    const trip = screen.getByRole("link", { name: "BATATA COM ARROZ" })
    expect(trip).toHaveAttribute("href", "/trips/trip-77/submissions?submission=sub-1")
  })

  it("links trip name to plain trip detail when there is no submission", () => {
    render(
      <ReceivableRow
        receivable={mkReceivable({
          tripName: "Sem Submissão",
          tripId: "trip-no-sub",
          submissionId: "",
        })}
        variant="table"
      />,
    )
    const trip = screen.getByRole("link", { name: "Sem Submissão" })
    expect(trip).toHaveAttribute("href", "/trips/trip-no-sub")
    expect(trip.getAttribute("href")).not.toContain("submission")
  })

  it("shows installment position of plan total on the desktop table", () => {
    render(
      <ReceivableRow
        receivable={mkReceivable({
          amount_cents: 16000000,
          total_cents: 48000000,
          position: 1,
        })}
        variant="table"
      />,
    )
    expect(screen.getByText(/1ª de R\$\s*480\.000,00/)).toBeInTheDocument()
  })

  it("shows 2ª ordinal on desktop table", () => {
    render(
      <ReceivableRow
        receivable={mkReceivable({
          amount_cents: 16000000,
          total_cents: 48000000,
          position: 2,
        })}
        variant="table"
      />,
    )
    expect(screen.getByText(/2ª de R\$\s*480\.000,00/)).toBeInTheDocument()
  })

  it("links client and trip and shows plan context on mobile card", () => {
    render(
      <ReceivableRow
        receivable={mkReceivable({
          travelerName: "Maria Mobile",
          tripName: "Jalapão",
          travelerId: "trav-m",
          tripId: "trip-m",
          amount_cents: 16000000,
          total_cents: 48000000,
          position: 2,
        })}
        variant="card"
      />,
    )
    expect(screen.getByRole("link", { name: "Maria Mobile" })).toHaveAttribute(
      "href",
      "/travelers/trav-m",
    )
    expect(screen.getByRole("link", { name: "Jalapão" })).toHaveAttribute(
      "href",
      "/trips/trip-m/submissions?submission=sub-1",
    )
    expect(screen.getByText(/2ª de R\$\s*480\.000,00/)).toBeInTheDocument()
  })
})

describe("ReceivableRow — accessible name for EntityLink", () => {
  it("does not set aria-label when the traveler name is visible (real name)", () => {
    render(
      <ReceivableRow
        receivable={mkReceivable({
          travelerName: "Ana Silva",
          travelerId: "trav-1",
          tripId: "trip-1",
        })}
        variant="table"
      />,
    )
    const link = screen.getByRole("link", { name: "Ana Silva" })
    expect(link).not.toHaveAttribute("aria-label")
    expect(link).toHaveAttribute("title", "Ana Silva")
  })

  it("sets aria-label to the fallback when the traveler name is missing (renders —)", () => {
    const receivable = mkReceivable({ travelerId: "trav-1", tripId: "trip-1" })
    receivable.payment_plans!.travelers!.full_name = null as unknown as string
    render(<ReceivableRow receivable={receivable} variant="table" />)
    const link = screen.getByRole("link", { name: "Viajante não identificado" })
    expect(link).toHaveAttribute("aria-label", "Viajante não identificado")
    expect(link).toHaveAttribute("title", "Viajante não identificado")
  })
})

describe("ReceivableRow — WhatsApp collection trigger visibility", () => {
  it("shows the collect trigger for a pending installment with a phone (table)", () => {
    render(
      <ReceivableRow
        receivable={mkReceivable({ effective_status: "pending", phone: "(11) 99999-9999" })}
        variant="table"
      />,
    )
    expect(screen.getByTestId("collect-on-whatsapp-stub")).toBeInTheDocument()
    expect(screen.getByTestId("mark-as-paid-stub")).toBeInTheDocument()
  })

  it("shows the collect trigger for an overdue installment with a phone (mobile card)", () => {
    render(
      <ReceivableRow
        receivable={mkReceivable({ effective_status: "overdue", phone: "(11) 99999-9999" })}
        variant="card"
      />,
    )
    expect(screen.getByTestId("collect-on-whatsapp-stub")).toBeInTheDocument()
  })

  it("hides the collect trigger when the traveler has no phone", () => {
    render(
      <ReceivableRow
        receivable={mkReceivable({ effective_status: "pending", phone: null })}
        variant="table"
      />,
    )
    expect(screen.queryByTestId("collect-on-whatsapp-stub")).not.toBeInTheDocument()
    expect(screen.getByTestId("mark-as-paid-stub")).toBeInTheDocument()
  })

  it("hides the collect trigger for a paid installment even with a phone", () => {
    render(
      <ReceivableRow
        receivable={mkReceivable({ effective_status: "paid", phone: "(11) 99999-9999" })}
        variant="table"
      />,
    )
    expect(screen.queryByTestId("collect-on-whatsapp-stub")).not.toBeInTheDocument()
    expect(screen.queryByTestId("mark-as-paid-stub")).not.toBeInTheDocument()
  })

  it("hides the collect trigger for a canceled installment even with a phone", () => {
    render(
      <ReceivableRow
        receivable={mkReceivable({ effective_status: "canceled", phone: "(11) 99999-9999" })}
        variant="card"
      />,
    )
    expect(screen.queryByTestId("collect-on-whatsapp-stub")).not.toBeInTheDocument()
    expect(screen.queryByTestId("mark-as-paid-stub")).not.toBeInTheDocument()
  })

  it("keeps the collect trigger and pay action in the same actions cell (status stays separate)", () => {
    const { container } = render(
      <ReceivableRow
        receivable={mkReceivable({ effective_status: "pending", phone: "(11) 99999-9999" })}
        variant="table"
      />,
    )
    const cells = container.querySelectorAll('[role="cell"]')
    expect(cells.length).toBe(6)
    const statusCell = cells[4]!
    const actionCell = cells[5]!
    expect(statusCell.querySelector('[data-testid="collect-on-whatsapp-stub"]')).toBeNull()
    expect(actionCell.querySelector('[data-testid="collect-on-whatsapp-stub"]')).not.toBeNull()
    expect(actionCell.querySelector('[data-testid="mark-as-paid-stub"]')).not.toBeNull()
  })
})
