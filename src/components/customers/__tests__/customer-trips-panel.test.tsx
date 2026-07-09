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

import { CustomerTripsPanel } from "../customer-trips-panel"
import type { CustomerDetail360ViewModel, CustomerDetailTripView } from "../customer-detail-adapters"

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
    lifetimeRevenueCents: 0,
    activeInstallmentsCount: 0,
    overdueInstallmentsCount: 0,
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

const tripFixture = (overrides: Partial<CustomerDetailTripView> = {}): CustomerDetailTripView => ({
  id: "00000000-0000-4000-8000-000000000001",
  href: "/trips/00000000-0000-4000-8000-000000000001",
  name: "Fernando de Noronha",
  destination: "PE",
  departureDate: "2026-10-01",
  returnDate: "2026-10-10",
  status: "capturing",
  totalSpots: 20,
  filledSpots: 0,
  interestedCount: 0,
  revenueCents: 0,
  ...overrides,
})

describe("<CustomerTripsPanel />", () => {
  it("renders the singular counter when 1 trip", () => {
    render(<CustomerTripsPanel model={{ ...baseView, trips: [tripFixture()] }} />)
    expect(screen.getByText(/1 viagem\b/)).toBeInTheDocument()
  })

  it("renders only one TripSummary per trip (no md:hidden duplicate)", () => {
    render(<CustomerTripsPanel model={{ ...baseView, trips: [tripFixture()] }} />)
    expect(screen.getAllByText("Fernando de Noronha")).toHaveLength(1)
  })

  it("renders the plural counter when 0 trips", () => {
    render(<CustomerTripsPanel model={{ ...baseView, trips: [] }} />)
    expect(screen.getByText(/0 viagens/)).toBeInTheDocument()
  })

  it("renders the plural counter when 3 trips", () => {
    render(
      <CustomerTripsPanel
        model={{
          ...baseView,
          trips: [
            tripFixture({ id: "00000000-0000-4000-8000-000000000001", name: "Trip 1" }),
            tripFixture({ id: "00000000-0000-4000-8000-000000000002", name: "Trip 2" }),
            tripFixture({ id: "00000000-0000-4000-8000-000000000003", name: "Trip 3" }),
          ],
        }}
      />
    )
    expect(screen.getByText(/3 viagens/)).toBeInTheDocument()
  })

  it("renders EmptyState when no trips", () => {
    render(<CustomerTripsPanel model={{ ...baseView, trips: [] }} />)
    expect(screen.getByText(/Nenhuma viagem ainda/i)).toBeInTheDocument()
  })

  it("counter is rendered in the panel header", () => {
    render(<CustomerTripsPanel model={{ ...baseView, trips: [] }} />)
    expect(screen.getByTestId("panel-counter")).toBeInTheDocument()
  })

  it("has no axe violations (empty state)", async () => {
    const { container } = render(<CustomerTripsPanel model={{ ...baseView, trips: [] }} />)
    expect(await axe(container)).toHaveNoViolations()
  })

  describe("empty state — no nested dashed-border card", () => {
    it("empty trips state does not render a nested dashed-border card", () => {
      const { container } = render(
        <CustomerTripsPanel model={{ ...baseView, trips: [] }} />,
      )
      expect(container.querySelector(".border-dashed")).toBeNull()
    })
  })
})
