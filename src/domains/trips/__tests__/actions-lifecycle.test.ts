import { describe, it, expect, vi, beforeEach } from "vitest"

const mocks = vi.hoisted(() => ({
  publishTripGroup: vi.fn(),
  closeTripGroup: vi.fn(),
  reopenTripGroup: vi.fn(),
  unpublishTripGroup: vi.fn(),
  softDeleteTrip: vi.fn(),
  getTripGroup: vi.fn(),
  requireAgencyContext: vi.fn(),
  revalidatePath: vi.fn(),
  redirect: vi.fn((_url: string) => {
    throw new Error("NEXT_REDIRECT")
  }),
}))

vi.mock("server-only", () => ({}))

vi.mock("@/domains/_shared/current-agency", () => ({
  requireAgencyContext: (msg?: string) => mocks.requireAgencyContext(msg),
}))
vi.mock("@/domains/_shared/errors", () => ({
  AgencyRoleError: class AgencyRoleError extends Error {
    constructor(message?: string) {
      super(message ?? "forbidden")
      this.name = "AgencyRoleError"
    }
  },
}))

vi.mock("@/domains/trips/services/trip-groups", () => ({
  publishTripGroup: (...args: unknown[]) => mocks.publishTripGroup(...args),
  closeTripGroup: (...args: unknown[]) => mocks.closeTripGroup(...args),
  reopenTripGroup: (...args: unknown[]) => mocks.reopenTripGroup(...args),
  unpublishTripGroup: (...args: unknown[]) => mocks.unpublishTripGroup(...args),
  softDeleteTrip: (...args: unknown[]) => mocks.softDeleteTrip(...args),
  getTripGroup: (...args: unknown[]) => mocks.getTripGroup(...args),
}))

vi.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => mocks.revalidatePath(...args),
}))

vi.mock("next/navigation", () => ({
  redirect: (url: string) => mocks.redirect(url),
}))

import {
  closeTripGroupAction,
  publishTripGroupAction,
  reopenTripGroupAction,
  softDeleteTripGroupAction,
  unpublishTripGroupAction,
} from "../actions"

const TRIP_ID = "00000000-0000-4000-8000-000000000001"

beforeEach(() => {
  mocks.requireAgencyContext.mockResolvedValue({ agencyId: "agency-1", userId: "u1", role: "owner" })
  mocks.getTripGroup.mockResolvedValue({ id: TRIP_ID, agency_id: "agency-1" })
})

// publish / close / reopen / unpublish share an identical contract:
// delegate the id to the service, and re-throw a localized message when
// the service rejects. Parameterize them so the scaffolding is not
// copy-pasted four times.
const SIMPLE_LIFECYCLE_ACTIONS = [
  {
    name: "publishTripGroupAction",
    action: publishTripGroupAction,
    mockKey: "publishTripGroup",
    errorRegex: /Não foi possível publicar a viagem/i,
  },
  {
    name: "closeTripGroupAction",
    action: closeTripGroupAction,
    mockKey: "closeTripGroup",
    errorRegex: /Não foi possível fechar a captação/i,
  },
  {
    name: "reopenTripGroupAction",
    action: reopenTripGroupAction,
    mockKey: "reopenTripGroup",
    errorRegex: /Não foi possível reabrir a captação/i,
  },
  {
    name: "unpublishTripGroupAction",
    action: unpublishTripGroupAction,
    mockKey: "unpublishTripGroup",
    errorRegex: /Não foi possível despublicar a viagem/i,
  },
] as const

describe.each(SIMPLE_LIFECYCLE_ACTIONS)("$name", ({ action, mockKey, errorRegex }) => {
  beforeEach(() => vi.clearAllMocks())

  it("delegates to the service on success", async () => {
    mocks[mockKey].mockResolvedValue({ id: TRIP_ID })

    await action(TRIP_ID)

    expect(mocks[mockKey]).toHaveBeenCalledWith(TRIP_ID)
  })

  it("throws a localized error when the service throws", async () => {
    mocks[mockKey].mockRejectedValue(new Error("boom"))

    await expect(action(TRIP_ID)).rejects.toThrow(errorRegex)
  })
})

describe("softDeleteTripGroupAction", () => {
  beforeEach(() => vi.clearAllMocks())

  it("soft-deletes the trip and redirects to /trips", async () => {
    mocks.softDeleteTrip.mockResolvedValue(undefined)

    await expect(softDeleteTripGroupAction(TRIP_ID)).rejects.toThrow("NEXT_REDIRECT")
    expect(mocks.softDeleteTrip).toHaveBeenCalledWith(TRIP_ID)
    expect(mocks.redirect).toHaveBeenCalledWith("/trips")
  })

  it("returns a localized error if softDeleteTrip fails (does not redirect)", async () => {
    mocks.softDeleteTrip.mockRejectedValue(new Error("db down"))

    const result = await softDeleteTripGroupAction(TRIP_ID)
    expect(result).toEqual({ ok: false, error: "Não foi possível excluir a viagem." })
    expect(mocks.redirect).not.toHaveBeenCalled()
  })
})
