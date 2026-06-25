import { describe, it, expect } from "vitest"
import { deriveCustomerStatus, type CustomerStatusInput } from "../../customer-status"

const NOW = new Date("2026-06-23T12:00:00.000Z")

function base(over: Partial<CustomerStatusInput> = {}): CustomerStatusInput {
  return {
    createdAt: "2026-06-01T00:00:00.000Z",
    wonCount: 0,
    lifetimeRevenueCents: 0,
    activeTrip: null,
    ...over,
  }
}

describe("deriveCustomerStatus", () => {
  it("returns 'novo' when created recently and no won trips", () => {
    expect(deriveCustomerStatus(base(), NOW)).toBe("novo")
  })

  it("returns 'novo' even when lastActivityAt is recent and no won trips", () => {
    expect(deriveCustomerStatus(base({ createdAt: "2026-06-10T00:00:00.000Z" }), NOW)).toBe("novo")
  })

  it("returns 'recorrente' when has won trips and no active trip", () => {
    expect(deriveCustomerStatus(base({ wonCount: 1 }), NOW)).toBe("recorrente")
  })

  it("returns 'em-viagem' when active trip is within range", () => {
    expect(
      deriveCustomerStatus(
        base({
          wonCount: 1,
          activeTrip: { departureDate: "2026-06-20", returnDate: "2026-06-30" },
        }),
        NOW,
      ),
    ).toBe("em-viagem")
  })

  it("does not return em-viagem when active trip has already ended", () => {
    expect(
      deriveCustomerStatus(
        base({
          wonCount: 1,
          activeTrip: { departureDate: "2026-06-01", returnDate: "2026-06-10" },
        }),
        NOW,
      ),
    ).toBe("recorrente")
  })

  it("does not return em-viagem when active trip has not started yet", () => {
    expect(
      deriveCustomerStatus(
        base({
          wonCount: 1,
          activeTrip: { departureDate: "2026-08-01", returnDate: "2026-08-15" },
        }),
        NOW,
      ),
    ).toBe("recorrente")
  })

  it("returns 'vip' when lifetime revenue >= 1_000_000 cents (R$ 10.000)", () => {
    expect(
      deriveCustomerStatus(base({ wonCount: 0, lifetimeRevenueCents: 1_000_000 }), NOW),
    ).toBe("vip")
  })

  it("returns 'vip' when 2+ won trips", () => {
    expect(deriveCustomerStatus(base({ wonCount: 2 }), NOW)).toBe("vip")
  })

  it("vip takes precedence over em-viagem", () => {
    expect(
      deriveCustomerStatus(
        base({
          wonCount: 3,
          lifetimeRevenueCents: 5_000_000,
          activeTrip: { departureDate: "2026-06-20", returnDate: "2026-06-30" },
        }),
        NOW,
      ),
    ).toBe("vip")
  })
})
