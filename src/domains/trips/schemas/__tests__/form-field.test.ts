import { describe, it, expect } from "vitest"
import { parseFormFieldOptions } from "../form-field"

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
