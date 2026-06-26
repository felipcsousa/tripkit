import { describe, it, expect, vi, beforeEach } from "vitest"

const insertFormFieldMock = vi.fn()
const updateFormFieldMock = vi.fn()
const softDeleteFormFieldMock = vi.fn()
const restoreFormFieldMock = vi.fn()
const selectFormFieldsByTripMock = vi.fn()
const countSubmissionsByFieldMock = vi.fn()
const revalidatePathMock = vi.fn()

vi.mock("server-only", () => ({}))
vi.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => revalidatePathMock(...args),
}))
vi.mock("../../repositories/form-fields", () => ({
  insertFormField: (...args: unknown[]) => insertFormFieldMock(...args),
  updateFormField: (...args: unknown[]) => updateFormFieldMock(...args),
  softDeleteFormField: (...args: unknown[]) => softDeleteFormFieldMock(...args),
  restoreFormField: (...args: unknown[]) => restoreFormFieldMock(...args),
  selectFormFieldsByTrip: (...args: unknown[]) => selectFormFieldsByTripMock(...args),
  countSubmissionsByField: (...args: unknown[]) => countSubmissionsByFieldMock(...args),
}))

import {
  addFormField,
  archiveFormField,
  editFormField,
  getActiveFormFields,
  getFormFields,
  reinstateFormField,
  reorderFormFields,
} from "../form-fields"

const TRIP_GROUP_ID = "00000000-0000-4000-8000-000000000001"
const FIELD_ID = "11111111-1111-4111-8111-111111111111"

const validCreateInput = {
  tripGroupId: TRIP_GROUP_ID,
  type: "short_text" as const,
  label: "Your full name",
  placeholder: null,
  helpText: null,
  isRequired: true,
  sortOrder: 0,
  options: null,
}

describe("form-fields service", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe("addFormField", () => {
    it("inserts a form field and revalidates the trip layout", async () => {
      insertFormFieldMock.mockResolvedValue({ id: FIELD_ID })

      const row = await addFormField(validCreateInput)

      expect(insertFormFieldMock).toHaveBeenCalledWith({
        trip_group_id: TRIP_GROUP_ID,
        type: "short_text",
        label: "Your full name",
        placeholder: null,
        help_text: null,
        is_required: true,
        sort_order: 0,
        options: null,
      })
      expect(row.id).toBe(FIELD_ID)
      expect(revalidatePathMock).toHaveBeenCalledWith(`/trips/${TRIP_GROUP_ID}`, "layout")
    })

    it("rejects when label is missing (Zod min length 1)", async () => {
      await expect(
        addFormField({
          ...validCreateInput,
          label: "",
        })
      ).rejects.toThrow()
      expect(insertFormFieldMock).not.toHaveBeenCalled()
    })
  })

  describe("editFormField", () => {
    it("updates the field and revalidates the trip layout", async () => {
      updateFormFieldMock.mockResolvedValue({ id: FIELD_ID, label: "New label" })

      const result = await editFormField({
        id: FIELD_ID,
        tripGroupId: TRIP_GROUP_ID,
        label: "New label",
      })

      expect(updateFormFieldMock).toHaveBeenCalledWith(
        FIELD_ID,
        expect.objectContaining({ label: "New label" })
      )
      expect(result.label).toBe("New label")
      expect(revalidatePathMock).toHaveBeenCalledWith(`/trips/${TRIP_GROUP_ID}`, "layout")
    })

    it("forwards every patchable field to the repository (covers all branches)", async () => {
      updateFormFieldMock.mockResolvedValue({ id: FIELD_ID })

      await editFormField({
        id: FIELD_ID,
        tripGroupId: TRIP_GROUP_ID,
        type: "long_text",
        label: "Updated",
        placeholder: "hint",
        helpText: "a tip",
        isRequired: true,
        sortOrder: 5,
        options: [{ value: "v1", label: "V1" }],
      })

      expect(updateFormFieldMock).toHaveBeenCalledWith(FIELD_ID, {
        type: "long_text",
        label: "Updated",
        placeholder: "hint",
        help_text: "a tip",
        is_required: true,
        sort_order: 5,
        options: [{ value: "v1", label: "V1" }],
      })
    })

    it("skips omitted fields from the patch (omitted vs explicit — regression for partial-edit bug)", async () => {
      updateFormFieldMock.mockResolvedValue({ id: FIELD_ID })

      await editFormField({
        id: FIELD_ID,
        tripGroupId: TRIP_GROUP_ID,
        label: "Only label",
      })

      // Only `label` is intentionally set. Other fields must NOT be
      // forwarded — even with their Zod defaults — because that would
      // overwrite the existing column on a partial edit. The previous
      // behavior shipped `is_required: false` on every label-only
      // update, which silently flipped required fields to optional.
      expect(updateFormFieldMock).toHaveBeenCalledWith(FIELD_ID, {
        label: "Only label",
      })
    })

    it("forwards explicitly-provided fields including explicit false (regression for omit vs explicit)", async () => {
      updateFormFieldMock.mockResolvedValue({ id: FIELD_ID })

      await editFormField({
        id: FIELD_ID,
        tripGroupId: TRIP_GROUP_ID,
        label: "New label",
        isRequired: false,
      })

      expect(updateFormFieldMock).toHaveBeenCalledWith(FIELD_ID, {
        label: "New label",
        is_required: false,
      })
    })

    it("throws when tripGroupId is missing (required for the revalidate path)", async () => {
      await expect(
        editFormField({
          id: FIELD_ID,
          label: "New label",
        })
      ).rejects.toThrow(/tripGroupId required for edit/)
      expect(updateFormFieldMock).not.toHaveBeenCalled()
    })
  })

  describe("archiveFormField", () => {
    it("soft-deletes the field and revalidates the trip layout", async () => {
      softDeleteFormFieldMock.mockResolvedValue(undefined)

      await archiveFormField(FIELD_ID, TRIP_GROUP_ID)

      expect(softDeleteFormFieldMock).toHaveBeenCalledWith(FIELD_ID)
      expect(revalidatePathMock).toHaveBeenCalledWith(`/trips/${TRIP_GROUP_ID}`, "layout")
    })
  })

  describe("reinstateFormField", () => {
    it("restores the field and revalidates the trip layout", async () => {
      restoreFormFieldMock.mockResolvedValue(undefined)

      await reinstateFormField(FIELD_ID, TRIP_GROUP_ID)

      expect(restoreFormFieldMock).toHaveBeenCalledWith(FIELD_ID)
      expect(revalidatePathMock).toHaveBeenCalledWith(`/trips/${TRIP_GROUP_ID}`, "layout")
    })
  })

  describe("reorderFormFields", () => {
    it("updates sort_order sequentially and revalidates the trip layout", async () => {
      updateFormFieldMock.mockResolvedValue({ id: FIELD_ID })

      const ids = [
        "11111111-1111-4111-8111-111111111111",
        "22222222-2222-4222-8222-222222222222",
        "33333333-3333-4333-8333-333333333333",
      ]
      await reorderFormFields(TRIP_GROUP_ID, ids)

      expect(updateFormFieldMock).toHaveBeenCalledTimes(3)
      expect(updateFormFieldMock).toHaveBeenNthCalledWith(
        1,
        "11111111-1111-4111-8111-111111111111",
        { sort_order: 0 }
      )
      expect(updateFormFieldMock).toHaveBeenNthCalledWith(
        2,
        "22222222-2222-4222-8222-222222222222",
        { sort_order: 1 }
      )
      expect(updateFormFieldMock).toHaveBeenNthCalledWith(
        3,
        "33333333-3333-4333-8333-333333333333",
        { sort_order: 2 }
      )
      expect(revalidatePathMock).toHaveBeenCalledWith(`/trips/${TRIP_GROUP_ID}`, "layout")
    })

    it("rejects an empty orderedIds array", async () => {
      await expect(reorderFormFields(TRIP_GROUP_ID, [])).rejects.toThrow()
      expect(updateFormFieldMock).not.toHaveBeenCalled()
    })

    it("rejects a non-uuid tripGroupId", async () => {
      await expect(
        reorderFormFields("not-a-uuid", [FIELD_ID])
      ).rejects.toThrow()
      expect(updateFormFieldMock).not.toHaveBeenCalled()
    })
  })

  describe("getActiveFormFields", () => {
    it("queries non-deleted fields by tripGroupId", async () => {
      selectFormFieldsByTripMock.mockResolvedValue([])

      await getActiveFormFields(TRIP_GROUP_ID)

      expect(selectFormFieldsByTripMock).toHaveBeenCalledWith(TRIP_GROUP_ID, false)
    })
  })

  describe("getFormFields", () => {
    it("combines fields with per-field submission counts", async () => {
      const fieldA = { id: "f-a", label: "A" }
      const fieldB = { id: "f-b", label: "B" }
      selectFormFieldsByTripMock.mockResolvedValue([fieldA, fieldB])
      countSubmissionsByFieldMock.mockResolvedValue({ "f-a": 2 })

      const result = await getFormFields(TRIP_GROUP_ID)

      expect(result).toEqual([
        { ...fieldA, responseCount: 2 },
        { ...fieldB, responseCount: 0 },
      ])
    })
  })
})
