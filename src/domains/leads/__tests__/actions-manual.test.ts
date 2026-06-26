import { describe, it, expect, vi, beforeEach } from "vitest"

const { requireContextMock, getCurrentUserIdMock, getTripGroupForAgencyMock, findTravelerByEmailOrPhoneMock, upsertTravelerMock, insertManualSubmissionMock, invalidateCustomerAffectedPathsMock, AgencyRoleErrorMock } = vi.hoisted(() => ({
  requireContextMock: vi.fn(),
  getCurrentUserIdMock: vi.fn(),
  getTripGroupForAgencyMock: vi.fn(),
  findTravelerByEmailOrPhoneMock: vi.fn(),
  upsertTravelerMock: vi.fn(),
  insertManualSubmissionMock: vi.fn(),
  invalidateCustomerAffectedPathsMock: vi.fn(),
  AgencyRoleErrorMock: class extends Error {
    constructor(message = "Sem permissão para realizar esta ação.") {
      super(message)
      this.name = "AgencyRoleError"
    }
  },
}))

vi.mock("server-only", () => ({}))
vi.mock("@/domains/_shared/errors", () => ({
  AgencyRoleError: AgencyRoleErrorMock,
}))
vi.mock("@/domains/_shared/current-agency", () => ({
  getCurrentUserId: () => getCurrentUserIdMock(),
  requireAgencyContext: (msg?: string) => requireContextMock(msg),
  requireAgencyAdminRole: (msg?: string) => requireContextMock(msg),
  AgencyRoleError: AgencyRoleErrorMock,
}))
vi.mock("@/domains/_shared/cache-tags", () => ({
  invalidateCustomerAffectedPaths: (...args: unknown[]) =>
    invalidateCustomerAffectedPathsMock(...args),
}))
vi.mock("@/domains/leads/repositories/travelers", () => ({
  findTravelerByEmailOrPhone: (...args: unknown[]) => findTravelerByEmailOrPhoneMock(...args),
  upsertTraveler: (...args: unknown[]) => upsertTravelerMock(...args),
}))
vi.mock("@/domains/leads/repositories/submissions", () => ({
  insertManualSubmission: (...args: unknown[]) => insertManualSubmissionMock(...args),
}))
vi.mock("@/domains/trips/services/trip-groups", async () => {
  const actual = await vi.importActual<typeof import("@/domains/trips/services/trip-groups")>(
    "@/domains/trips/services/trip-groups"
  )
  return {
    ...actual,
    getTripGroupForAgency: (...args: unknown[]) => getTripGroupForAgencyMock(...args),
  }
})

import { createManualLeadAction } from "../actions"

const validInput = {
  kind: "first" as const,
  trip_group_id: "11111111-1111-4111-8111-111111111111",
  fixed: {
    full_name: "Maria Silva",
    email: "maria@x.com",
    phone: "11988881234",
    party_size: 1,
  },
}

describe("createManualLeadAction", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    getCurrentUserIdMock.mockResolvedValue("user-1")
    requireContextMock.mockResolvedValue({ userId: "user-1", agencyId: "agency-1", role: "owner" })
    getTripGroupForAgencyMock.mockResolvedValue({
      ok: true,
      trip: { id: validInput.trip_group_id, agency_id: "agency-1", status: "capturing" },
      allowsManualLead: true,
    })
    insertManualSubmissionMock.mockResolvedValue({ id: "sub-1" })
  })

  it("rejects a payload missing the kind discriminator", async () => {
    findTravelerByEmailOrPhoneMock.mockResolvedValue([])
    upsertTravelerMock.mockResolvedValue({
      id: "new-trav", agency_id: "agency-1", full_name: "Maria Silva", email: "maria@x.com", phone: "11988881234", created_at: "", updated_at: "",
    })

    const result = await createManualLeadAction({
      trip_group_id: validInput.trip_group_id,
      fixed: validInput.fixed,
      custom: {},
    })
    expect(result).not.toEqual({ ok: true })
  })

  it("creates new traveler + new submission when no match exists", async () => {
    findTravelerByEmailOrPhoneMock.mockResolvedValue([])
    upsertTravelerMock.mockResolvedValue({
      id: "new-trav", agency_id: "agency-1", full_name: "Maria Silva", email: "maria@x.com", phone: "11988881234", created_at: "", updated_at: "",
    })

    const result = await createManualLeadAction(validInput)

    expect(result).toEqual({ ok: true })
    expect(upsertTravelerMock).toHaveBeenCalledWith({
      agency_id: "agency-1", full_name: "Maria Silva", email: "maria@x.com", phone: "11988881234",
    })
    expect(insertManualSubmissionMock).toHaveBeenCalled()
    expect(invalidateCustomerAffectedPathsMock).toHaveBeenCalledWith({
      tripId: validInput.trip_group_id,
    })
  })

  it("returns needs_confirmation when a match is found and no confirm payload", async () => {
    findTravelerByEmailOrPhoneMock.mockResolvedValue([
      { id: "44444444-4444-4444-8444-444444444444", full_name: "Maria Silva", email: "maria@x.com", phone: "11988881234", submission_count: 3, matched_by: "email" },
    ])

    const result = await createManualLeadAction(validInput)

    expect(result).toEqual({
      needs_confirmation: true,
      candidate: { id: "44444444-4444-4444-8444-444444444444", full_name: "Maria Silva", email: "maria@x.com", phone: "11988881234", submission_count: 3, matched_by: "email" },
      all_matches: 1,
    })
    expect(insertManualSubmissionMock).not.toHaveBeenCalled()
  })

  it("reuses traveler without syncing when sync_traveler_fields=false", async () => {
    findTravelerByEmailOrPhoneMock.mockResolvedValue([
      { id: "44444444-4444-4444-8444-444444444444", full_name: "Maria", email: "maria@x.com", phone: "11988881234", submission_count: 0, matched_by: "email" },
    ])

    const result = await createManualLeadAction({
      ...validInput,
      kind: "confirm" as const,
      confirm_reuse_traveler_id: "44444444-4444-4444-8444-444444444444",
      sync_traveler_fields: false,
    })

    expect(result).toEqual({ ok: true })
    expect(upsertTravelerMock).not.toHaveBeenCalled()
    expect(insertManualSubmissionMock).toHaveBeenCalled()
  })

  it("reuses and syncs traveler when sync_traveler_fields=true", async () => {
    findTravelerByEmailOrPhoneMock.mockResolvedValue([
      { id: "44444444-4444-4444-8444-444444444444", full_name: "Maria", email: "maria@x.com", phone: "11988881234", submission_count: 0, matched_by: "email" },
    ])

    await createManualLeadAction({
      ...validInput,
      kind: "confirm" as const,
      confirm_reuse_traveler_id: "44444444-4444-4444-8444-444444444444",
      sync_traveler_fields: true,
    })

    expect(upsertTravelerMock).toHaveBeenCalledWith({
      id: "44444444-4444-4444-8444-444444444444",
      agency_id: "agency-1",
      full_name: "Maria Silva", email: "maria@x.com", phone: "11988881234",
    })
  })

  it("returns TRAVELER_MISMATCH when confirm id != candidate id", async () => {
    findTravelerByEmailOrPhoneMock.mockResolvedValue([
      { id: "other-trav", full_name: "Maria", email: "maria@x.com", phone: "11988881234", submission_count: 0, matched_by: "email" },
    ])

    const result = await createManualLeadAction({
      ...validInput,
      kind: "confirm" as const,
      confirm_reuse_traveler_id: "33333333-3333-4333-8333-333333333333",
      sync_traveler_fields: false,
    })
    expect(result).toEqual({ error: expect.stringMatching(/não encontrado/) })
  })

  it("returns FORBIDDEN when user is not admin", async () => {
    requireContextMock.mockRejectedValue(
      new AgencyRoleErrorMock("Sem permissão para criar leads manuais.")
    )
    const result = await createManualLeadAction(validInput)
    expect(result).toEqual({ error: "Sem permissão para criar leads manuais." })
    expect(insertManualSubmissionMock).not.toHaveBeenCalled()
  })

  it("returns CROSS_AGENCY when trip belongs to another agency", async () => {
    getTripGroupForAgencyMock.mockResolvedValue({ ok: false, reason: "cross_agency" })
    const result = await createManualLeadAction(validInput)
    expect(result).toEqual({ error: expect.stringMatching(/não pode adicionar/) })
    expect(insertManualSubmissionMock).not.toHaveBeenCalled()
  })

  it("returns CLOSED when trip status is not in allowlist", async () => {
    getTripGroupForAgencyMock.mockResolvedValue({ ok: false, reason: "closed" })
    const result = await createManualLeadAction(validInput)
    expect(result).toEqual({ error: expect.stringMatching(/fechada/) })
    expect(insertManualSubmissionMock).not.toHaveBeenCalled()
  })

  it("returns TRIP_NOT_FOUND when trip does not exist", async () => {
    getTripGroupForAgencyMock.mockResolvedValue({ ok: false, reason: "not_found" })
    const result = await createManualLeadAction(validInput)
    expect(result).toEqual({ error: expect.stringMatching(/não encontrada/) })
  })

  it("returns GENERIC (no raw leak) when a repository throws", async () => {
    findTravelerByEmailOrPhoneMock.mockRejectedValue(new Error("duplicate key value violates unique constraint"))
    const result = await createManualLeadAction(validInput)
    expect(result).toMatchObject({ error: expect.any(String) })
    if ("error" in result) {
      expect(result.error).not.toContain("duplicate")
      expect(result.error).not.toContain("constraint")
    }
  })

  it("accepts draft status (allowlist includes draft)", async () => {
    getTripGroupForAgencyMock.mockResolvedValue({
      ok: true,
      trip: { id: validInput.trip_group_id, agency_id: "agency-1", status: "draft" },
      allowsManualLead: true,
    })
    findTravelerByEmailOrPhoneMock.mockResolvedValue([])
    upsertTravelerMock.mockResolvedValue({ id: "new", agency_id: "agency-1", full_name: "x", email: "x@x.com", phone: "12345678", created_at: "", updated_at: "" })

    const result = await createManualLeadAction(validInput)
    expect(result).toEqual({ ok: true })
  })
})