import { describe, it, expect } from "vitest"
import { whatsappLink } from "../contact"

describe("whatsappLink", () => {
  it("builds a wa.me URL with the 55 country code and a greeting", () => {
    const link = whatsappLink("(34) 99795-5422", "Felipe Sousa")
    expect(link).toMatch(/^https:\/\/wa\.me\/5534997955422\?text=/)
    expect(decodeURIComponent(link)).toContain("Oi Felipe, tudo bem?")
  })
})
