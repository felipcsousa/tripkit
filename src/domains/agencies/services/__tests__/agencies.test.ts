import { describe, it, expect, vi } from "vitest"

vi.mock("server-only", () => ({}))

import {
  normalizeBranding,
  applyAccentContrast,
} from "../agencies"

describe("normalizeBranding", () => {
  it("returns default empty branding for {}", () => {
    const result = normalizeBranding({})
    expect(result).toEqual({
      logo: null,
      accent: null,
      copy: null,
    })
  })

  it("preserves explicit nulls", () => {
    const result = normalizeBranding({
      logo: null,
      accent: null,
      copy: null,
    })
    expect(result).toEqual({ logo: null, accent: null, copy: null })
  })

  it("passes through valid partial branding", () => {
    const result = normalizeBranding({
      accent: { bg: "#FFCC24", fg: "#1A1A1A" },
    })
    expect(result.accent).toEqual({ bg: "#FFCC24", fg: "#1A1A1A" })
    expect(result.logo).toBeNull()
    expect(result.copy).toBeNull()
  })
})

describe("applyAccentContrast", () => {
  it("adds fg if missing", () => {
    const result = applyAccentContrast({
      logo: null,
      accent: { bg: "#000000", fg: "#000000" },
      copy: null,
    })
    expect(result.accent?.fg).toBe("#FFFFFF")
  })

  it("keeps valid fg", () => {
    const result = applyAccentContrast({
      logo: null,
      accent: { bg: "#FFCC24", fg: "#1A1A1A" },
      copy: null,
    })
    expect(result.accent?.fg).toBe("#1A1A1A")
  })

  it("no-ops when accent is null", () => {
    const result = applyAccentContrast({
      logo: null,
      accent: null,
      copy: null,
    })
    expect(result.accent).toBeNull()
  })
})
