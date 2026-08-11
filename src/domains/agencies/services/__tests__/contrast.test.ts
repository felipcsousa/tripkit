import { describe, it, expect } from "vitest"
import {
  computeAccentForeground,
  contrastRatio,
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
    expect(computeAccentForeground("#FFCC24")).toBe("#1A1A1A") // Sherdb yellow
    expect(computeAccentForeground("#FCFAF4")).toBe("#1A1A1A") // Sherdb bg
    expect(computeAccentForeground("#4ADE80")).toBe("#1A1A1A") // medium-light green (luma ~0.55)
  })

  it("returns the higher-contrast candidate for mid-luminance grays (max-contrast rule)", () => {
    // The function picks the candidate with the higher contrast ratio
    // against the background — NOT a luminance threshold. For mid-grays
    // the off-black candidate wins because the off-black/background gap
    // is larger than the white/background gap.
    const bg = "#808080"
    const fg = computeAccentForeground(bg)
    // The selected candidate must have the higher contrast ratio.
    const whiteContrast = contrastRatio("#FFFFFF", bg)
    const offBlackContrast = contrastRatio("#1A1A1A", bg)
    const picked = fg === "#FFFFFF" ? whiteContrast : offBlackContrast
    const notPicked = fg === "#FFFFFF" ? offBlackContrast : whiteContrast
    expect(picked).toBeGreaterThan(notPicked)
    // Pin the chosen candidate for #808080 so a future regression to
    // a luminance-threshold rule would fail.
    expect(computeAccentForeground("#808080")).toBe("#1A1A1A")
    // #E0E0E0 is light; off-black still wins.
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
