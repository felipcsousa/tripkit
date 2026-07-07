import { describe, it, expect, vi, beforeEach } from "vitest"
import { tripGroupStatusLabel } from "../../schemas/trip-group"

const {
  insertTripGroupMock,
  selectTripGroupByIdMock,
  selectTripGroupsByAgencyMock,
  selectTripGroupWithAgencyByIdMock,
  softDeleteTripGroupMock,
  updateTripGroupMock,
  revalidatePathMock,
} = vi.hoisted(() => ({
  insertTripGroupMock: vi.fn(),
  selectTripGroupByIdMock: vi.fn(),
  selectTripGroupsByAgencyMock: vi.fn(),
  selectTripGroupWithAgencyByIdMock: vi.fn(),
  softDeleteTripGroupMock: vi.fn(),
  updateTripGroupMock: vi.fn(),
  revalidatePathMock: vi.fn(),
}))

vi.mock("server-only", () => ({}))
vi.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => revalidatePathMock(...args),
}))
vi.mock("../../repositories/trip-groups", () => ({
  insertTripGroup: (...args: unknown[]) => insertTripGroupMock(...args),
  selectTripGroupById: (...args: unknown[]) => selectTripGroupByIdMock(...args),
  selectTripGroupsByAgency: (...args: unknown[]) => selectTripGroupsByAgencyMock(...args),
  selectTripGroupWithAgencyById: (...args: unknown[]) => selectTripGroupWithAgencyByIdMock(...args),
  softDeleteTripGroup: (...args: unknown[]) => softDeleteTripGroupMock(...args),
  updateTripGroup: (...args: unknown[]) => updateTripGroupMock(...args),
}))

import {
  createTripGroupDraft,
  getTripGroup,
  getTripGroupForAgency,
  listTripGroups,
  publishTripGroup,
  closeTripGroup,
  reopenTripGroup,
  unpublishTripGroup,
  softDeleteTrip,
  updateTripGroupSettings,
} from "../trip-groups"

const AGENCY_ID = "agency-1"
const TRIP_ID = "00000000-0000-4000-8000-000000000001"
const OTHER_AGENCY_ID = "agency-2"

const validCreateInput = {
  agencyId: AGENCY_ID,
  name: "Paris Spring",
  destination: "Paris, France",
  departureDate: new Date("2026-06-01"),
  returnDate: new Date("2026-06-10"),
  totalSpots: 20,
  pricePerPersonCents: 250_000,
}

describe("tripGroupStatusLabel", () => {
  it("returns Portuguese label for each status", () => {
    expect(tripGroupStatusLabel("draft")).toBe("Rascunho")
    expect(tripGroupStatusLabel("capturing")).toBe("Captando")
    expect(tripGroupStatusLabel("negotiating")).toBe("Em negociação")
    expect(tripGroupStatusLabel("attention")).toBe("Atenção")
    expect(tripGroupStatusLabel("confirmed")).toBe("Confirmada")
    expect(tripGroupStatusLabel("closed")).toBe("Encerrada")
  })

  it("returns undefined for unknown statuses", () => {
    expect(tripGroupStatusLabel("unknown" as never)).toBeUndefined()
  })
})

describe("trip-groups service", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe("createTripGroupDraft — slug-collision retry", () => {
    it("retries on slug collision (23505) and succeeds on the second attempt", async () => {
      insertTripGroupMock
        .mockRejectedValueOnce({ code: "23505", message: "duplicate key value" })
        .mockResolvedValueOnce({ id: TRIP_ID, slug: "paris-spring-abc" })

      const row = await createTripGroupDraft(validCreateInput)

      expect(insertTripGroupMock).toHaveBeenCalledTimes(2)
      expect(row.id).toBe(TRIP_ID)
      expect(revalidatePathMock).toHaveBeenCalledWith("/trips")
    })

    it("throws slug_collision after 5 attempts (all 23505)", async () => {
      insertTripGroupMock.mockRejectedValue({ code: "23505", message: "duplicate key value" })

      await expect(createTripGroupDraft(validCreateInput)).rejects.toThrow("slug_collision")
      expect(insertTripGroupMock).toHaveBeenCalledTimes(5)
    })

    it("propagates non-collision errors without retrying", async () => {
      insertTripGroupMock.mockRejectedValue(new Error("network down"))

      await expect(createTripGroupDraft(validCreateInput)).rejects.toThrow("network down")
      expect(insertTripGroupMock).toHaveBeenCalledTimes(1)
    })
  })

  describe("publishTripGroup", () => {
    it("transitions draft → capturing and revalidates trip + public form", async () => {
      selectTripGroupWithAgencyByIdMock.mockResolvedValue({
        id: TRIP_ID,
        agency_id: AGENCY_ID,
        agency_slug: "ag",
        slug: "trip",
        status: "draft",
      })
      updateTripGroupMock.mockResolvedValue({ id: TRIP_ID, status: "capturing" })

      const row = await publishTripGroup(TRIP_ID)

      expect(updateTripGroupMock).toHaveBeenCalledWith(TRIP_ID, { status: "capturing" })
      expect(row.status).toBe("capturing")
      expect(revalidatePathMock).toHaveBeenCalledWith(`/trips/${TRIP_ID}`, "layout")
      expect(revalidatePathMock).toHaveBeenCalledWith("/f/ag/trip")
    })
  })

  describe("closeTripGroup", () => {
    it("transitions capturing → closed", async () => {
      selectTripGroupWithAgencyByIdMock.mockResolvedValue({
        id: TRIP_ID,
        agency_id: AGENCY_ID,
        agency_slug: "ag",
        slug: "trip",
        status: "capturing",
      })
      updateTripGroupMock.mockResolvedValue({ id: TRIP_ID, status: "closed" })

      await closeTripGroup(TRIP_ID)

      expect(updateTripGroupMock).toHaveBeenCalledWith(TRIP_ID, { status: "closed" })
      expect(revalidatePathMock).toHaveBeenCalledWith(`/trips/${TRIP_ID}`, "layout")
    })

    it("rejects an invalid transition (e.g. draft → closed)", async () => {
      selectTripGroupWithAgencyByIdMock.mockResolvedValue({
        id: TRIP_ID,
        agency_id: AGENCY_ID,
        agency_slug: "ag",
        slug: "trip",
        status: "draft",
      })

      await expect(closeTripGroup(TRIP_ID)).rejects.toThrow(/invalid_transition/)
      expect(updateTripGroupMock).not.toHaveBeenCalled()
    })
  })

  describe("reopenTripGroup", () => {
    it("transitions closed → capturing", async () => {
      selectTripGroupWithAgencyByIdMock.mockResolvedValue({
        id: TRIP_ID,
        agency_id: AGENCY_ID,
        agency_slug: "ag",
        slug: "trip",
        status: "closed",
      })
      updateTripGroupMock.mockResolvedValue({ id: TRIP_ID, status: "capturing" })

      await reopenTripGroup(TRIP_ID)

      expect(updateTripGroupMock).toHaveBeenCalledWith(TRIP_ID, { status: "capturing" })
    })
  })

  describe("unpublishTripGroup", () => {
    it("transitions capturing → draft", async () => {
      selectTripGroupWithAgencyByIdMock.mockResolvedValue({
        id: TRIP_ID,
        agency_id: AGENCY_ID,
        agency_slug: "ag",
        slug: "trip",
        status: "capturing",
      })
      updateTripGroupMock.mockResolvedValue({ id: TRIP_ID, status: "draft" })

      await unpublishTripGroup(TRIP_ID)

      expect(updateTripGroupMock).toHaveBeenCalledWith(TRIP_ID, { status: "draft" })
      expect(revalidatePathMock).toHaveBeenCalledWith(`/trips/${TRIP_ID}`, "layout")
      expect(revalidatePathMock).toHaveBeenCalledWith("/f/ag/trip")
    })
  })

  describe("softDeleteTrip", () => {
    it("soft-deletes the trip group and revalidates /trips", async () => {
      softDeleteTripGroupMock.mockResolvedValue(undefined)

      await softDeleteTrip(TRIP_ID)

      expect(softDeleteTripGroupMock).toHaveBeenCalledWith(TRIP_ID)
      expect(revalidatePathMock).toHaveBeenCalledWith("/trips")
    })
  })

  describe("getTripGroupForAgency", () => {
    it("returns not_found when the repo returns null", async () => {
      selectTripGroupByIdMock.mockResolvedValue(null)

      const result = await getTripGroupForAgency(TRIP_ID, AGENCY_ID)

      expect(result).toEqual({ ok: false, reason: "not_found" })
    })

    it("propagates unexpected repository errors", async () => {
      selectTripGroupByIdMock.mockRejectedValue(new Error("db down"))

      await expect(getTripGroupForAgency(TRIP_ID, AGENCY_ID)).rejects.toThrow("db down")
    })

    it("returns cross_agency when the trip belongs to another agency", async () => {
      selectTripGroupByIdMock.mockResolvedValue({
        id: TRIP_ID,
        agency_id: OTHER_AGENCY_ID,
        status: "draft",
        agencies: { slug: "other-ag" },
      })

      const result = await getTripGroupForAgency(TRIP_ID, AGENCY_ID)

      expect(result).toEqual({ ok: false, reason: "cross_agency" })
    })

    it("returns closed when the trip status is not in the allowlist", async () => {
      selectTripGroupByIdMock.mockResolvedValue({
        id: TRIP_ID,
        agency_id: AGENCY_ID,
        status: "closed",
        agencies: { slug: "ag" },
      })

      const result = await getTripGroupForAgency(TRIP_ID, AGENCY_ID)

      expect(result).toEqual({ ok: false, reason: "closed" })
    })

    it("returns the trip on the happy path", async () => {
      const trip = {
        id: TRIP_ID,
        agency_id: AGENCY_ID,
        status: "capturing",
        agencies: { slug: "ag" },
      }
      selectTripGroupByIdMock.mockResolvedValue(trip)

      const result = await getTripGroupForAgency(TRIP_ID, AGENCY_ID)

      expect(result).toEqual({ ok: true, trip, allowsManualLead: true })
    })
  })

  describe("listTripGroups", () => {
    it("passes cursor, limit, and status passthrough to the repository", async () => {
      selectTripGroupsByAgencyMock.mockResolvedValue([])

      const rows = await listTripGroups(AGENCY_ID, {
        departureDate: "2026-06-15",
        id: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
      })

      expect(selectTripGroupsByAgencyMock).toHaveBeenCalledWith(AGENCY_ID, 20, {
        departureDate: "2026-06-15",
        id: "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11",
      })
      expect(rows).toEqual([])
    })

    it("passes no cursor when none is provided", async () => {
      selectTripGroupsByAgencyMock.mockResolvedValue([])

      await listTripGroups(AGENCY_ID)

      expect(selectTripGroupsByAgencyMock).toHaveBeenCalledWith(AGENCY_ID, 20, undefined)
    })
  })

  describe("getTripGroup", () => {
    it("forwards the id to the repository and returns the row", async () => {
      const row = { id: TRIP_ID, agencies: { slug: "ag" } }
      selectTripGroupByIdMock.mockResolvedValue(row)

      const result = await getTripGroup(TRIP_ID)

      expect(selectTripGroupByIdMock).toHaveBeenCalledWith(TRIP_ID)
      expect(result).toBe(row)
    })
  })

  describe("updateTripGroupSettings", () => {
    it("forwards only defined fields and revalidates the trip layout", async () => {
      updateTripGroupMock.mockResolvedValue({ id: TRIP_ID, name: "New Name" })

      const result = await updateTripGroupSettings(TRIP_ID, {
        id: TRIP_ID,
        name: "New Name",
      })

      expect(updateTripGroupMock).toHaveBeenCalledWith(TRIP_ID, { name: "New Name" })
      expect(revalidatePathMock).toHaveBeenCalledWith(`/trips/${TRIP_ID}`, "layout")
      expect(result).toEqual({ id: TRIP_ID, name: "New Name" })
    })

    it("serializes departure/return dates to ISO date strings", async () => {
      updateTripGroupMock.mockResolvedValue({ id: TRIP_ID })

      await updateTripGroupSettings(TRIP_ID, {
        id: TRIP_ID,
        departureDate: new Date("2026-07-01T00:00:00.000Z"),
        returnDate: new Date("2026-07-15T00:00:00.000Z"),
        interestDeadline: null,
      })

      expect(updateTripGroupMock).toHaveBeenCalledWith(TRIP_ID, {
        departure_date: "2026-07-01",
        return_date: "2026-07-15",
        interest_deadline: null,
      })
    })
  })
})
