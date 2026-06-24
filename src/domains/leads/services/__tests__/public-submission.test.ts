import { describe, it, expect, expectTypeOf } from "vitest"
import { validateRequiredCustomFields, type PublicCustomField } from "../public-submission"
import type { FormFieldType } from "@/domains/trips/schemas/form-field"

const baseField = {
  id: "field-1",
  type: "short_text",
  is_required: false,
} as const

describe("validateRequiredCustomFields", () => {
  it("rejects required multi-choice fields with no selected options", () => {
    const fields: PublicCustomField[] = [
      {
        ...baseField,
        id: "interests",
        type: "multi_choice",
        is_required: true,
      },
    ]

    expect(validateRequiredCustomFields({ interests: [] }, fields)).toEqual({
      success: false,
      missingFieldIds: ["interests"],
    })
  })

  it("accepts required multi-choice fields with at least one selected option", () => {
    const fields: PublicCustomField[] = [
      {
        ...baseField,
        id: "interests",
        type: "multi_choice",
        is_required: true,
      },
    ]

    expect(validateRequiredCustomFields({ interests: ["beach"] }, fields)).toEqual({
      success: true,
      missingFieldIds: [],
    })
  })

  it("accepts a required short_text field (a valid FormFieldType) without throwing", () => {
    const field: PublicCustomField = {
      id: "name",
      type: "short_text",
      is_required: true,
    }

    expect(validateRequiredCustomFields({ name: "Alice" }, [field])).toEqual({
      success: true,
      missingFieldIds: [],
    })
  })
})

describe("PublicCustomField", () => {
  it("narrows `type` to FormFieldType (not the wider `string`)", () => {
    expectTypeOf<PublicCustomField["type"]>().toEqualTypeOf<FormFieldType>()
  })
})
