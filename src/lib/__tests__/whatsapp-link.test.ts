import { describe, it, expect } from "vitest"
import { buildWhatsAppUrl } from "../whatsapp-link"

describe("buildWhatsAppUrl", () => {
  it("prepends the 55 country code to a 10-digit BR landline number", () => {
    const url = buildWhatsAppUrl({ phone: "1133334444", message: "Oi" })
    expect(url).toBe("https://wa.me/551133334444?text=Oi")
  })

  it("prepends the 55 country code to an 11-digit BR mobile number", () => {
    const url = buildWhatsAppUrl({ phone: "11999998888", message: "Oi" })
    expect(url).toBe("https://wa.me/5511999998888?text=Oi")
  })

  it("does not prepend 55 when the phone already carries a country code (13 digits)", () => {
    const url = buildWhatsAppUrl({ phone: "5511999998888", message: "Oi" })
    expect(url).toBe("https://wa.me/5511999998888?text=Oi")
  })

  it("returns null when the phone has no digits", () => {
    expect(buildWhatsAppUrl({ phone: "", message: "Oi" })).toBeNull()
  })

  it("strips non-digit characters before normalizing", () => {
    const url = buildWhatsAppUrl({ phone: "+55 (11) 99999-8888", message: "Oi" })
    expect(url).toBe("https://wa.me/5511999998888?text=Oi")
  })

  it("URL-encodes the message (accents and spaces survive transit)", () => {
    const url = buildWhatsAppUrl({ phone: "11999998888", message: "Olá José, tudo bem?" })
    expect(url).toContain("text=")
    expect(url).toContain("Ol%C3%A1%20Jos%C3%A9")
  })
})
