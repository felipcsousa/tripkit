import { describe, it, expect, vi, beforeEach } from "vitest"

const {
  requireContextMock,
  invalidateCustomerAffectedPathsMock,
  insertLeadNoteMock,
  updateLeadNoteMock,
  deleteLeadNoteMock,
  selectSubmissionOwnershipMock,
  selectNoteOwnershipMock,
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
    insertLeadNoteMock: vi.fn(),
    updateLeadNoteMock: vi.fn(),
    deleteLeadNoteMock: vi.fn(),
    selectSubmissionOwnershipMock: vi.fn(),
    selectNoteOwnershipMock: vi.fn(),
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
vi.mock("@/domains/leads/repositories/submissions", () => ({
  selectSubmissionOwnership: (...args: unknown[]) =>
    selectSubmissionOwnershipMock(...args),
}))
vi.mock("@/domains/leads/repositories/lead-notes", () => ({
  insertLeadNote: (...args: unknown[]) => insertLeadNoteMock(...args),
  updateLeadNote: (...args: unknown[]) => updateLeadNoteMock(...args),
  deleteLeadNote: (...args: unknown[]) => deleteLeadNoteMock(...args),
  selectNoteOwnership: (...args: unknown[]) => selectNoteOwnershipMock(...args),
}))

import {
  createLeadNoteAction,
  deleteLeadNoteAction,
  updateLeadNoteAction,
} from "../actions"

const AGENCY_ID = "agency-uuid-1"
const USER_ID = "user-1"
const SUBMISSION_ID = "00000000-0000-4000-8000-000000000001"
const TRIP_GROUP_ID = "00000000-0000-4000-8000-0000000000aa"
const NOTE_ID = "00000000-0000-4000-8000-00000000000b"

function asOwnedOwnership() {
  return { kind: "ok" as const, travelerId: "trav-1", tripGroupId: TRIP_GROUP_ID }
}

function asCrossAgencyOwnership() {
  return { kind: "cross_agency" as const }
}

describe("createLeadNoteAction", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    requireContextMock.mockResolvedValue({ userId: USER_ID, agencyId: AGENCY_ID, role: "owner" })
    selectSubmissionOwnershipMock.mockResolvedValue(asOwnedOwnership())
    insertLeadNoteMock.mockResolvedValue({
      id: NOTE_ID,
      submission_id: SUBMISSION_ID,
      author_user_id: USER_ID,
      body: "Cliente perguntou sobre café.",
      created_at: "2026-07-07T10:00:00Z",
      updated_at: "2026-07-07T10:00:00Z",
    })
  })

  it("creates the note, invalidates the trip path, and returns { ok: true }", async () => {
    const result = await createLeadNoteAction({
      submissionId: SUBMISSION_ID,
      body: "Cliente perguntou sobre café.",
    })
    expect(result).toEqual({ ok: true, data: undefined })
    expect(insertLeadNoteMock).toHaveBeenCalledWith(
      SUBMISSION_ID,
      USER_ID,
      "Cliente perguntou sobre café.",
    )
    expect(invalidateCustomerAffectedPathsMock).toHaveBeenCalledWith({
      tripId: TRIP_GROUP_ID,
    })
  })

  it("rejects when the submission belongs to another agency (CROSS_AGENCY)", async () => {
    selectSubmissionOwnershipMock.mockResolvedValueOnce(asCrossAgencyOwnership())
    const result = await createLeadNoteAction({
      submissionId: SUBMISSION_ID,
      body: "qualquer",
    })
    expect(result).toEqual({
      ok: false,
      error: "Esta submissão não pertence à sua agência.",
    })
    expect(insertLeadNoteMock).not.toHaveBeenCalled()
    expect(invalidateCustomerAffectedPathsMock).not.toHaveBeenCalled()
  })

  it("returns SUBMISSION_NOT_FOUND when the submission does not exist", async () => {
    selectSubmissionOwnershipMock.mockResolvedValueOnce({ kind: "not_found" as const })
    const result = await createLeadNoteAction({
      submissionId: SUBMISSION_ID,
      body: "qualquer",
    })
    expect(result).toEqual({
      ok: false,
      error: "Esta submissão não foi encontrada.",
    })
    expect(insertLeadNoteMock).not.toHaveBeenCalled()
  })

  it("rejects empty body via Zod and never touches the repository", async () => {
    const result = await createLeadNoteAction({
      submissionId: SUBMISSION_ID,
      body: "",
    })
    expect(result).toEqual({
      ok: false,
      error: "Dados da nota inválidos.",
    })
    expect(insertLeadNoteMock).not.toHaveBeenCalled()
    expect(invalidateCustomerAffectedPathsMock).not.toHaveBeenCalled()
    expect(selectSubmissionOwnershipMock).not.toHaveBeenCalled()
  })

  it("returns FORBIDDEN when the user is not an admin/owner", async () => {
    requireContextMock.mockRejectedValueOnce(
      new AgencyRoleErrorMock("Sem permissão para criar leads manuais."),
    )
    const result = await createLeadNoteAction({
      submissionId: SUBMISSION_ID,
      body: "qualquer",
    })
    expect(result).toEqual({ ok: false, error: "Sem permissão para criar leads manuais." })
    expect(insertLeadNoteMock).not.toHaveBeenCalled()
  })

  it("returns the localized NOTE_INSERT_FAILED when the repository throws (no raw Supabase leak)", async () => {
    insertLeadNoteMock.mockRejectedValueOnce(
      new Error("insert or update on table lead_notes violates foreign key constraint"),
    )
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {})
    const result = await createLeadNoteAction({
      submissionId: SUBMISSION_ID,
      body: "qualquer",
    })
    expect(result).toEqual({
      ok: false,
      error: "Não foi possível adicionar a nota.",
    })
    if ("error" in result) {
      expect(result.error).not.toContain("foreign key")
      expect(result.error).not.toContain("violates")
    }
    consoleSpy.mockRestore()
  })
})

describe("updateLeadNoteAction", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    requireContextMock.mockResolvedValue({ userId: USER_ID, agencyId: AGENCY_ID, role: "owner" })
    selectNoteOwnershipMock.mockResolvedValue({
      kind: "ok" as const,
      submissionId: SUBMISSION_ID,
      tripGroupId: TRIP_GROUP_ID,
    })
    updateLeadNoteMock.mockResolvedValue({
      id: NOTE_ID,
      submission_id: SUBMISSION_ID,
      author_user_id: USER_ID,
      body: "editado",
      created_at: "2026-07-07T10:00:00Z",
      updated_at: "2026-07-07T11:00:00Z",
    })
  })

  it("updates the note and invalidates the trip path", async () => {
    const result = await updateLeadNoteAction({
      noteId: NOTE_ID,
      body: "editado",
    })
    expect(result).toEqual({ ok: true, data: undefined })
    expect(updateLeadNoteMock).toHaveBeenCalledWith(NOTE_ID, "editado")
    expect(invalidateCustomerAffectedPathsMock).toHaveBeenCalledWith({
      tripId: TRIP_GROUP_ID,
    })
  })

  it("returns NOTE_NOT_FOUND when the note does not exist (never touches the repository)", async () => {
    selectNoteOwnershipMock.mockResolvedValueOnce({ kind: "not_found" as const })
    const result = await updateLeadNoteAction({
      noteId: NOTE_ID,
      body: "x",
    })
    expect(result).toEqual({
      ok: false,
      error: "Esta nota não foi encontrada.",
    })
    expect(updateLeadNoteMock).not.toHaveBeenCalled()
    expect(invalidateCustomerAffectedPathsMock).not.toHaveBeenCalled()
  })

  it("returns CROSS_AGENCY when the note's submission belongs to another agency", async () => {
    selectNoteOwnershipMock.mockResolvedValueOnce({ kind: "cross_agency" as const })
    const result = await updateLeadNoteAction({
      noteId: NOTE_ID,
      body: "editado",
    })
    expect(result).toEqual({
      ok: false,
      error: "Esta submissão não pertence à sua agência.",
    })
    expect(updateLeadNoteMock).not.toHaveBeenCalled()
    expect(invalidateCustomerAffectedPathsMock).not.toHaveBeenCalled()
  })

  it("rejects empty body via Zod", async () => {
    const result = await updateLeadNoteAction({
      noteId: NOTE_ID,
      body: "",
    })
    expect(result).toEqual({
      ok: false,
      error: "Dados da nota inválidos.",
    })
    expect(selectNoteOwnershipMock).not.toHaveBeenCalled()
  })

  it("returns the localized NOTE_UPDATE_FAILED when the repository throws", async () => {
    updateLeadNoteMock.mockRejectedValueOnce(
      new Error("update on table lead_notes violates row-level security policy"),
    )
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {})
    const result = await updateLeadNoteAction({
      noteId: NOTE_ID,
      body: "editado",
    })
    expect(result).toEqual({
      ok: false,
      error: "Não foi possível atualizar a nota.",
    })
    if ("error" in result) {
      expect(result.error).not.toContain("row-level security")
    }
    consoleSpy.mockRestore()
  })
})

describe("deleteLeadNoteAction", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    requireContextMock.mockResolvedValue({ userId: USER_ID, agencyId: AGENCY_ID, role: "owner" })
    selectNoteOwnershipMock.mockResolvedValue({
      kind: "ok" as const,
      submissionId: SUBMISSION_ID,
      tripGroupId: TRIP_GROUP_ID,
    })
    deleteLeadNoteMock.mockResolvedValue(undefined)
  })

  it("deletes the note and invalidates the trip path", async () => {
    const result = await deleteLeadNoteAction({ noteId: NOTE_ID })
    expect(result).toEqual({ ok: true, data: undefined })
    expect(deleteLeadNoteMock).toHaveBeenCalledWith(NOTE_ID)
    expect(invalidateCustomerAffectedPathsMock).toHaveBeenCalledWith({
      tripId: TRIP_GROUP_ID,
    })
  })

  it("returns NOTE_NOT_FOUND when the note does not exist", async () => {
    selectNoteOwnershipMock.mockResolvedValueOnce({ kind: "not_found" as const })
    const result = await deleteLeadNoteAction({ noteId: NOTE_ID })
    expect(result).toEqual({
      ok: false,
      error: "Esta nota não foi encontrada.",
    })
    expect(deleteLeadNoteMock).not.toHaveBeenCalled()
    expect(invalidateCustomerAffectedPathsMock).not.toHaveBeenCalled()
  })

  it("returns CROSS_AGENCY when the note's submission belongs to another agency", async () => {
    selectNoteOwnershipMock.mockResolvedValueOnce({ kind: "cross_agency" as const })
    const result = await deleteLeadNoteAction({ noteId: NOTE_ID })
    expect(result).toEqual({
      ok: false,
      error: "Esta submissão não pertence à sua agência.",
    })
    expect(deleteLeadNoteMock).not.toHaveBeenCalled()
    expect(invalidateCustomerAffectedPathsMock).not.toHaveBeenCalled()
  })

  it("returns the localized NOTE_DELETE_FAILED when the repository throws", async () => {
    deleteLeadNoteMock.mockRejectedValueOnce(
      new Error("delete on table lead_notes violates row-level security policy"),
    )
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {})
    const result = await deleteLeadNoteAction({ noteId: NOTE_ID })
    expect(result).toEqual({
      ok: false,
      error: "Não foi possível excluir a nota.",
    })
    if ("error" in result) {
      expect(result.error).not.toContain("row-level security")
    }
    consoleSpy.mockRestore()
  })
})
