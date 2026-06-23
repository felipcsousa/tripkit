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
  TripsList: vi.fn(({ initialTrips }: { initialTrips: unknown[] }) => (
    <div data-testid="trips-list">count:{initialTrips.length}</div>
  )),
  EmptyState: vi.fn(
    ({
      title,
      action,
    }: {
      title: string
      action?: React.ReactNode
    }) => (
      <div data-testid="trips-empty-state">
        <p>{title}</p>
        {action ? <div data-testid="trips-empty-state-action">{action}</div> : null}
      </div>
    )
  ),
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

vi.mock("@/components/ui/empty-state", () => ({
  EmptyState: (props: { title: string; action?: React.ReactNode }) =>
    mocks.EmptyState(props),
}))

import TripsPage from "../page"

const baseRow: TripGroupRow = {
  id: "trip-1",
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

describe("TripsPage — empty header behavior", () => {
  beforeEach(() => {
    mocks.getCurrentAgencyId.mockReset()
    mocks.listTripGroups.mockReset()
    mocks.logout.mockReset()
    mocks.TripsList.mockClear()
    mocks.EmptyState.mockClear()
    mocks.logout.mockImplementation(async () => {
      throw new Error("NEXT_REDIRECT")
    })
  })

  it("omits the PageHeader primary action pointing to /trips/new when the user has no trips", async () => {
    mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
    mocks.listTripGroups.mockResolvedValue([])

    const element = await TripsPage()
    const html = renderToStaticMarkup(element)

    const headerMatch = html.match(/<header[\s\S]*?<\/header>/)
    expect(headerMatch).not.toBeNull()
    expect(headerMatch?.[0]).not.toMatch(/href="\/trips\/new"/)
    const matches = html.match(/href="\/trips\/new"/g) ?? []
    expect(matches).toHaveLength(1)
    expect(mocks.EmptyState).toHaveBeenCalledTimes(1)
    expect(mocks.TripsList).not.toHaveBeenCalled()
  })

  it("renders the EmptyState with the trip-creation CTA inside the action slot", async () => {
    mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
    mocks.listTripGroups.mockResolvedValue([])

    const element = await TripsPage()
    const html = renderToStaticMarkup(element)

    expect(html).toContain("trips-empty-state")
    expect(html).toContain("trips-empty-state-action")
    const actionArgs = mocks.EmptyState.mock.calls[0]?.[0]
    expect(actionArgs).toBeDefined()
    const actionHtml = renderToStaticMarkup(
      <div>{actionArgs?.action as React.ReactNode}</div>
    )
    expect(actionHtml).toContain('href="/trips/new"')
  })

  it("includes a PageHeader primary action pointing to /trips/new when trips exist, and no EmptyState", async () => {
    const trips: TripGroupRow[] = [
      baseRow,
      { ...baseRow, id: "trip-2", name: "Porto Seguro" },
    ]
    mocks.getCurrentAgencyId.mockResolvedValue("agency-1")
    mocks.listTripGroups.mockResolvedValue(trips)

    const element = await TripsPage()
    const html = renderToStaticMarkup(element)

    expect(html).toMatch(/href="\/trips\/new"/)
    expect(mocks.TripsList).toHaveBeenCalledTimes(1)
    const listArgs = mocks.TripsList.mock.calls[0]?.[0] as {
      initialTrips: { id: string; name: string; href: string }[]
    }
    expect(listArgs.initialTrips).toHaveLength(2)
    expect(listArgs.initialTrips[0]?.id).toBe("trip-1")
    expect(listArgs.initialTrips[0]?.href).toBe("/trips/trip-1")
    expect(listArgs.initialTrips[1]?.id).toBe("trip-2")
    expect(mocks.EmptyState).not.toHaveBeenCalled()
    expect(html).not.toContain("trips-empty-state")
  })
})
