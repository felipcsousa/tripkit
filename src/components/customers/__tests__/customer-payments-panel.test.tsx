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
  wonWithoutPlan: null,
  followUp: null,
  nextAction: null,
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

  it("shows terracota overdue chip when overdue count > 0", () => {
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
    const chip = screen.getByLabelText(/parcelas em atraso/i)
    expect(chip).toBeInTheDocument()
    expect(chip.className).toContain("border-accent-terracota-line")
    expect(chip.className).toContain("bg-accent-terracota-soft")
    expect(chip.className).toContain("text-accent-terracota")
    expect(chip.className).not.toMatch(/(?:bg|text)-destructive/)
  })

  it("does NOT show terracota overdue chip when overdue count is 0", () => {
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
    expect(screen.queryByText(/parcela em atraso/i)).toBeNull()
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

  it("renders an overdue row with a terracota Atrasada chip", () => {
    render(
      <CustomerPaymentsPanel
        model={{
          ...baseView,
          upcomingInstallments: [
            {
              id: "i-pending",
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
              id: "i-overdue",
              tripGroupId: "tg-1",
              tripName: "Noronha",
              paymentPlanId: "pp-1",
              position: 2,
              dueDate: "2026-06-01",
              amountCents: 75000,
              effectiveStatus: "overdue",
              currency: "BRL",
              paidAmountCents: null,
              paidAt: null,
            },
          ],
        }}
      />
    )

    const label = screen.getByText("Atrasada")
    expect(label).toBeInTheDocument()
    expect(label.className).toContain("border-accent-terracota-line")
    expect(label.className).toContain("bg-accent-terracota-soft")
    expect(label.className).toContain("text-accent-terracota")
    expect(label.className).not.toMatch(/(?:bg|text)-destructive/)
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

  describe("collect next action", () => {
    // The 3 KPI chips + the terracota "N em atraso" badge are hidden because
    // the callout already owns that signal; the list and receivables link stay visible.
    const overdueView: CustomerDetail360ViewModel = {
      ...baseView,
      nextAction: {
        kind: "collect",
        label: "Cobrar R$ 750,00",
        href: "/receivables?traveler=11111111-1111-4111-8111-111111111111",
        headline: "2 parcelas em atraso",
        body: "Entre em contato para regularizar o pagamento.",
        callout: true,
      },
      stats: {
        ...baseView.stats,
        overdueInstallmentsCount: 2,
        overdueAmountCents: 75000,
        unpaidAmountCents: 175000,
        lifetimeRevenueCents: 480000,
      },
      upcomingInstallments: [
        {
          id: "00000000-0000-4000-8000-000000000001",
          tripGroupId: "00000000-0000-4000-8000-000000000099",
          tripName: "Noronha",
          paymentPlanId: "00000000-0000-4000-8000-0000000000aa",
          position: 1,
          dueDate: "2026-06-01",
          amountCents: 75000,
          effectiveStatus: "overdue",
          currency: "BRL",
          paidAmountCents: null,
          paidAt: null,
        },
        {
          id: "00000000-0000-4000-8000-000000000002",
          tripGroupId: "00000000-0000-4000-8000-000000000099",
          tripName: "Noronha",
          paymentPlanId: "00000000-0000-4000-8000-0000000000aa",
          position: 2,
          dueDate: "2026-07-15",
          amountCents: 100000,
          effectiveStatus: "pending",
          currency: "BRL",
          paidAmountCents: null,
          paidAt: null,
        },
      ],
    }

    it("does not render the 3 KPI row (A receber / Em atraso / Recebido)", () => {
      render(<CustomerPaymentsPanel model={overdueView} />)
      // The KPI group's accessible label must be absent — not just
      // visually hidden — so screen readers don't get a redundant
      // summary competing with the callout.
      expect(
        screen.queryByRole("group", { name: /Indicadores financeiros/i }),
      ).toBeNull()
      expect(screen.queryByText("A receber")).toBeNull()
      expect(screen.queryByText("Em atraso")).toBeNull()
      expect(screen.queryByText("Recebido")).toBeNull()
    })
    it("does not render the overdue count badge", () => {
      render(<CustomerPaymentsPanel model={overdueView} />)
      expect(screen.queryByLabelText(/parcelas em atraso/i)).toBeNull()
    })

    it("still renders the panel header, the next installment card, and the receivables link", () => {
      render(<CustomerPaymentsPanel model={overdueView} />)
      // Header (counter + title)
      expect(screen.getByText(/2 parcelas/)).toBeInTheDocument()
      // Receivables link stays — it's the deep link from the callout CTA
      expect(screen.getByRole("link", { name: /ver recebíveis/i })).toBeInTheDocument()
      expect(screen.getByText(/parcela em atraso/i)).toBeInTheDocument()
      expect(screen.queryByText(/próxima parcela/i)).toBeNull()
      expect(screen.getByText(/venceu em.*01 jun/i)).toBeInTheDocument()
      expect(screen.getAllByText(/R\$ 750,00/).length).toBeGreaterThanOrEqual(1)
    })

    it("renders the KPI row for non-collect next actions", () => {
      render(
        <CustomerPaymentsPanel
          model={{
            ...overdueView,
            nextAction: {
              kind: "create_plan",
              label: "Criar plano de pagamento",
              href: "/trips/trip-1/submissions?submission=sub-1",
              headline: "Venda confirmada sem plano de pagamento",
              body: "Crie o plano para acompanhar os próximos recebimentos.",
              callout: false,
            },
          }}
        />,
      )
      expect(
        screen.getByRole("group", { name: /Indicadores financeiros/i }),
      ).toBeInTheDocument()
      expect(screen.getByText("A receber")).toBeInTheDocument()
      expect(screen.getByText("Em atraso")).toBeInTheDocument()
      expect(screen.getByText("Recebido")).toBeInTheDocument()
      expect(screen.getByLabelText(/parcelas em atraso/i)).toBeInTheDocument()
    })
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
