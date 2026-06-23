// @vitest-environment jsdom

import { describe, it, expect, vi, beforeEach } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"
import type { TripGroupRow } from "@/domains/trips/repositories/trip-groups"

const mocks = vi.hoisted(() => ({
  getCurrentAgencyId: vi.fn(),
  listTripGroups: vi.fn(),
  logout: vi.fn(async (_reason?: string) => {
    throw new Error("NEXT_REDIRECT")
  }),
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`)
  }),
  TripsList: vi.fn(({ initialTrips }: { initialTrips: unknown[] }) => (
    <div data-testid="trips-list">count:{initialTrips.length}</div>
  )),
}))

vi.mock("server-only", () => ({}))

vi.mock("@/domains/_shared/current-agency", () => ({
  getCurrentAgencyId: () => mocks.getCurrentAgencyId(),
}))

vi.mock("@/domains/trips/services/trip-groups", () => ({
  listTripGroups: (agencyId: string) => mocks.listTripGroups(agencyId),
}))

vi.mock("@/domains/_shared/actions", () => ({
  logout: () => mocks.logout(undefined as never),
  logoutWithReason: (reason: "no_agency") => mocks.logout(reason),
}))

vi.mock("next/link", () => ({
  default: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}))

vi.mock("@/views/trips/list/TripsList", () => ({
  TripsList: (props: { initialTrips: unknown[] }) => mocks.TripsList(props),
}))

import TripsPage from "../page"

const baseRow: TripGroupRow = {
  id: "t1",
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

describe("TripsPage", () => {
  beforeEach(() => {
    mocks.getCurrentAgencyId.mockReset()
    mocks.listTripGroups.mockReset()
    mocks.logout.mockReset()
    mocks.redirect.mockReset()
    mocks.TripsList.mockClear()
    mocks.logout.mockReset()
    mocks.logout.mockImplementation(async () => {
      throw new Error("NEXT_REDIRECT")
    })
  })

  it("calls logout with 'no_agency' when the user has no agency", async () => {
    mocks.getCurrentAgencyId.mockResolvedValue(null)

    await expect(TripsPage()).rejects.toThrow("NEXT_REDIRECT")

    expect(mocks.getCurrentAgencyId).toHaveBeenCalledTimes(1)
    expect(mocks.logout).toHaveBeenCalledWith("no_agency")
    expect(mocks.listTripGroups).not.toHaveBeenCalled()
  })

  it("renders TripsList when the user has an agency and trips exist", async () => {
    const trips: TripGroupRow[] = [baseRow, { ...baseRow, id: "t2" }]
    mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
    mocks.listTripGroups.mockResolvedValue(trips)

    const element = await TripsPage()
    const html = renderToStaticMarkup(element)

    expect(mocks.getCurrentAgencyId).toHaveBeenCalledTimes(1)
    expect(mocks.listTripGroups).toHaveBeenCalledWith("agency-1")
    expect(mocks.logout).not.toHaveBeenCalled()
    expect(mocks.TripsList).toHaveBeenCalledTimes(1)
    const listArgs = mocks.TripsList.mock.calls[0]?.[0] as {
      initialTrips: { id: string; href: string }[]
    }
    expect(listArgs.initialTrips).toHaveLength(2)
    expect(listArgs.initialTrips[0]?.id).toBe("t1")
    expect(listArgs.initialTrips[0]?.href).toBe("/trips/t1")
    expect(html).toContain("trips-list")
  })

  it("renders the empty state when the user has an agency but no trips", async () => {
    mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
    mocks.listTripGroups.mockResolvedValue([])

    const element = await TripsPage()
    const html = renderToStaticMarkup(element)

    expect(mocks.listTripGroups).toHaveBeenCalledWith("agency-1")
    expect(mocks.TripsList).not.toHaveBeenCalled()
    const headerMatch = html.match(/<header[\s\S]*?<\/header>/)
    expect(headerMatch).not.toBeNull()
    expect(headerMatch?.[0]).not.toMatch(/href="\/trips\/new"/)
    expect(html).toContain("Nenhuma viagem ainda")
    expect(html).toContain('href="/trips/new"')
  })
})
