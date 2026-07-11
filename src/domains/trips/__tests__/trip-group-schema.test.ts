import { describe, it, expect } from "vitest"
import { createTripGroupSchema, updateTripGroupSchema } from "../schemas/trip-group"

describe("createTripGroupSchema PT-BR messages", () => {
  it("returns PT-BR message for name too short", () => {
    const result = createTripGroupSchema.safeParse({
      name: "a", destination: "Paris",
      departureDate: new Date("2026-08-01"), returnDate: new Date("2026-08-15"),
      totalSpots: 10, pricePerPersonCents: 5000,
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      const nameIssue = result.error.issues.find((i) => i.path[0] === "name")
      expect(nameIssue?.message).toBe("Informe um nome com pelo menos 2 caracteres.")
    }
  })

  it("returns PT-BR message for destination too short", () => {
    const result = createTripGroupSchema.safeParse({
      name: "Europa", destination: "P",
      departureDate: new Date("2026-08-01"), returnDate: new Date("2026-08-15"),
      totalSpots: 10, pricePerPersonCents: 5000,
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      const destIssue = result.error.issues.find((i) => i.path[0] === "destination")
      expect(destIssue?.message).toBe("Informe um destino com pelo menos 2 caracteres.")
    }
  })

  it("returns PT-BR message for invalid departure date", () => {
    const result = createTripGroupSchema.safeParse({
      name: "Europa", destination: "Paris",
      departureDate: new Date(""), returnDate: new Date("2026-08-15"),
      totalSpots: 10, pricePerPersonCents: 5000,
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      const depIssue = result.error.issues.find((i) => i.path[0] === "departureDate")
      expect(depIssue?.message).toBe("Informe uma data de ida válida.")
    }
  })

  it("returns PT-BR message for invalid return date", () => {
    const result = createTripGroupSchema.safeParse({
      name: "Europa", destination: "Paris",
      departureDate: new Date("2026-08-01"), returnDate: new Date(""),
      totalSpots: 10, pricePerPersonCents: 5000,
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      const retIssue = result.error.issues.find((i) => i.path[0] === "returnDate")
      expect(retIssue?.message).toBe("Informe uma data de volta válida.")
    }
  })

  it("returns PT-BR message for totalSpots below 1", () => {
    const result = createTripGroupSchema.safeParse({
      name: "Europa", destination: "Paris",
      departureDate: new Date("2026-08-01"), returnDate: new Date("2026-08-15"),
      totalSpots: 0, pricePerPersonCents: 5000,
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      const spotsIssue = result.error.issues.find((i) => i.path[0] === "totalSpots")
      expect(spotsIssue?.message).toBe("Informe pelo menos 1 vaga.")
    }
  })

  it("returns PT-BR message for pricePerPersonCents below 1", () => {
    const result = createTripGroupSchema.safeParse({
      name: "Europa", destination: "Paris",
      departureDate: new Date("2026-08-01"), returnDate: new Date("2026-08-15"),
      totalSpots: 10, pricePerPersonCents: 0,
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      const priceIssue = result.error.issues.find((i) => i.path[0] === "pricePerPersonCents")
      expect(priceIssue?.message).toBe("Informe um valor por pessoa maior que zero.")
    }
  })

  it("returns PT-BR date-order message when return is before departure", () => {
    const result = createTripGroupSchema.safeParse({
      name: "Europa", destination: "Paris",
      departureDate: new Date("2026-08-15"), returnDate: new Date("2026-08-01"),
      totalSpots: 10, pricePerPersonCents: 5000,
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      const retIssue = result.error.issues.find((i) => i.path[0] === "returnDate")
      expect(retIssue?.message).toBe("A volta precisa ser no mesmo dia ou depois da ida.")
    }
  })

  it("passes when all fields are valid", () => {
    const result = createTripGroupSchema.safeParse({
      name: "Europa 2026", destination: "Paris",
      departureDate: new Date("2026-08-01"), returnDate: new Date("2026-08-15"),
      totalSpots: 20, pricePerPersonCents: 5000,
    })
    expect(result.success).toBe(true)
  })
})

describe("updateTripGroupSchema PT-BR messages", () => {
  it("returns PT-BR message for name too short when provided", () => {
    const result = updateTripGroupSchema.safeParse({
      id: "00000000-0000-4000-8000-000000000001",
      name: "a",
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      const nameIssue = result.error.issues.find((i) => i.path[0] === "name")
      expect(nameIssue?.message).toBe("Informe um nome com pelo menos 2 caracteres.")
    }
  })

  it("returns PT-BR message for totalSpots below 1 when provided", () => {
    const result = updateTripGroupSchema.safeParse({
      id: "00000000-0000-4000-8000-000000000001",
      totalSpots: 0,
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      const spotsIssue = result.error.issues.find((i) => i.path[0] === "totalSpots")
      expect(spotsIssue?.message).toBe("Informe pelo menos 1 vaga.")
    }
  })

  it("returns PT-BR date-order message when return is before departure", () => {
    const result = updateTripGroupSchema.safeParse({
      id: "00000000-0000-4000-8000-000000000001",
      departureDate: new Date("2026-08-15"),
      returnDate: new Date("2026-08-01"),
    })
    expect(result.success).toBe(false)
    if (!result.success) {
      const retIssue = result.error.issues.find((i) => i.path[0] === "returnDate")
      expect(retIssue?.message).toBe("A volta precisa ser no mesmo dia ou depois da ida.")
    }
  })

  it("passes when all fields are valid", () => {
    const result = updateTripGroupSchema.safeParse({
      id: "00000000-0000-4000-8000-000000000001",
      name: "Updated Trip",
      destination: "Paris",
      departureDate: new Date("2026-10-01"),
      returnDate: new Date("2026-10-10"),
      totalSpots: 20,
      pricePerPersonCents: 5000,
    })
    expect(result.success).toBe(true)
  })
})
