// @vitest-environment jsdom

import { describe, it, expect, vi } from "vitest"

vi.mock("server-only", () => ({}))

vi.mock("next/link", () => ({
  default: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}))

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND")
  },
}))

vi.mock("@/domains/trips/services/trip-groups", () => ({
  getTripGroup: vi.fn(),
}))

vi.mock("@/components/trips/trip-header", () => ({
  TripHeader: ({ trip }: { trip: { id: string; name: string } }) => (
    <div data-testid="trip-header">{trip.name}</div>
  ),
}))

import { render, screen } from "@testing-library/react"
import { getTripGroup } from "@/domains/trips/services/trip-groups"
import TripLayout from "../layout"

describe("TripLayout tab navigation (regression: dogfood bug #10 — tabs must use real routes)", () => {
  it("renders tabs that point to real /trips/[id]/<tab> routes, not ?tab= query params", async () => {
    vi.mocked(getTripGroup).mockResolvedValue({
      id: "trip-123",
      name: "Trip Test",
    } as never)

    const layout = await TripLayout({
      children: <div>child</div>,
      params: Promise.resolve({ tripId: "trip-123" }),
    })
    render(layout)

    const navLinks = screen.getAllByRole("link")
    const hrefs = navLinks.map((a) => a.getAttribute("href"))

    // Resumo tab should be the bare trip route
    expect(hrefs).toContain("/trips/trip-123")

    // The other tabs should be REAL sub-routes, not ?tab= query params
    expect(hrefs).toContain("/trips/trip-123/form")
    expect(hrefs).toContain("/trips/trip-123/submissions")
    expect(hrefs).toContain("/trips/trip-123/settings")

    // Bug #10: ensure no ?tab= query params exist
    const tabQueryLinks = hrefs.filter((h) => h && h.includes("?tab="))
    expect(tabQueryLinks).toEqual([])
  })
})
