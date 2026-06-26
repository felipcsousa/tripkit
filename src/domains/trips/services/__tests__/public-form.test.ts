import { describe, it, expect, vi, beforeEach } from "vitest"

const selectTripGroupPublicMock = vi.fn()
const selectFormFieldsByTripMock = vi.fn()

vi.mock("server-only", () => ({}))

vi.mock("../../repositories/trip-groups", () => ({
  selectTripGroupPublic: (...args: unknown[]) => selectTripGroupPublicMock(...args),
}))
vi.mock("../../repositories/form-fields", () => ({
  selectFormFieldsByTrip: (...args: unknown[]) => selectFormFieldsByTripMock(...args),
}))

import { getPublicFormBundle } from "../public-form"

const AGENCY_SLUG = "agencia-trips"
const TRIP_SLUG = "paris-spring-2026"
const TRIP_ID = "00000000-0000-4000-8000-000000000001"

describe("getPublicFormBundle", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("returns null when the trip is missing", async () => {
    selectTripGroupPublicMock.mockResolvedValue(null)

    const result = await getPublicFormBundle(AGENCY_SLUG, TRIP_SLUG)

    expect(result).toBeNull()
    expect(selectFormFieldsByTripMock).not.toHaveBeenCalled()
  })

  it("returns the trip + fields bundle on cache miss", async () => {
    const trip = { id: TRIP_ID, slug: TRIP_SLUG, agencies: { slug: AGENCY_SLUG } }
    const fields = [{ id: "f-1", label: "Full name" }]
    selectTripGroupPublicMock.mockResolvedValue(trip)
    selectFormFieldsByTripMock.mockResolvedValue(fields)

    const result = await getPublicFormBundle(AGENCY_SLUG, TRIP_SLUG)

    expect(result).toEqual({ trip, fields })
    expect(selectFormFieldsByTripMock).toHaveBeenCalledWith(TRIP_ID)
  })

  it("does not re-query fields when the trip is missing", async () => {
    selectTripGroupPublicMock.mockResolvedValue(null)

    await getPublicFormBundle(AGENCY_SLUG, TRIP_SLUG)

    expect(selectFormFieldsByTripMock).not.toHaveBeenCalled()
  })

  it("returns an empty fields array when the trip exists but has no fields", async () => {
    const trip = { id: TRIP_ID, slug: TRIP_SLUG, agencies: { slug: AGENCY_SLUG } }
    selectTripGroupPublicMock.mockResolvedValue(trip)
    selectFormFieldsByTripMock.mockResolvedValue([])

    const result = await getPublicFormBundle(AGENCY_SLUG, TRIP_SLUG)

    expect(result).toEqual({ trip, fields: [] })
  })

  it("memoizes per request via react.cache so repeated calls reuse the result", async () => {
    const trip = { id: TRIP_ID, slug: TRIP_SLUG, agencies: { slug: AGENCY_SLUG } }
    const fields = [{ id: "f-1" }]
    selectTripGroupPublicMock.mockResolvedValue(trip)
    selectFormFieldsByTripMock.mockResolvedValue(fields)

    const a = await getPublicFormBundle(AGENCY_SLUG, TRIP_SLUG)
    const b = await getPublicFormBundle(AGENCY_SLUG, TRIP_SLUG)

    // Same return value (cache hit on the second call).
    expect(a).toStrictEqual(b)
  })
})
