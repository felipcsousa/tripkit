import { describe, it, expect, vi, beforeEach } from "vitest"

const mocks = vi.hoisted(() => ({
  requireAgencyContext: vi.fn(),
  getTripGroup: vi.fn(),
  selectFormFieldOwnership: vi.fn(),
  addFormField: vi.fn(),
  editFormField: vi.fn(),
  archiveFormField: vi.fn(),
  reinstateFormField: vi.fn(),
  revalidatePath: vi.fn(),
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
  getTripGroup: (...args: unknown[]) => mocks.getTripGroup(...args),
}))
vi.mock("@/domains/trips/services/form-fields", () => ({
  addFormField: (...args: unknown[]) => mocks.addFormField(...args),
  archiveFormField: (...args: unknown[]) => mocks.archiveFormField(...args),
  editFormField: (...args: unknown[]) => mocks.editFormField(...args),
  reinstateFormField: (...args: unknown[]) => mocks.reinstateFormField(...args),
  reorderFormFields: vi.fn(),
}))
vi.mock("@/domains/trips/repositories/form-fields", () => ({
  selectFormFieldOwnership: (...args: unknown[]) =>
    mocks.selectFormFieldOwnership(...args),
  updateFormField: vi.fn(),
}))
vi.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => mocks.revalidatePath(...args),
}))

import {
  addFormFieldAction,
  archiveFormFieldAction,
  editFormFieldAction,
  reinstateFormFieldAction,
} from "@/domains/trips/actions"

const TRIP_ID = "00000000-0000-0000-0000-000000000000"

describe("addFormFieldAction (new signature)", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.requireAgencyContext.mockResolvedValue({
      userId: "u-1",
      agencyId: "agency-1",
      role: "owner",
    })
    mocks.getTripGroup.mockResolvedValue({ id: TRIP_ID, agency_id: "agency-1" })
    mocks.selectFormFieldOwnership.mockResolvedValue({
      id: "f-1",
      tripGroupId: TRIP_ID,
      agencyId: "agency-1",
    })
    mocks.addFormField.mockResolvedValue({
      id: "f-1",
      trip_group_id: TRIP_ID,
      type: "short_text",
      label: "Sem rótulo",
      sort_order: 0,
      is_required: false,
      placeholder: null,
      help_text: null,
      options: null,
      deleted_at: null,
      created_at: "2026-06-07T00:00:00Z",
      updated_at: "2026-06-07T00:00:00Z",
    })
  })

  it("creates a field with type and sortOrder, defaulting label to 'Sem rótulo'", async () => {
    const result = await addFormFieldAction({
      tripId: TRIP_ID,
      type: "short_text",
      sortOrder: 0,
    })
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.field.id).toBe("f-1")
      expect(result.field.type).toBe("short_text")
    }
    expect(mocks.addFormField).toHaveBeenCalledWith(
      expect.objectContaining({
        tripGroupId: TRIP_ID,
        type: "short_text",
        label: "Sem rótulo",
        sortOrder: 0,
      }),
    )
  })

  it("returns a localized error on failure", async () => {
    mocks.addFormField.mockRejectedValueOnce(new Error("db down"))
    const result = await addFormFieldAction({
      tripId: TRIP_ID,
      type: "email",
      sortOrder: 1,
    })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toBe("Não foi possível adicionar o campo.")
  })

  it("creates a single_choice field even when no options are provided (dogfood bug #13: schema was rejecting initial create)", async () => {
    mocks.addFormField.mockResolvedValueOnce({
      id: "f-2",
      trip_group_id: TRIP_ID,
      type: "single_choice",
      label: "Sem rótulo",
      sort_order: 2,
      is_required: false,
      placeholder: null,
      help_text: null,
      options: null,
      deleted_at: null,
      created_at: "2026-06-07T00:00:00Z",
      updated_at: "2026-06-07T00:00:00Z",
    })
    const result = await addFormFieldAction({
      tripId: TRIP_ID,
      type: "single_choice",
      sortOrder: 2,
    })
    expect(result.ok).toBe(true)
  })

  it("creates a multi_choice field even when no options are provided (same flow as single_choice)", async () => {
    mocks.addFormField.mockResolvedValueOnce({
      id: "f-3",
      trip_group_id: TRIP_ID,
      type: "multi_choice",
      label: "Sem rótulo",
      sort_order: 3,
      is_required: false,
      placeholder: null,
      help_text: null,
      options: null,
      deleted_at: null,
      created_at: "2026-06-07T00:00:00Z",
      updated_at: "2026-06-07T00:00:00Z",
    })
    const result = await addFormFieldAction({
      tripId: TRIP_ID,
      type: "multi_choice",
      sortOrder: 3,
    })
    expect(result.ok).toBe(true)
  })

  it("forbids members from adding fields (H5/H6)", async () => {
    const { AgencyRoleError } = await import("@/domains/_shared/errors")
    mocks.requireAgencyContext.mockRejectedValueOnce(
      new AgencyRoleError("Sem permissão para esta ação."),
    )
    const result = await addFormFieldAction({
      tripId: TRIP_ID,
      type: "short_text",
      sortOrder: 0,
    })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toBe("Sem permissão para esta ação.")
    expect(mocks.addFormField).not.toHaveBeenCalled()
  })

  it("rejects a cross-trip field ID during edit (H5/H6)", async () => {
    mocks.selectFormFieldOwnership.mockResolvedValueOnce({
      id: "f-other",
      tripGroupId: "trip-other",
      agencyId: "agency-1",
    })

    const formData = new FormData()
    formData.set("id", "f-other")
    await expect(editFormFieldAction(TRIP_ID, null, formData)).resolves.toEqual({
      error: "Sem permissão para esta ação.",
    })
    expect(mocks.editFormField).not.toHaveBeenCalled()
  })

  it.each([
    ["archive", (fieldId: string) => archiveFormFieldAction(TRIP_ID, fieldId)],
    ["reinstate", (fieldId: string) => reinstateFormFieldAction(TRIP_ID, fieldId)],
  ])("rejects a cross-trip field ID during %s (H5/H6)", async (_name, action) => {
    mocks.selectFormFieldOwnership.mockResolvedValueOnce({
      id: "f-other",
      tripGroupId: "trip-other",
      agencyId: "agency-1",
    })

    await expect(action("f-other")).rejects.toThrow("Sem permissão para esta ação.")
    expect(mocks.archiveFormField).not.toHaveBeenCalled()
    expect(mocks.reinstateFormField).not.toHaveBeenCalled()
  })
})
