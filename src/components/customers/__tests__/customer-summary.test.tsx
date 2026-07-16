// @vitest-environment jsdom

import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"

vi.mock("next/link", () => ({
  default: ({ children, href, ...rest }: { children: React.ReactNode; href: string } & React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))

import { CustomerSummary } from "../customer-summary"
import { toCustomerListViewFromCustomerView } from "../customer-summary-adapters"
import type { CustomerView } from "@/domains/travelers"

afterEach(() => cleanup())

const base: CustomerView = {
  id: "11111111-1111-4111-8111-111111111111",
  fullName: "Maria Silva",
  email: "maria@example.com",
  phone: "+55 11 99999-9999",
  agencyId: "a-1",
  createdAt: "2026-06-01T00:00:00.000Z",
  updatedAt: "2026-06-10T00:00:00.000Z",
  submissionsCount: 3,
  wonCount: 1,
  lifetimeRevenueCents: 150_000,
  lastActivityAt: "2026-06-10T00:00:00.000Z",
  status: "recorrente" as const,
}

describe("<CustomerSummary />", () => {
  it("renders list-row with name, email, and counts", () => {
    render(
      <CustomerSummary
        customer={toCustomerListViewFromCustomerView(base)}
        variant="list-row"
      />,
    )
    expect(screen.getByText("Maria Silva")).toBeInTheDocument()
    expect(screen.getByText("maria@example.com")).toBeInTheDocument()
    expect(screen.getByText("3")).toBeInTheDocument()
  })

  it("renders mobile-card with name as accessible label", () => {
    render(
      <CustomerSummary
        customer={toCustomerListViewFromCustomerView(base)}
        variant="mobile-card"
      />,
    )
    expect(screen.getByLabelText("Maria Silva")).toBeInTheDocument()
    // Truth-in-labeling: mobile card counts submitted *records*
    // (trip_submissions rows), not confirmed travel. Use "inscrições" +
    // "última atividade em" so the number reads as a count of records.
    expect(screen.getByText(/3 inscrições · última atividade em/)).toBeInTheDocument()
  })

  it("uses singular '1 inscrição · última atividade em' when submissionsCount === 1", () => {
    render(
      <CustomerSummary
        customer={toCustomerListViewFromCustomerView({ ...base, submissionsCount: 1 })}
        variant="mobile-card"
      />,
    )
    expect(screen.getByText(/^1 inscrição · última atividade em/)).toBeInTheDocument()
    expect(screen.queryByText(/1 inscrições/)).not.toBeInTheDocument()
  })

  it("renders '—' when lastActivityAt is null", () => {
    render(
      <CustomerSummary
        customer={toCustomerListViewFromCustomerView({ ...base, lastActivityAt: null })}
        variant="list-row"
      />,
    )
    expect(screen.getByText("—")).toBeInTheDocument()
  })

  it("renders a status badge", () => {
    render(
      <CustomerSummary
        customer={toCustomerListViewFromCustomerView(base)}
        variant="list-row"
      />,
    )
    // Base view has wonCount=1, lifetimeRevenueCents=150_000 (below VIP threshold),
    // createdAt is older than 30 days, so status is 'recorrente'.
    expect(screen.getAllByText("Recorrente").length).toBeGreaterThan(0)
  })

  it("list-row formats the lastActivityAt date when present (formatDate branch)", () => {
    render(
      <CustomerSummary
        customer={toCustomerListViewFromCustomerView(base)}
        variant="list-row"
      />,
    )
    // Base has lastActivityAt="2026-06-10T00:00:00.000Z" — the date format
    // helper should produce a localized BR date, NOT the em-dash fallback.
    expect(screen.queryByText("—")).not.toBeInTheDocument()
    // formatDate("2026-06-10") renders "10 jun" in pt-BR (canonical
    // chrome format: zero-padded day + short month, no "de", no period).
    // Assert the day + month fragments are both present, so the
    // assertion fails loudly if formatDate is ever swapped for an
    // ISO-only renderer.
    expect(screen.getByText(/10.*jun/i)).toBeInTheDocument()
  })

  it("mobile-card formats the lastActivityAt date when present", () => {
    render(
      <CustomerSummary
        customer={toCustomerListViewFromCustomerView(base)}
        variant="mobile-card"
      />,
    )
    expect(screen.queryByText(/última atividade em —/)).not.toBeInTheDocument()
  })

  it("mobile-card never presents bare 'viagens · última em' copy", () => {
    // Spec: list/detail must not show submissionsCount as bare "Viagens".
    render(
      <CustomerSummary
        customer={toCustomerListViewFromCustomerView(base)}
        variant="mobile-card"
      />,
    )
    expect(screen.queryByText(/viagens · última em/)).not.toBeInTheDocument()
  })

  it("mobile-card uses 'inscrições' (submission records), not 'interesses' (trip groups)", () => {
    // Spec vocabulary alignment: mobile card counts *submitted records*,
    // so the noun must be "inscrição/inscrições". "Interesse/interesses"
    // is reserved for unique trip groups on the 360 panel.
    render(
      <CustomerSummary
        customer={toCustomerListViewFromCustomerView(base)}
        variant="mobile-card"
      />,
    )
    expect(screen.queryByText(/\d+\s+interesse(s)?\s+·/)).not.toBeInTheDocument()
    expect(screen.getByText(/3 inscrições · última atividade em/)).toBeInTheDocument()
  })

  describe("Mono Rule — list-row numerics use font-mono", () => {
    it("the list-row submissions count cell uses font-mono", () => {
      render(
        <CustomerSummary
          customer={toCustomerListViewFromCustomerView(base)}
          variant="list-row"
        />,
      )
      const count = screen.getByText("3")
      expect(count).toBeInTheDocument()
      expect(count.className).toContain("font-mono")
    })

    it("the list-row 'Última atividade' date cell uses font-mono", () => {
      render(
        <CustomerSummary
          customer={toCustomerListViewFromCustomerView(base)}
          variant="list-row"
        />,
      )
      const date = screen.getByText(/10.*jun/i)
      expect(date).toBeInTheDocument()
      expect(date.className).toContain("font-mono")
    })
  })
})
