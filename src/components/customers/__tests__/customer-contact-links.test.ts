import { describe, it, expect } from "vitest"
import { buildMailHref, buildTelHref, buildWhatsAppHref } from "../customer-contact-links"
import type { CustomerView } from "@/domains/travelers"

const baseCustomer: CustomerView = {
  id: "11111111-1111-4111-8111-111111111111",
  fullName: "Maria Silva",
  email: "maria@example.com",
  phone: "+55 (11) 98888-1234",
  agencyId: "a-1",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-06-01T00:00:00.000Z",
  submissionsCount: 0,
  wonCount: 0,
  lifetimeRevenueCents: 0,
  lastActivityAt: null,
  status: "novo",
}

describe("buildMailHref", () => {
  it("returns a mailto: URL with the customer's email", () => {
    // `@` and `.` are kept unencoded per RFC 6068; only dangerous
    // characters (CRLF, `?`, `<`, `>`) are percent-encoded.
    expect(buildMailHref(baseCustomer)).toBe("mailto:maria@example.com")
  })

  it("encodes CRLF in the address so a hostile email cannot inject extra mail headers", () => {
    // A CRLF in the address lets a caller append a Bcc: header (or
    // worse) to the resulting mailto: URI. Percent-encoding %0D%0A
    // stops that at the href boundary.
    const hostile = {
      ...baseCustomer,
      email: "victim@example.com\r\nBcc: attacker@example.com",
    }
    const href = buildMailHref(hostile)
    expect(href).not.toMatch(/\r/)
    expect(href).not.toMatch(/\n/)
    expect(href).toContain("%0D%0A")
  })

  it("encodes a leading '?' so the address cannot smuggle a query string", () => {
    const hostile = { ...baseCustomer, email: "victim@example.com?subject=Owned" }
    const href = buildMailHref(hostile)
    expect(href).not.toContain("?subject=Owned")
    expect(href).toContain("%3F")
  })
})

describe("buildTelHref", () => {
  it("strips whitespace from the phone before composing tel:", () => {
    expect(buildTelHref(baseCustomer)).toBe("tel:+55(11)98888-1234")
  })

  it("returns null when phone is missing", () => {
    expect(buildTelHref({ ...baseCustomer, phone: "" })).toBeNull()
  })
})

describe("buildWhatsAppHref", () => {
  it("strips non-digits from phone and uses wa.me format", () => {
    const href = buildWhatsAppHref(baseCustomer)
    expect(href).not.toBeNull()
    expect(href).toContain("wa.me/5511988881234")
    expect(href).not.toContain("(")
    expect(href).not.toContain(" ")
    expect(href).not.toContain("+")
  })

  it("encodes the first-name greeting in the text query parameter", () => {
    const href = buildWhatsAppHref(baseCustomer)
    expect(href).toContain("text=")
    expect(href).toContain("Ol%C3%A1%20Maria")
  })

  it("round-trips accented first names without dropping characters", () => {
    const jose = { ...baseCustomer, fullName: "José Silva", phone: "5511988881234" }
    const href = buildWhatsAppHref(jose)
    // The greeting must contain the accented first name, not a stripped
    // or mangled version. Olá José → Ol%C3%A1%20Jos%C3%A9.
    expect(href).toContain("Ol%C3%A1%20Jos%C3%A9")
  })

  it("returns null when phone has no digits", () => {
    expect(buildWhatsAppHref({ ...baseCustomer, phone: "abc" })).toBeNull()
  })

  it("returns null when phone is missing entirely (legacy rows)", () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(buildWhatsAppHref({ ...baseCustomer, phone: undefined as any })).toBeNull()
  })

  it("falls back to the full name when there is no space separator", () => {
    const noSpace = { ...baseCustomer, fullName: "Cher", phone: "5511" }
    const href = buildWhatsAppHref(noSpace)
    expect(href).toContain("Ol%C3%A1%20Cher")
  })
})