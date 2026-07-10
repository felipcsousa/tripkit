import { describe, it, expect } from "vitest"
import { normalizePublicBranding } from "../normalize-branding"
import type { PublicBranding } from "../../schemas/branding"

const base: PublicBranding = {
  logo: null,
  accent: null,
}

describe("normalizePublicBranding", () => {
  it("normalizes empty and whitespace copy fields to null", () => {
    const result = normalizePublicBranding({
      ...base,
      copy: {
        success: "",
        closed: "   ",
        deadline_passed: "\t\n",
      },
    })

    expect(result.copy).toEqual({
      success: null,
      closed: null,
      deadline_passed: null,
    })
  })

  it("trims non-empty copy fields", () => {
    const result = normalizePublicBranding({
      ...base,
      copy: {
        success: "  Obrigado!  ",
        closed: " Encerrado ",
        deadline_passed: "Prazo passou",
      },
    })

    expect(result.copy).toEqual({
      success: "Obrigado!",
      closed: "Encerrado",
      deadline_passed: "Prazo passou",
    })
  })

  it("keeps null copy as null", () => {
    const result = normalizePublicBranding({
      ...base,
      copy: null,
    })

    expect(result.copy).toBeNull()
  })
})
