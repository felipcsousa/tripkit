import { describe, it, expect } from "vitest"
import {
  computeAccentForeground,
  isLowContrastPair,
} from "../contrast"

describe("computeAccentForeground", () => {
  it("returns white (#FFFFFF) for dark backgrounds", () => {
    expect(computeAccentForeground("#000000")).toBe("#FFFFFF")
    expect(computeAccentForeground("#1A1A1A")).toBe("#FFFFFF")
    expect(computeAccentForeground("#0F2A44")).toBe("#FFFFFF") // dark blue
    expect(computeAccentForeground("#5B0F0F")).toBe("#FFFFFF") // dark red
  })

  it("returns off-black (#1A1A1A) for light backgrounds", () => {
    expect(computeAccentForeground("#FFFFFF")).toBe("#1A1A1A")
    expect(computeAccentForeground("#FFCC24")).toBe("#1A1A1A") // tripkit yellow
    expect(computeAccentForeground("#FCFAF4")).toBe("#1A1A1A") // tripkit bg
    expect(computeAccentForeground("#4ADE80")).toBe("#1A1A1A") // medium-light green (luma ~0.55)
  })

  it("handles edge cases around luma 0.5", () => {
    // #808080 = gray, luma ~0.18 → white
    expect(computeAccentForeground("#808080")).toBe("#FFFFFF")
    // #E0E0E0 = lighter, luma ~0.66 → black
    expect(computeAccentForeground("#E0E0E0")).toBe("#1A1A1A")
  })

  it("is case-insensitive on input hex", () => {
    expect(computeAccentForeground("#ffcc24")).toBe("#1A1A1A")
    expect(computeAccentForeground("#FFCC24")).toBe("#1A1A1A")
  })

  it("always returns uppercase output", () => {
    expect(computeAccentForeground("#000000")).toMatch(/^#[0-9A-F]{6}$/)
    expect(computeAccentForeground("#FFFFFF")).toMatch(/^#[0-9A-F]{6}$/)
  })
})

describe("isLowContrastPair", () => {
  it("flags #16A34A with white fg as low contrast for AA text", () => {
    expect(isLowContrastPair("#FFFFFF", "#16A34A")).toBe(true)
  })

  it("accepts #111111 on #FFCC24", () => {
    expect(isLowContrastPair("#111111", "#FFCC24")).toBe(false)
  })
})
