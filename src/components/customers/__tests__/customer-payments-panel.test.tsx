// @vitest-environment jsdom

import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"
import { axe } from "vitest-axe"

vi.mock("next/link", () => ({
  default: ({ children, href, ...rest }: { children: React.ReactNode; href: string } & React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))

import { CustomerPaymentsPanel } from "../customer-payments-panel"
import type { CustomerDetail360ViewModel } from "../customer-detail-adapters"

afterEach(() => cleanup())

const baseView: CustomerDetail360ViewModel = {
  customer: {
    id: "11111111-1111-4111-8111-111111111111",
    fullName: "Maria Silva",
    email: "maria@example.com",
    phone: "+55 11 99999-9999",
    agencyId: "a-1",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-06-01T00:00:00.000Z",
    submissionsCount: 1,
    wonCount: 0,
    lifetimeRevenueCents: 0,
    lastActivityAt: null,
    status: "novo",
  },
  stats: {
    submissionsCount: 1,
    wonCount: 0,
    lifetimeRevenueCents: 150000,
    activeInstallmentsCount: 2,
    overdueInstallmentsCount: 1,
    overdueAmountCents: 0,
    unpaidAmountCents: 0,
    lastActivityAt: null,
  },
  recentSubmissions: [],
  upcomingInstallments: [],
  trips: [],
  hasMoreSubmissions: false,
  hasMoreInstallments: false,
}

describe("<CustomerPaymentsPanel />", () => {
  it("renders compact empty message when no installments", () => {
    render(<CustomerPaymentsPanel model={baseView} />)
    expect(screen.getByText(/Nenhuma parcela pendente/i)).toBeInTheDocument()
  })

  it("renders PanelActionLink to /receivables?traveler=<id>", () => {
    render(<CustomerPaymentsPanel model={baseView} />)
    const link = screen.getByRole("link", { name: /ver recebíveis/i })
    expect(link.getAttribute("href")).toBe(
      "/receivables?traveler=11111111-1111-4111-8111-111111111111"
    )
  })

  it("shows destructive chip when overdue count > 0", () => {
    render(
      <CustomerPaymentsPanel
        model={{
          ...baseView,
          upcomingInstallments: [
            {
              id: "00000000-0000-4000-8000-000000000001",
              tripGroupId: "00000000-0000-4000-8000-000000000099",
              tripName: "Noronha",
              paymentPlanId: "00000000-0000-4000-8000-0000000000aa",
              position: 1,
              dueDate: "2026-05-01",
              amountCents: 50000,
              effectiveStatus: "pending",
              currency: "BRL",
              paidAmountCents: null,
              paidAt: null,
            },
          ],
        }}
      />
    )
    expect(screen.getByLabelText(/parcelas em atraso/i)).toBeInTheDocument()
  })

  it("does NOT show destructive chip when overdue count is 0", () => {
    render(
      <CustomerPaymentsPanel
        model={{
          ...baseView,
          stats: { ...baseView.stats, overdueInstallmentsCount: 0 },
          upcomingInstallments: [
            {
              id: "00000000-0000-4000-8000-000000000001",
              tripGroupId: "00000000-0000-4000-8000-000000000099",
              tripName: "Noronha",
              paymentPlanId: "00000000-0000-4000-8000-0000000000aa",
              position: 1,
              dueDate: "2026-07-15",
              amountCents: 50000,
              effectiveStatus: "pending",
              currency: "BRL",
              paidAmountCents: null,
              paidAt: null,
            },
          ],
        }}
      />
    )
    expect(screen.queryByLabelText(/parcelas em atraso/i)).toBeNull()
  })

  it("renders the next installment lead card", () => {
    render(
      <CustomerPaymentsPanel
        model={{
          ...baseView,
          upcomingInstallments: [
            {
              id: "00000000-0000-4000-8000-000000000001",
              tripGroupId: "00000000-0000-4000-8000-000000000099",
              tripName: "Noronha",
              paymentPlanId: "00000000-0000-4000-8000-0000000000aa",
              position: 2,
              dueDate: "2026-07-15",
              amountCents: 50000,
              effectiveStatus: "pending",
              currency: "BRL",
              paidAmountCents: null,
              paidAt: null,
            },
          ],
        }}
      />
    )
    expect(screen.getByText(/próxima parcela/i)).toBeInTheDocument()
    expect(screen.getAllByText(/R\$ 500,00/).length).toBeGreaterThanOrEqual(1)
  })

  it("does NOT render items[0] in the upcoming list when it is already the lead card (M2 dedupe)", () => {
    // Regression for the customer-payments-panel duplicate: the lead
    // card renders items[0] and the list below used to render
    // items.slice(0, 5), which included index 0 — the same installment
    // appeared twice. The fix slices the list from index 1, so the
    // lead card is unique and the remaining rows (if any) appear
    // exactly once.
    render(
      <CustomerPaymentsPanel
        model={{
          ...baseView,
          upcomingInstallments: [
            {
              id: "i-1",
              tripGroupId: "tg-1",
              tripName: "Noronha",
              paymentPlanId: "pp-1",
              position: 1,
              dueDate: "2026-07-01",
              amountCents: 50000,
              effectiveStatus: "pending",
              currency: "BRL",
              paidAmountCents: null,
              paidAt: null,
            },
            {
              id: "i-2",
              tripGroupId: "tg-1",
              tripName: "Noronha",
              paymentPlanId: "pp-1",
              position: 2,
              dueDate: "2026-08-01",
              amountCents: 50000,
              effectiveStatus: "pending",
              currency: "BRL",
              paidAmountCents: null,
              paidAt: null,
            },
          ],
        }}
      />
    )
    // Lead card: heading "Próxima parcela" + R$ 500,00 + due date
    expect(screen.getByText(/próxima parcela/i)).toBeInTheDocument()
    // The list below should NOT include the same installment that the
    // lead card shows (the 2026-07-01 row). It should include only the
    // second installment.
    expect(screen.getAllByText(/01.*jul/i).length).toBe(1)
    expect(screen.getAllByText(/01.*ago/i).length).toBe(1)
  })

  it("has no axe violations (empty state)", async () => {
    const { container } = render(<CustomerPaymentsPanel model={baseView} />)
    expect(await axe(container)).toHaveNoViolations()
  })

  it("renders the 'Em atraso' KPI chip with overdueAmountCents from stats", () => {
    render(
      <CustomerPaymentsPanel
        model={{
          ...baseView,
          stats: {
            ...baseView.stats,
            overdueInstallmentsCount: 2,
            overdueAmountCents: 75000,
          },
        }}
      />
    )
    // The KPI chip label and the formatted currency must both appear.
    expect(screen.getByText("Em atraso")).toBeInTheDocument()
    expect(screen.getAllByText(/R\$ 750,00/).length).toBeGreaterThanOrEqual(1)
  })

  it("the 'Em atraso' KPI renders R$ 0,00 in font-mono when overdueAmountCents is 0 (no placeholder em-dash)", () => {
    const { container } = render(
      <CustomerPaymentsPanel
        model={{
          ...baseView,
          stats: {
            ...baseView.stats,
            overdueInstallmentsCount: 0,
            overdueAmountCents: 0,
          },
        }}
      />,
    )
    // Find the Em atraso KPI value via its label sibling — the KPI
    // chip renders label + value as direct children of a flex-col
    // div, so the value span is the next sibling of the label span.
    const labelEl = Array.from(container.querySelectorAll("span")).find(
      (el) => el.textContent === "Em atraso",
    )
    expect(labelEl).toBeDefined()
    const valueEl = labelEl!.nextElementSibling as HTMLElement | null
    expect(valueEl).not.toBeNull()
    // Intl.NumberFormat emits a non-breaking space (U+00A0) in pt-BR;
    // \s matches both regular space and NBSP.
    expect(valueEl!.textContent ?? "").toMatch(/R\$\s*0,00/)
    expect(valueEl!.className).toContain("font-mono")
  })

  describe("Mono Rule — KPIs and amounts use font-mono", () => {
    it("the 'A receber' KPI value uses font-mono", () => {
      render(
        <CustomerPaymentsPanel
          model={{
            ...baseView,
            stats: {
              ...baseView.stats,
              lifetimeRevenueCents: 0,
              unpaidAmountCents: 120000,
              overdueAmountCents: 0,
              activeInstallmentsCount: 1,
              overdueInstallmentsCount: 0,
            },
          }}
        />,
      )
      const value = screen.getByText("R$ 1.200,00")
      expect(value).toBeInTheDocument()
      expect(value.className).toContain("font-mono")
    })

    it("the 'Recebido' KPI value uses font-mono", () => {
      render(
        <CustomerPaymentsPanel
          model={{
            ...baseView,
            stats: {
              ...baseView.stats,
              lifetimeRevenueCents: 480000,
              unpaidAmountCents: 0,
              overdueAmountCents: 0,
              activeInstallmentsCount: 0,
              overdueInstallmentsCount: 0,
            },
          }}
        />,
      )
      const value = screen.getByText("R$ 4.800,00")
      expect(value).toBeInTheDocument()
      expect(value.className).toContain("font-mono")
    })

    it("the lead-card amount uses font-mono", () => {
      render(
        <CustomerPaymentsPanel
          model={{
            ...baseView,
            upcomingInstallments: [
              {
                id: "00000000-0000-4000-8000-000000000001",
                tripGroupId: "00000000-0000-4000-8000-000000000099",
                tripName: "Noronha",
                paymentPlanId: "00000000-0000-4000-8000-0000000000aa",
                position: 1,
                dueDate: "2026-07-15",
                amountCents: 50000,
                effectiveStatus: "pending",
                currency: "BRL",
                paidAmountCents: null,
                paidAt: null,
              },
            ],
          }}
        />,
      )
      const amount = screen.getByText("R$ 500,00")
      expect(amount).toBeInTheDocument()
      expect(amount.className).toContain("font-mono")
    })

    it("the lead-card due date uses font-mono", () => {
      render(
        <CustomerPaymentsPanel
          model={{
            ...baseView,
            upcomingInstallments: [
              {
                id: "00000000-0000-4000-8000-000000000001",
                tripGroupId: "00000000-0000-4000-8000-000000000099",
                tripName: "Noronha",
                paymentPlanId: "00000000-0000-4000-8000-0000000000aa",
                position: 1,
                dueDate: "2026-07-15",
                amountCents: 50000,
                effectiveStatus: "pending",
                currency: "BRL",
                paidAmountCents: null,
                paidAt: null,
              },
            ],
          }}
        />,
      )
      const due = screen.getByText(/15.*jul/i)
      expect(due).toBeInTheDocument()
      expect(due.className).toContain("font-mono")
    })
  })
})
