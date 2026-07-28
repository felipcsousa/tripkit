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

import { TripSummary } from "../trip-summary"
import {
  toTripSummaryViewFromTripGroupRow,
  toTripSummaryViewFromDashboardTrip,
  toTripSummaryViewsFromTripGroupRows,
  toTripSummaryViewsFromDashboardTrips,
  type TripSummaryView,
} from "../trip-summary-adapters"
import type { TripGroupRow } from "@/domains/trips/repositories/trip-groups"
import type { DashboardTrip } from "@/domains/dashboard"

const baseTripGroupRow: TripGroupRow = {
  id: "trip-uuid-1",
  agency_id: "agency-1",
  name: "Maragogi",
  destination: "Alagoas",
  departure_date: "2026-10-18",
  return_date: "2026-10-21",
  total_spots: 20,
  price_per_person_cents: 250000,
  currency: "BRL",
  status: "capturing",
  slug: "maragogi",
  cover_image_url: null,
  public_description: null,
  interest_deadline: null,
  deleted_at: null,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
}

const baseDashboardTrip: DashboardTrip = {
  id: "trip-uuid-1",
  name: "Maragogi",
  destination: "Alagoas",
  departureDate: "2026-10-18",
  returnDate: "2026-10-21",
  totalSpots: 20,
  filledSpots: 8,
  interestedCount: 12,
  status: "capturing",
  revenue: 2000,
}

const baseView: TripSummaryView = {
  id: "trip-uuid-1",
  href: "/trips/trip-uuid-1",
  name: "Maragogi",
  destination: "Alagoas",
  departureDate: "2026-10-18",
  returnDate: "2026-10-21",
  status: "capturing",
  totalSpots: 20,
  filledSpots: 8,
  interestedCount: 12,
  revenueCents: 200000,
  pricePerPersonCents: 250000,
}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe("TripSummary — variant=dashboard-row", () => {
  it("renders the trip name, status, interested count, filled/total, and revenue", () => {
    render(<TripSummary trip={baseView} variant="dashboard-row" />)

    expect(screen.getByText("Maragogi")).toBeInTheDocument()
    expect(screen.getByText("Captando")).toBeInTheDocument()
    expect(screen.getByText("12")).toBeInTheDocument()
    expect(screen.getByText("8/20")).toBeInTheDocument()
    expect(screen.getByText("R$ 2.000,00")).toBeInTheDocument()
  })

  it("renders the revenue cell with R$ 0,00 when revenueCents is 0", () => {
    const zeroRevenueView: TripSummaryView = { ...baseView, revenueCents: 0 }
    render(<TripSummary trip={zeroRevenueView} variant="dashboard-row" />)

    expect(screen.getByText("R$ 0,00")).toBeInTheDocument()
  })
})

describe("TripSummary — variant=list-row", () => {
  it("renders the trip name, destination, dates, status, total spots, and per-person price", () => {
    render(<TripSummary trip={baseView} variant="list-row" />)

    expect(screen.getByText("Maragogi")).toBeInTheDocument()
    expect(screen.getByText("Alagoas")).toBeInTheDocument()
    expect(screen.getByText("Captando")).toBeInTheDocument()
    expect(screen.getByText("20")).toBeInTheDocument()
    expect(screen.getByText("R$ 2.500,00")).toBeInTheDocument()
  })

  it("renders an em-dash in the per-person price cell when pricePerPersonCents is undefined", () => {
    const viewWithoutPrice: TripSummaryView = { ...baseView, pricePerPersonCents: undefined }
    render(<TripSummary trip={viewWithoutPrice} variant="list-row" />)

    expect(screen.getByText("—")).toBeInTheDocument()
    expect(screen.queryByText(/R\$/)).not.toBeInTheDocument()
  })
})

describe("TripSummary — variant=mobile-card", () => {
  it("renders the trip name, status, destination, and dates", () => {
    render(<TripSummary trip={baseView} variant="mobile-card" />)

    expect(screen.getByText("Maragogi")).toBeInTheDocument()
    expect(screen.getByText("Captando")).toBeInTheDocument()
    expect(screen.getByText("Alagoas")).toBeInTheDocument()
  })

  it("uses href override and statusSlot when provided (Customer 360 composition)", () => {
    render(
      <TripSummary
        trip={baseView}
        variant="mobile-card"
        href="/trips/trip-uuid-1/submissions?submission=sub-1"
        statusSlot={<span data-testid="custom-status">Ganho</span>}
        data-testid="customer-trip-row"
      />,
    )
    const row = screen.getByTestId("customer-trip-row")
    expect(row).toHaveAttribute(
      "href",
      "/trips/trip-uuid-1/submissions?submission=sub-1",
    )
    expect(screen.getByTestId("custom-status")).toHaveTextContent("Ganho")
    // Default trip-group status is replaced, not doubled.
    expect(screen.queryByText("Captando")).not.toBeInTheDocument()
  })
})

describe("TripSummary — mono rule (design.md §3)", () => {
  it("wraps dashboard-row value spans in a font-mono tabular-nums element", () => {
    render(<TripSummary trip={baseView} variant="dashboard-row" />)
    const values = screen.getAllByTestId("trip-summary-value")
    expect(values).toHaveLength(3)
    for (const value of values) {
      expect(value.className).toContain("font-mono")
      expect(value.className).toContain("tabular-nums")
    }
  })

  it("renders the dashboard-row interested count inside a trip-summary-value", () => {
    render(<TripSummary trip={baseView} variant="dashboard-row" />)
    const count = screen.getByText("12")
    const wrapper = count.closest("[data-testid='trip-summary-value']")
    expect(wrapper).not.toBeNull()
    expect(wrapper!.className).toContain("font-mono")
    expect(wrapper!.className).toContain("tabular-nums")
  })

  it("renders the dashboard-row filled/total inside a trip-summary-value", () => {
    render(<TripSummary trip={baseView} variant="dashboard-row" />)
    const ratio = screen.getByText("8/20")
    const wrapper = ratio.closest("[data-testid='trip-summary-value']")
    expect(wrapper).not.toBeNull()
    expect(wrapper!.className).toContain("font-mono")
    expect(wrapper!.className).toContain("tabular-nums")
  })

  it("renders the dashboard-row revenue inside a trip-summary-value", () => {
    render(<TripSummary trip={baseView} variant="dashboard-row" />)
    const revenue = screen.getByText("R$ 2.000,00")
    const wrapper = revenue.closest("[data-testid='trip-summary-value']")
    expect(wrapper).not.toBeNull()
    expect(wrapper!.className).toContain("font-mono")
    expect(wrapper!.className).toContain("tabular-nums")
  })

  it("wraps list-row value cells in a font-mono tabular-nums element", () => {
    render(<TripSummary trip={baseView} variant="list-row" />)
    const values = screen.getAllByTestId("trip-summary-value")
    expect(values).toHaveLength(2)
    for (const value of values) {
      expect(value.className).toContain("font-mono")
      expect(value.className).toContain("tabular-nums")
    }
  })

  it("renders the list-row total spots and price inside a trip-summary-value", () => {
    render(<TripSummary trip={baseView} variant="list-row" />)
    const total = screen.getByText("20")
    const totalWrapper = total.closest("[data-testid='trip-summary-value']")
    expect(totalWrapper).not.toBeNull()
    expect(totalWrapper!.className).toContain("font-mono")
    expect(totalWrapper!.className).toContain("tabular-nums")

    const price = screen.getByText("R$ 2.500,00")
    const priceWrapper = price.closest("[data-testid='trip-summary-value']")
    expect(priceWrapper).not.toBeNull()
    expect(priceWrapper!.className).toContain("font-mono")
    expect(priceWrapper!.className).toContain("tabular-nums")
  })

  it("wraps mobile-card formatted dates in a font-mono tabular-nums element", () => {
    render(<TripSummary trip={baseView} variant="mobile-card" />)
    const departure = screen.getByText("18 out")
    const returnDate = screen.getByText("21 out")
    expect(departure).toBeInTheDocument()
    expect(returnDate).toBeInTheDocument()
    for (const dateSpan of [departure, returnDate]) {
      const wrapper = dateSpan.closest("[class*='font-mono']")
      expect(wrapper).not.toBeNull()
      expect(wrapper!.className).toContain("tabular-nums")
    }
  })

  it("wraps the dashboard-row date-range text in a font-mono tabular-nums element", () => {
    render(<TripSummary trip={baseView} variant="dashboard-row" />)
    const dateRange = screen.getByText(/18.21 out/)
    const wrapper = dateRange.closest("[class*='font-mono']")
    expect(wrapper).not.toBeNull()
    expect(wrapper!.className).toContain("tabular-nums")
  })

  it("wraps the dashboard-row 'vagas' count inside a font-mono tabular-nums element", () => {
    render(<TripSummary trip={baseView} variant="dashboard-row" />)
    const total = screen.getByText("20")
    const vagasSpan = total.closest("[class*='font-mono']")
    expect(vagasSpan).not.toBeNull()
    expect(vagasSpan!.className).toContain("tabular-nums")
  })

  it("wraps the dashboard-row occupied percentage inside a font-mono tabular-nums element", () => {
    render(<TripSummary trip={baseView} variant="dashboard-row" />)
    const percent = screen.getByText(/40%/)
    const wrapper = percent.closest("[class*='font-mono']")
    expect(wrapper).not.toBeNull()
    expect(wrapper!.className).toContain("tabular-nums")
  })

  it("wraps the list-row formatted dates in a font-mono tabular-nums element", () => {
    render(<TripSummary trip={baseView} variant="list-row" />)
    const departure = screen.getByText("18 out")
    const returnDate = screen.getByText("21 out")
    expect(departure).toBeInTheDocument()
    expect(returnDate).toBeInTheDocument()
    for (const dateSpan of [departure, returnDate]) {
      const wrapper = dateSpan.closest("[class*='font-mono']")
      expect(wrapper).not.toBeNull()
      expect(wrapper!.className).toContain("tabular-nums")
    }
  })
})

describe("TripSummary — common anchors", () => {
  it("wraps every variant in a Link (anchor) with href from the view", () => {
    const { rerender } = render(<TripSummary trip={baseView} variant="dashboard-row" />)
    expect(screen.getByRole("link", { name: /Maragogi/i }).getAttribute("href")).toBe(
      "/trips/trip-uuid-1"
    )

    rerender(<TripSummary trip={baseView} variant="list-row" />)
    expect(screen.getByRole("link", { name: /Maragogi/i }).getAttribute("href")).toBe(
      "/trips/trip-uuid-1"
    )

    rerender(<TripSummary trip={baseView} variant="mobile-card" />)
    expect(screen.getByRole("link", { name: /Maragogi/i }).getAttribute("href")).toBe(
      "/trips/trip-uuid-1"
    )
  })

  it("applies focus-visible ring class to every variant", () => {
    const { rerender } = render(<TripSummary trip={baseView} variant="dashboard-row" />)
    expect(screen.getByRole("link", { name: /Maragogi/i })).toHaveClass("focus-visible:ring-2")

    rerender(<TripSummary trip={baseView} variant="list-row" />)
    expect(screen.getByRole("link", { name: /Maragogi/i })).toHaveClass("focus-visible:ring-2")

    rerender(<TripSummary trip={baseView} variant="mobile-card" />)
    expect(screen.getByRole("link", { name: /Maragogi/i })).toHaveClass("focus-visible:ring-2")
  })
})

describe("TripSummary adapters", () => {
  it("toTripSummaryViewFromTripGroupRow maps snake_case fields and leaves rollup fields null", () => {
    expect(toTripSummaryViewFromTripGroupRow(baseTripGroupRow)).toEqual({
      id: "trip-uuid-1",
      href: "/trips/trip-uuid-1",
      name: "Maragogi",
      destination: "Alagoas",
      departureDate: "2026-10-18",
      returnDate: "2026-10-21",
      status: "capturing",
      totalSpots: 20,
      filledSpots: null,
      interestedCount: null,
      revenueCents: null,
      pricePerPersonCents: 250000,
    })
  })

  it("toTripSummaryViewFromDashboardTrip maps camelCase fields and converts revenue reais to cents", () => {
    expect(toTripSummaryViewFromDashboardTrip(baseDashboardTrip)).toEqual({
      id: "trip-uuid-1",
      href: "/trips/trip-uuid-1",
      name: "Maragogi",
      destination: "Alagoas",
      departureDate: "2026-10-18",
      returnDate: "2026-10-21",
      status: "capturing",
      totalSpots: 20,
      filledSpots: 8,
      interestedCount: 12,
      revenueCents: 200000,
      pricePerPersonCents: undefined,
    })
  })

  it("toTripSummaryViewFromDashboardTrip rounds fractional revenue to the nearest cent", () => {
    const fractional: DashboardTrip = { ...baseDashboardTrip, revenue: 12.345 }
    expect(toTripSummaryViewFromDashboardTrip(fractional).revenueCents).toBe(1235)
  })

  it("toTripSummaryViewsFromTripGroupRows maps an array", () => {
    const rows: TripGroupRow[] = [
      baseTripGroupRow,
      { ...baseTripGroupRow, id: "trip-uuid-2", name: "Porto Seguro" },
    ]
    const views = toTripSummaryViewsFromTripGroupRows(rows)
    expect(views).toHaveLength(2)
    expect(views[0]?.id).toBe("trip-uuid-1")
    expect(views[1]?.id).toBe("trip-uuid-2")
  })

  it("toTripSummaryViewsFromDashboardTrips maps an array", () => {
    const rows: DashboardTrip[] = [
      baseDashboardTrip,
      { ...baseDashboardTrip, id: "trip-uuid-2", name: "Porto Seguro" },
    ]
    const views = toTripSummaryViewsFromDashboardTrips(rows)
    expect(views).toHaveLength(2)
    expect(views[0]?.id).toBe("trip-uuid-1")
    expect(views[1]?.id).toBe("trip-uuid-2")
  })
})
