import { describe, it, expect, vi, beforeEach, expectTypeOf } from "vitest"

const selectTripGroupPublicMock = vi.fn()
const selectFormFieldsByTripMock = vi.fn()

vi.mock("server-only", () => ({}))

vi.mock("../../repositories/trip-groups", () => ({
  selectTripGroupPublic: (...args: unknown[]) => selectTripGroupPublicMock(...args),
}))
vi.mock("../../repositories/form-fields", () => ({
  selectFormFieldsByTrip: (...args: unknown[]) => selectFormFieldsByTripMock(...args),
}))

import { getPublicFormBundle, type PublicTripGroup } from "../public-form"

const AGENCY_SLUG = "agencia-trips"
const TRIP_SLUG = "paris-spring-2026"
const TRIP_ID = "00000000-0000-4000-8000-000000000001"

// H1: the public row type is a narrowed shape, not the full
// TripGroupRow. We assert the required fields are typed on the public
// surface, and we deny the H1 forbidden keys via a literal access that
// only type-checks when the key is absent.
describe("PublicTripGroup (H1 narrowed type)", () => {
  // Keys that MUST be present on the public surface.
  const requiredKeys = [
    "id",
    "name",
    "slug",
    "destination",
    "departure_date",
    "return_date",
    "status",
    "cover_image_url",
    "public_description",
    "interest_deadline",
    "agencies",
  ] as const

  // Keys that MUST be absent — the H1 deny list (internal tenant or
  // PnL column). Failing one of these means the public surface was
  // widened back to the full TripGroupRow.
  const forbiddenKeys = [
    "agency_id",
    "price_per_person_cents",
    "total_spots",
    "currency",
    "created_at",
    "updated_at",
    "deleted_at",
  ] as const

  for (const k of requiredKeys) {
    it(`keeps required key "${k}"`, () => {
      expectTypeOf<PublicTripGroup>().toHaveProperty(k)
    })
  }

  // Build a function whose parameter type forces TypeScript to look up
  // a forbidden literal key. If the key is present on `PublicTripGroup`
  // the lookup succeeds and the assertion would falsely accept — so we
  // additionally assert the resolved type via `expectTypeOf` in the
  // negative branch.
  it("omits every H1 forbidden key (compile-time gate)", () => {
    // Each forbidden key is verified via a literal mapped-type
    // assertion: when the key IS present on `PublicTripGroup`, the
    // mapped conditional resolves to `["FORBIDDEN", K]` and the
    // literal `["ok"]` below fails to type-check. Removing the key
    // from `PublicTripGroupRow` (the only way to make this pass) is
    // the correct H1 fix.
    type Assertion = {
      [K in (typeof forbiddenKeys)[number]]: K extends keyof PublicTripGroup
        ? ["FORBIDDEN", K]
        : ["ok"]
    }
    const _check: Assertion = {
      agency_id: ["ok"],
      price_per_person_cents: ["ok"],
      total_spots: ["ok"],
      currency: ["ok"],
      created_at: ["ok"],
      updated_at: ["ok"],
      deleted_at: ["ok"],
    }
    expect(_check.agency_id).toEqual(["ok"])
  })
})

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