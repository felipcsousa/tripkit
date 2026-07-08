import { describe, it, expect, vi, beforeEach } from "vitest"

const {
  requireContextMock,
  invalidateCustomerAffectedPathsMock,
  updateTravelerScopedMock,
  updateCustomFieldValuesMock,
  selectSubmissionOwnershipMock,
  AgencyRoleErrorMock,
} = vi.hoisted(() => {
  class AgencyRoleErrorMockLocal extends Error {
    constructor(message = "Sem permissão para realizar esta ação.") {
      super(message)
      this.name = "AgencyRoleError"
    }
  }
  return {
    requireContextMock: vi.fn(),
    invalidateCustomerAffectedPathsMock: vi.fn(),
    updateTravelerScopedMock: vi.fn(),
    updateCustomFieldValuesMock: vi.fn(),
    selectSubmissionOwnershipMock: vi.fn(),
    AgencyRoleErrorMock: AgencyRoleErrorMockLocal,
  }
})

vi.mock("server-only", () => ({}))
vi.mock("@/domains/_shared/errors", () => ({
  AgencyRoleError: AgencyRoleErrorMock,
}))
vi.mock("@/domains/_shared/current-agency", () => ({
  requireAgencyContext: (msg?: string) => requireContextMock(msg),
  getCurrentUserId: () => Promise.resolve("u-1"),
  AgencyRoleError: AgencyRoleErrorMock,
}))
vi.mock("@/domains/_shared/cache-tags", () => ({
  invalidateCustomerAffectedPaths: (...args: unknown[]) =>
    invalidateCustomerAffectedPathsMock(...args),
}))
vi.mock("@/domains/leads/repositories/travelers", () => ({
  updateTravelerScoped: (...args: unknown[]) => updateTravelerScopedMock(...args),
}))
vi.mock("@/domains/leads/repositories/submissions", () => ({
  updateCustomFieldValues: (...args: unknown[]) => updateCustomFieldValuesMock(...args),
  selectSubmissionOwnership: (...args: unknown[]) =>
    selectSubmissionOwnershipMock(...args),
}))

import {
  updateLeadContactAction,
  updateLeadCustomFieldsAction,
} from "../actions"

const AGENCY_ID = "agency-uuid-1"
const USER_ID = "user-1"
const SUBMISSION_ID = "00000000-0000-4000-8000-000000000001"
const TRIP_GROUP_ID = "00000000-0000-4000-8000-0000000000aa"

function asOwnedOwnership() {
  return { kind: "ok" as const, travelerId: "trav-1", tripGroupId: TRIP_GROUP_ID }
}

function asCrossAgencyOwnership() {
  return { kind: "cross_agency" as const }
}

describe("updateLeadContactAction", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    requireContextMock.mockResolvedValue({ userId: USER_ID, agencyId: AGENCY_ID, role: "owner" })
    selectSubmissionOwnershipMock.mockResolvedValue(asOwnedOwnership())
    updateTravelerScopedMock.mockResolvedValue(undefined)
  })

  it("updates the traveler contact and invalidates the trip path", async () => {
    const result = await updateLeadContactAction({
      submissionId: SUBMISSION_ID,
      fullName: "Maria Silva",
      email: "maria@x.com",
      phone: "11988881234",
    })
    expect(result).toEqual({ ok: true, data: undefined })
    expect(updateTravelerScopedMock).toHaveBeenCalledWith(
      "trav-1",
      AGENCY_ID,
      {
        full_name: "Maria Silva",
        email: "maria@x.com",
        phone: "11988881234",
      },
    )
    expect(invalidateCustomerAffectedPathsMock).toHaveBeenCalledWith({
      tripId: TRIP_GROUP_ID,
    })
  })

  it("returns CROSS_AGENCY when the submission belongs to another agency", async () => {
    selectSubmissionOwnershipMock.mockResolvedValueOnce(asCrossAgencyOwnership())
    const result = await updateLeadContactAction({
      submissionId: SUBMISSION_ID,
      fullName: "Maria Silva",
      email: "maria@x.com",
      phone: "11988881234",
    })
    expect(result).toEqual({
      ok: false,
      error: "Esta submissão não pertence à sua agência.",
    })
    expect(updateTravelerScopedMock).not.toHaveBeenCalled()
  })

  it("rejects an invalid email via Zod (never touches the repository)", async () => {
    const result = await updateLeadContactAction({
      submissionId: SUBMISSION_ID,
      fullName: "Maria Silva",
      email: "not-an-email",
      phone: "11988881234",
    })
    expect(result).toEqual({
      ok: false,
      error: "Dados de contato inválidos.",
    })
    expect(updateTravelerScopedMock).not.toHaveBeenCalled()
    expect(selectSubmissionOwnershipMock).not.toHaveBeenCalled()
  })

  it("rejects an invalid phone via Zod", async () => {
    const result = await updateLeadContactAction({
      submissionId: SUBMISSION_ID,
      fullName: "Maria Silva",
      email: "maria@x.com",
      phone: "11#99999",
    })
    expect(result).toEqual({
      ok: false,
      error: "Dados de contato inválidos.",
    })
    expect(updateTravelerScopedMock).not.toHaveBeenCalled()
  })

  it("returns FORBIDDEN when the user is not an admin/owner", async () => {
    requireContextMock.mockRejectedValueOnce(
      new AgencyRoleErrorMock("Sem permissão para realizar esta ação."),
    )
    const result = await updateLeadContactAction({
      submissionId: SUBMISSION_ID,
      fullName: "Maria Silva",
      email: "maria@x.com",
      phone: "11988881234",
    })
    expect(result).toEqual({ ok: false, error: "Sem permissão para realizar esta ação." })
    expect(updateTravelerScopedMock).not.toHaveBeenCalled()
  })

  it("returns the localized CONTACT_UPDATE_FAILED when the repository throws (no raw Supabase leak)", async () => {
    updateTravelerScopedMock.mockRejectedValueOnce(
      new Error("update or delete on table travelers violates row-level security policy"),
    )
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {})
    const result = await updateLeadContactAction({
      submissionId: SUBMISSION_ID,
      fullName: "Maria Silva",
      email: "maria@x.com",
      phone: "11988881234",
    })
    expect(result).toEqual({
      ok: false,
      error: "Não foi possível atualizar o contato.",
    })
    if ("error" in result) {
      expect(result.error).not.toContain("row-level security")
      expect(result.error).not.toContain("violates")
    }
    consoleSpy.mockRestore()
  })
})

describe("updateLeadCustomFieldsAction", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    requireContextMock.mockResolvedValue({ userId: USER_ID, agencyId: AGENCY_ID, role: "owner" })
    selectSubmissionOwnershipMock.mockResolvedValue(asOwnedOwnership())
    updateCustomFieldValuesMock.mockResolvedValue(undefined)
  })

  it("updates custom fields and invalidates the trip path", async () => {
    const result = await updateLeadCustomFieldsAction({
      submissionId: SUBMISSION_ID,
      values: { passeio: "Trilha", quarto: "individual" },
    })
    expect(result).toEqual({ ok: true, data: undefined })
    expect(updateCustomFieldValuesMock).toHaveBeenCalledWith(SUBMISSION_ID, {
      passeio: "Trilha",
      quarto: "individual",
    }, AGENCY_ID)
    expect(invalidateCustomerAffectedPathsMock).toHaveBeenCalledWith({
      tripId: TRIP_GROUP_ID,
    })
  })

  it("returns CROSS_AGENCY when the submission belongs to another agency", async () => {
    selectSubmissionOwnershipMock.mockResolvedValueOnce(asCrossAgencyOwnership())
    const result = await updateLeadCustomFieldsAction({
      submissionId: SUBMISSION_ID,
      values: { passeio: "Trilha" },
    })
    expect(result).toEqual({
      ok: false,
      error: "Esta submissão não pertence à sua agência.",
    })
    expect(updateCustomFieldValuesMock).not.toHaveBeenCalled()
  })

  it("rejects values with more than 50 keys via Zod", async () => {
    const values: Record<string, unknown> = {}
    for (let i = 0; i < 51; i++) values[`field_${i}`] = "x"
    const result = await updateLeadCustomFieldsAction({
      submissionId: SUBMISSION_ID,
      values,
    })
    expect(result).toEqual({
      ok: false,
      error: "Dados dos campos personalizados inválidos.",
    })
    expect(updateCustomFieldValuesMock).not.toHaveBeenCalled()
    expect(selectSubmissionOwnershipMock).not.toHaveBeenCalled()
  })

  it("returns the localized CUSTOM_FIELDS_UPDATE_FAILED when the repository throws", async () => {
    updateCustomFieldValuesMock.mockRejectedValueOnce(
      new Error("update on table trip_submissions violates row-level security policy"),
    )
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {})
    const result = await updateLeadCustomFieldsAction({
      submissionId: SUBMISSION_ID,
      values: { passeio: "Trilha" },
    })
    expect(result).toEqual({
      ok: false,
      error: "Não foi possível atualizar os campos.",
    })
    if ("error" in result) {
      expect(result.error).not.toContain("row-level security")
      expect(result.error).not.toContain("violates")
    }
    consoleSpy.mockRestore()
  })
})
