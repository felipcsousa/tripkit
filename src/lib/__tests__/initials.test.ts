// @vitest-environment jsdom

import { describe, it, expect } from "vitest"
import { computeInitials } from "../initials"

describe("computeInitials (regression: dogfood bug #5 — sidebar avatar showed wrong letter)", () => {
  it("returns 'TT' for 'Tripkit Tester'", () => {
    expect(computeInitials("Tripkit Tester")).toBe("TT")
  })

  it("returns 'JS' for 'Joao Silva'", () => {
    expect(computeInitials("Joao Silva")).toBe("JS")
  })

  it("returns 'M' for a single-word name 'Madonna'", () => {
    expect(computeInitials("Madonna")).toBe("M")
  })

  it("returns undefined for empty input", () => {
    expect(computeInitials("")).toBeUndefined()
  })

  it("returns undefined for whitespace-only input", () => {
    expect(computeInitials("   ")).toBeUndefined()
  })

  it("trims leading/trailing whitespace before splitting", () => {
    expect(computeInitials("  Ana Lima  ")).toBe("AL")
  })

  it("uses first and last token when there are more than two words", () => {
    expect(computeInitials("Maria de Fatima Silva")).toBe("MS")
  })

  it("uppercases the result", () => {
    expect(computeInitials("ana lima")).toBe("AL")
  })
})
