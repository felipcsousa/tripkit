import { describe, it, expect, vi, beforeEach } from "vitest"
import type * as CurrentAgency from "@/domains/_shared/current-agency"

const repoUpdateFormField = vi.fn()
const selectFormFieldOwnershipMock = vi.fn()
const requireAgencyContextMock = vi.fn()
const getTripGroupMock = vi.fn()

vi.mock("server-only", () => ({}))
vi.mock("@/domains/_shared/current-agency", async () => {
  const actual =
    await vi.importActual<typeof CurrentAgency>("@/domains/_shared/current-agency")
  return {
    ...actual,
    requireAgencyContext: (...args: unknown[]) => requireAgencyContextMock(...args),
  }
})
vi.mock("@/domains/trips/repositories/form-fields", () => ({
  updateFormField: (...args: unknown[]) => repoUpdateFormField(...args),
  selectFormFieldOwnership: (...args: unknown[]) => selectFormFieldOwnershipMock(...args),
}))
vi.mock("@/domains/trips/services/trip-groups", async () => {
  const actual = await vi.importActual<typeof import("@/domains/trips/services/trip-groups")>(
    "@/domains/trips/services/trip-groups",
  )
  return {
    ...actual,
    getTripGroup: (...args: unknown[]) => getTripGroupMock(...args),
  }
})

import { updateFormFieldAction } from "@/domains/trips/actions"
import {
  AgencyRoleError,
  UnauthenticatedError,
} from "@/domains/_shared/current-agency"

describe("updateFormFieldAction", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    requireAgencyContextMock.mockResolvedValue({
      userId: "u-1",
      agencyId: "ag-1",
      role: "owner",
    })
    selectFormFieldOwnershipMock.mockResolvedValue({
      id: "f-1",
      tripGroupId: "trip-1",
      agencyId: "ag-1",
    })
    getTripGroupMock.mockResolvedValue({ id: "trip-1", agency_id: "ag-1" })
  })

  it("patches only provided fields", async () => {
    repoUpdateFormField.mockResolvedValueOnce({ id: "f-1" })
    const result = await updateFormFieldAction("f-1", {
      label: "Email profissional",
      is_required: true,
    })
    expect(result.ok).toBe(true)
    expect(repoUpdateFormField).toHaveBeenCalledWith("f-1", "trip-1", {
      label: "Email profissional",
      is_required: true,
    })
  })

  it("returns a localized error when the update fails", async () => {
    repoUpdateFormField.mockRejectedValueOnce(new Error("db error"))
    const result = await updateFormFieldAction("f-1", { label: "x" })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toBe("Não foi possível salvar o campo.")
  })

  // H9 — Zod allowlist patch schema: forbidden columns (trip_group_id,
  // deleted_at) MUST NOT be persisted, even when a hostile caller (or a
  // stale client) hands them in. The patch schema is `.strict()` so any
  // unknown key — including the two sensitive ones — is rejected up-front
  // instead of being silently dropped or, worse, forwarded to the repo.
  it("rejects patches that try to change trip_group_id (H9 allowlist)", async () => {
    const result = await updateFormFieldAction("f-1", {
      label: "ok",
      // @ts-expect-error - intentional hostile key to test the allowlist
      trip_group_id: "other-trip",
    })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error).toBe("Não foi possível salvar o campo.")
    }
    expect(repoUpdateFormField).not.toHaveBeenCalled()
  })

  it("rejects patches that try to change deleted_at (H9 allowlist)", async () => {
    const result = await updateFormFieldAction("f-1", {
      label: "ok",
      // @ts-expect-error - intentional hostile key to test the allowlist
      deleted_at: new Date().toISOString(),
    })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error).toBe("Não foi possível salvar o campo.")
    }
    expect(repoUpdateFormField).not.toHaveBeenCalled()
  })

  it("rejects patches that include any unknown column (H9 allowlist)", async () => {
    const result = await updateFormFieldAction("f-1", {
      label: "ok",
      // @ts-expect-error - intentional unknown key
      created_at: "2026-01-01",
    })
    expect(result.ok).toBe(false)
    expect(repoUpdateFormField).not.toHaveBeenCalled()
  })

  // H5/H6 — mutating actions must require owner/admin and refuse member
  // (or unauthenticated) callers with a static localized error.
  it("returns a localized forbidden error when the caller is a member (H5/H6)", async () => {
    requireAgencyContextMock.mockRejectedValueOnce(
      new AgencyRoleError("Sem permissão para esta ação.")
    )
    const result = await updateFormFieldAction("f-1", { label: "x" })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error).toBe("Sem permissão para esta ação.")
    }
    expect(repoUpdateFormField).not.toHaveBeenCalled()
  })

  it("returns a localized forbidden error when the caller is unauthenticated (H5/H6)", async () => {
    requireAgencyContextMock.mockRejectedValueOnce(
      new UnauthenticatedError(),
    )
    const result = await updateFormFieldAction("f-1", { label: "x" })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error).toBe("Sem permissão para esta ação.")
    }
    expect(repoUpdateFormField).not.toHaveBeenCalled()
  })

  it("rejects when the field belongs to another agency (H5/H6 ownership)", async () => {
    selectFormFieldOwnershipMock.mockResolvedValueOnce({
      id: "f-1",
      tripGroupId: "trip-other",
      agencyId: "ag-other",
    })
    getTripGroupMock.mockResolvedValueOnce({ id: "trip-other", agency_id: "ag-other" })
    const result = await updateFormFieldAction("f-1", { label: "x" })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error).toBe("Sem permissão para esta ação.")
    }
    expect(repoUpdateFormField).not.toHaveBeenCalled()
  })
})
