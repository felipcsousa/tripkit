// @vitest-environment jsdom

import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"

afterEach(() => cleanup())

vi.mock("next/link", () => ({
  default: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}))

import { GroupsTable } from "../groups-table"

const baseTrip = {
  id: "trip-1",
  href: "/trips/trip-1",
  name: "Maragogi",
  destination: "Alagoas",
  departureDate: "2026-07-01",
  returnDate: "2026-07-07",
  status: "draft" as const,
  totalSpots: 20,
  filledSpots: 0,
  interestedCount: 0,
  revenueCents: 0,
}

describe("GroupsTable", () => {
  it("renders an empty state with a 'Criar primeira viagem' link when there are no trips", () => {
    render(<GroupsTable trips={[]} />)
    expect(screen.getByText(/você ainda não tem viagens/i)).toBeInTheDocument()
    const cta = screen.getByRole("link", { name: /criar primeira viagem/i })
    expect(cta).toHaveAttribute("href", "/trips/new")
  })

  it("renders a TripSummary list when there are trips", () => {
    render(
      <GroupsTable
        trips={[baseTrip, { ...baseTrip, id: "trip-2", name: "Fernando de Noronha" }]}
      />,
    )
    expect(screen.getByText("Maragogi")).toBeInTheDocument()
    expect(screen.getByText("Fernando de Noronha")).toBeInTheDocument()
  })
})
