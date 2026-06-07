import { describe, it, expect } from "vitest"
import { createFormFieldSchema, parseFormFieldOptions } from "../form-field"

describe("parseFormFieldOptions", () => {
  it("returns an empty list when the field is missing (non-choice types)", () => {
    expect(parseFormFieldOptions(null)).toEqual({ ok: true, value: [] })
  })

  it("returns an empty list when the field is the empty string", () => {
    expect(parseFormFieldOptions("")).toEqual({ ok: true, value: [] })
  })

  it("returns ok:true with the parsed list for a well-formed JSON array", () => {
    const raw = JSON.stringify([
      { value: "beach", label: "Praia" },
      { value: "mountain", label: "Montanha" },
    ])
    expect(parseFormFieldOptions(raw)).toEqual({
      ok: true,
      value: [
        { value: "beach", label: "Praia" },
        { value: "mountain", label: "Montanha" },
      ],
    })
  })

  it("returns ok:false for malformed JSON (regression: the old JSON.parse would throw)", () => {
    expect(parseFormFieldOptions("{not json")).toEqual({ ok: false })
    expect(parseFormFieldOptions("[unclosed")).toEqual({ ok: false })
  })

  it("returns ok:false when the JSON parses but the shape is wrong", () => {
    // Not an array
    expect(parseFormFieldOptions(JSON.stringify({ value: "x" }))).toEqual({ ok: false })
    // Array of strings, not objects
    expect(parseFormFieldOptions(JSON.stringify(["a", "b"]))).toEqual({ ok: false })
    // Missing label
    expect(
      parseFormFieldOptions(JSON.stringify([{ value: "x" }]))
    ).toEqual({ ok: false })
  })

  it("returns ok:false when the array exceeds the 50-option cap", () => {
    const raw = JSON.stringify(
      Array.from({ length: 51 }, (_, i) => ({ value: `v${i}`, label: `L${i}` }))
    )
    expect(parseFormFieldOptions(raw)).toEqual({ ok: false })
  })

  it("returns ok:false for non-string form entries (defensive)", () => {
    // FormData values are typically File or string; File shouldn't reach the
    // options field. Verify we don't accidentally stringify arbitrary objects.
    expect(parseFormFieldOptions({} as never)).toEqual({ ok: false })
  })
})

describe("createFormFieldSchema", () => {
  const baseInput = {
    tripGroupId: "00000000-0000-0000-0000-000000000000",
    label: "Sem rótulo",
    placeholder: null,
    helpText: null,
    isRequired: false,
    sortOrder: 0,
  }

  it("accepts a single_choice field with no options (dogfood bug #13 — created empty, options added later in editor)", () => {
    const result = createFormFieldSchema.safeParse({ ...baseInput, type: "single_choice", options: null })
    expect(result.success).toBe(true)
  })

  it("accepts a multi_choice field with no options (same flow as single_choice)", () => {
    const result = createFormFieldSchema.safeParse({ ...baseInput, type: "multi_choice", options: null })
    expect(result.success).toBe(true)
  })

  it("accepts a single_choice field with an empty options array (defensive)", () => {
    const result = createFormFieldSchema.safeParse({ ...baseInput, type: "single_choice", options: [] })
    expect(result.success).toBe(true)
  })

  it("accepts a single_choice field with valid options (regression: existing happy path)", () => {
    const result = createFormFieldSchema.safeParse({
      ...baseInput,
      type: "single_choice",
      options: [{ value: "beach", label: "Praia" }],
    })
    expect(result.success).toBe(true)
  })

  it("rejects a single_choice field with more than 50 options (regression: max cap)", () => {
    const tooMany = Array.from({ length: 51 }, (_, i) => ({ value: `v${i}`, label: `L${i}` }))
    const result = createFormFieldSchema.safeParse({ ...baseInput, type: "single_choice", options: tooMany })
    expect(result.success).toBe(false)
  })

  it("rejects a short_text field when label is empty (regression: required label)", () => {
    const result = createFormFieldSchema.safeParse({ ...baseInput, type: "short_text", label: "" })
    expect(result.success).toBe(false)
  })
})
