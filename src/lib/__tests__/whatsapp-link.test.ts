import { describe, it, expect } from "vitest"
import {
  buildWhatsAppUrl,
  normalizeBrazilianPhone,
  buildWhatsAppUrlStrict,
} from "../whatsapp-link"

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

describe("normalizeBrazilianPhone", () => {
  it("returns the prefixed mobile when given a clean 11-digit BR mobile", () => {
    expect(normalizeBrazilianPhone("(11) 99999-8888")).toBe("5511999998888")
  })

  it("returns the prefixed landline when given a clean 10-digit BR landline", () => {
    expect(normalizeBrazilianPhone("11 3333-4444")).toBe("551133334444")
  })

  it("returns the digits untouched when already country-coded (12 digits)", () => {
    expect(normalizeBrazilianPhone("+55 11 99999-8888")).toBe("5511999998888")
  })

  it("returns the digits untouched for international non-BR numbers", () => {
    expect(normalizeBrazilianPhone("+44 20 7946 0958")).toBe("442079460958")
  })

  it("rejects short numbers (under 10 digits)", () => {
    expect(normalizeBrazilianPhone("1234567")).toBeNull()
  })

  it("rejects empty or non-digit input", () => {
    expect(normalizeBrazilianPhone("")).toBeNull()
    expect(normalizeBrazilianPhone("abc")).toBeNull()
  })

  it("rejects 11-digit inputs whose 3rd digit is not 9 (malformed BR mobile)", () => {
    expect(normalizeBrazilianPhone("11 12345-6789")).toBeNull()
  })
})

describe("buildWhatsAppUrlStrict", () => {
  it("returns the same URL as buildWhatsAppUrl for a valid BR mobile", () => {
    const url = buildWhatsAppUrlStrict({ phone: "(11) 99999-8888", message: "Oi" })
    expect(url).toBe("https://wa.me/5511999998888?text=Oi")
  })

  it("returns null for a malformed BR mobile (11 digits, 3rd not 9)", () => {
    expect(buildWhatsAppUrlStrict({ phone: "11 12345-6789", message: "Oi" })).toBeNull()
  })

  it("returns null for an under-10-digit input", () => {
    expect(buildWhatsAppUrlStrict({ phone: "1234567", message: "Oi" })).toBeNull()
  })

  it("accepts a 12-digit country-coded BR number and forwards it untouched", () => {
    const url = buildWhatsAppUrlStrict({
      phone: "+55 11 99999-8888",
      message: "Oi",
    })
    expect(url).toBe("https://wa.me/5511999998888?text=Oi")
  })

  it("accepts a 13-digit non-BR international number and forwards it untouched", () => {
    const url = buildWhatsAppUrlStrict({
      phone: "+44 20 7946 0958",
      message: "Hi",
    })
    expect(url).toBe("https://wa.me/442079460958?text=Hi")
  })

  it("accepts a 10-digit BR landline and prepends 55", () => {
    const url = buildWhatsAppUrlStrict({
      phone: "(11) 3333-4444",
      message: "Oi",
    })
    expect(url).toBe("https://wa.me/551133334444?text=Oi")
  })

  it("documents the divergence: loose accepts 11-digit w/o 3rd-digit check; strict rejects", () => {
    // "11 12345-6789" is an 11-digit number whose 3rd digit is not 9,
    // so it is not a valid BR mobile. The loose helper (used by the
    // other 4 production flows) accepts by design; the strict helper
    // (used in messaging) rejects. This test pins the divergence so
    // either side can change only with deliberate review.
    const malformed = "11 12345-6789"
    expect(buildWhatsAppUrl({ phone: malformed, message: "Oi" })).not.toBeNull()
    expect(buildWhatsAppUrlStrict({ phone: malformed, message: "Oi" })).toBeNull()
  })
})
