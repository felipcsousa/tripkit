import { describe, it, expect } from "vitest"
import { accentStyle } from "../branding"

describe("accentStyle", () => {
  it("returns undefined when branding is null", () => {
    expect(accentStyle(null)).toBeUndefined()
  })

  it("returns undefined when branding has no accent", () => {
    expect(accentStyle({ logo: null, accent: null, copy: null })).toBeUndefined()
  })

  it("returns undefined when branding.accent is undefined", () => {
    expect(accentStyle({ logo: null, copy: null })).toBeUndefined()
  })

  it("returns CSS vars when accent is set", () => {
    const style = accentStyle({
      logo: null,
      accent: { bg: "#FFCC24", fg: "#1A1A1A" },
      copy: null,
    })
    expect(style).toEqual({
      "--agency-accent": "#FFCC24",
      "--agency-accent-fg": "#1A1A1A",
    })
  })
})
