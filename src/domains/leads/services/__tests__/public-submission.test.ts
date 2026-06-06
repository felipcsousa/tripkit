import { describe, it, expect } from "vitest"
import { validateRequiredCustomFields } from "../public-submission"

const baseField = {
  id: "field-1",
  type: "text",
  label: "Campo",
  is_required: false,
}

describe("validateRequiredCustomFields", () => {
  it("rejects required multi-choice fields with no selected options", () => {
    const fields = [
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
    const fields = [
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
})
