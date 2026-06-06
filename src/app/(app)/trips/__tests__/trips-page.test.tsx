// @vitest-environment jsdom

import { describe, it, expect, vi, beforeEach } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"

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
  TripsEmptyState: vi.fn(() => <div data-testid="trips-empty-state">empty</div>),
}))

vi.mock("server-only", () => ({}))

vi.mock("@/domains/_shared/current-agency", () => ({
  getCurrentAgencyId: () => mocks.getCurrentAgencyId(),
}))

vi.mock("@/domains/trips/services/trip-groups", () => ({
  listTripGroups: (agencyId: string) => mocks.listTripGroups(agencyId),
}))

vi.mock("@/app/(app)/actions", () => ({
  logout: () => mocks.logout(),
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

vi.mock("@/components/trips/empty-state", () => ({
  TripsEmptyState: () => mocks.TripsEmptyState(),
}))

import TripsPage from "../page"

describe("TripsPage", () => {
  beforeEach(() => {
    mocks.getCurrentAgencyId.mockReset()
    mocks.listTripGroups.mockReset()
    mocks.logout.mockReset()
    mocks.redirect.mockReset()
    mocks.TripsList.mockClear()
    mocks.TripsEmptyState.mockClear()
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
    const trips = [{ id: "t1" }, { id: "t2" }]
    mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
    mocks.listTripGroups.mockResolvedValue(trips)

    const element = await TripsPage()
    const html = renderToStaticMarkup(element)

    expect(mocks.getCurrentAgencyId).toHaveBeenCalledTimes(1)
    expect(mocks.listTripGroups).toHaveBeenCalledWith("agency-1")
    expect(mocks.logout).not.toHaveBeenCalled()
    expect(mocks.TripsList).toHaveBeenCalledWith({ initialTrips: trips })
    expect(mocks.TripsEmptyState).not.toHaveBeenCalled()
    expect(html).toContain("trips-list")
  })

  it("renders TripsEmptyState when the user has an agency but no trips", async () => {
    mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
    mocks.listTripGroups.mockResolvedValue([])

    const element = await TripsPage()
    const html = renderToStaticMarkup(element)

    expect(mocks.listTripGroups).toHaveBeenCalledWith("agency-1")
    expect(mocks.TripsList).not.toHaveBeenCalled()
    expect(mocks.TripsEmptyState).toHaveBeenCalled()
    expect(html).toContain("trips-empty-state")
  })
})
