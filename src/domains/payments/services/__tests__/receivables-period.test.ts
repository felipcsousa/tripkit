import { describe, it, expect } from "vitest"
import { receivablesPeriodRange, type ReceivablesPeriod } from "../receivables-period"

const T = new Date("2026-06-15T12:00:00Z")

function iso(d: Date | undefined): string | undefined {
  return d ? d.toISOString().slice(0, 10) : undefined
}

describe("receivablesPeriodRange", () => {
  it("'next30' spans today → today+30d", () => {
    const r = receivablesPeriodRange("next30", T)
    expect(iso(r.dateFrom)).toBe("2026-06-15")
    expect(iso(r.dateTo)).toBe("2026-07-15")
  })

  it("'month' spans the first → last day of the current month", () => {
    const r = receivablesPeriodRange("month", T)
    expect(iso(r.dateFrom)).toBe("2026-06-01")
    expect(iso(r.dateTo)).toBe("2026-06-30")
  })

  it("'all' returns no bounds (undefined dateFrom/dateTo)", () => {
    const r = receivablesPeriodRange("all", T)
    expect(r.dateFrom).toBeUndefined()
    expect(r.dateTo).toBeUndefined()
  })

  it("handles month-end overflow (February in a non-leap year)", () => {
    const feb = new Date("2027-02-10T12:00:00Z")
    const r = receivablesPeriodRange("month", feb)
    expect(iso(r.dateFrom)).toBe("2027-02-01")
    expect(iso(r.dateTo)).toBe("2027-02-28")
  })
})
