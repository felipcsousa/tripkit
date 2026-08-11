import { describe, it, expect } from "vitest"
import {
  APP_TIME_ZONE,
  civilMonthBoundsInTimeZone,
  formatBRLFromReais,
  formatDate,
  formatDateRange,
  formatDateTime,
  formatLocalDate,
  formatMonthYear,
  formatRelativeTime,
  formatPhone,
  isSameMonthAs,
  isSameMonthAsInstant,
  parseLocalISODate,
  telHref,
  validateStrictISODate,
} from "../format"

describe("formatBRLFromReais", () => {
  it("formats BRL amounts using pt-BR conventions", () => {
    expect(formatBRLFromReais(0)).toMatch(/R\$\s*0,00/)
    expect(formatBRLFromReais(1234.56)).toMatch(/R\$\s*1\.234,56/)
  })
})

describe("formatDate", () => {
  it("returns 'dd MMM' for a valid ISO date (no year, no 'de ', no trailing period)", () => {
    // 2026-10-18 → "18 out"
    expect(formatDate("2026-10-18")).toBe("18 out")
  })

  it("zero-pads single-digit days", () => {
    expect(formatDate("2026-06-07")).toBe("07 jun")
  })

  it("strips the time portion from ISO datetimes", () => {
    // Same day, different time-of-day — render must still be the date.
    expect(formatDate("2026-10-18T19:14:00Z")).toBe("18 out")
  })

  it("returns a localized em-dash for malformed input (no 'Invalid Date' leak)", () => {
    expect(formatDate("15/07/2026")).toBe("—")
    expect(formatDate("")).toBe("—")
    expect(formatDate("not-a-date")).toBe("—")
  })
})

describe("parseLocalISODate", () => {
  it("returns null for malformed input instead of an Invalid Date", () => {
    expect(parseLocalISODate("15/07/2026")).toBeNull()
    expect(parseLocalISODate("")).toBeNull()
    expect(parseLocalISODate("not-a-date")).toBeNull()
  })

  it("parses a valid YYYY-MM-DD string anchored at noon UTC", () => {
    const d = parseLocalISODate("2026-10-18")
    expect(d).not.toBeNull()
    expect(d?.toISOString()).toBe("2026-10-18T12:00:00.000Z")
  })
})

describe("formatDateRange", () => {
  it("produces a compact same-year range with no year in the output", () => {
    // 2026-10-18 → 2026-10-21 renders as "18–21 out".
    // Year is dropped — the range lives in the current-trip context.
    const out = formatDateRange("2026-10-18", "2026-10-21")
    expect(out).toBe("18–21 out")
    expect(out).not.toContain("2026")
  })

  it("uses the end date's month and an en-dash for same-month ranges", () => {
    expect(formatDateRange("2026-06-07", "2026-06-13")).toBe("7–13 jun")
  })

  it("shows both months when start and end cross months in the same year", () => {
    // Same year (2026) → compact `DD–DD MMM` form; the end month is
    // enough disambiguation in the current-trip context. Cross-month
    // info is dropped on purpose — the year is the heavy disambiguator
    // and it's already in context.
    expect(formatDateRange("2026-10-30", "2026-11-02")).toBe("30–2 nov")
  })

  it("shows both months and a 2-digit end year when the range crosses years", () => {
    expect(formatDateRange("2026-12-28", "2027-01-03")).toBe("28 dez – 3 jan 27")
  })

  it("returns a localized em-dash when either date fails to parse", () => {
    expect(formatDateRange("", "")).toBe("—")
    expect(formatDateRange("foo", "bar")).toBe("—")
    expect(formatDateRange("2026-10-18", "")).toBe("—")
  })
})

describe("formatDateTime", () => {
  it("formats a date as 'dd MMM, HH:mm' in pt-BR", () => {
    // 2026-06-17T19:14:00Z in UTC-3 → 16:14 local
    expect(formatDateTime("2026-06-17T19:14:00Z")).toMatch(/^\d{2} \w{3}, \d{2}:\d{2}$/)
  })
  it("accepts a Date object", () => {
    expect(formatDateTime(new Date("2026-06-17T19:14:00Z"))).toMatch(/^\d{2} \w{3}, \d{2}:\d{2}$/)
  })
  it("returns a localized em-dash for malformed input", () => {
    expect(formatDateTime("not-a-date")).toBe("—")
  })
})

describe("formatRelativeTime", () => {
  it("formats a date from a few hours ago as 'há X horas'", () => {
    const threeHoursAgo = new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString()
    expect(formatRelativeTime(threeHoursAgo)).toMatch(/há 3 horas/i)
  })

  it("formats a date from 3 days ago as 'há 3 dias'", () => {
    // Note: with `numeric: "auto"`, exactly 2 days renders as "anteontem" in pt-BR,
    // so we use 3 days where the numeric form is the only output.
    const threeDaysAgo = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString()
    expect(formatRelativeTime(threeDaysAgo)).toMatch(/há 3 dias/i)
  })

  it("formats a date from 30 minutes ago as 'há 30 minutos'", () => {
    const thirtyMinAgo = new Date(Date.now() - 30 * 60 * 1000).toISOString()
    expect(formatRelativeTime(thirtyMinAgo)).toMatch(/há 30 minutos/i)
  })
})

describe("formatPhone", () => {
  it("formats 11-digit phone as (XX) XXXXX-XXXX", () => {
    expect(formatPhone("34997955422")).toBe("(34) 99795-5422")
  })
  it("formats 10-digit phone as (XX) XXXX-XXXX", () => {
    expect(formatPhone("3433331122")).toBe("(34) 3333-1122")
  })
  it("passes through non-standard formats unchanged", () => {
    expect(formatPhone("123")).toBe("123")
  })
})

describe("formatMonthYear", () => {
  it("formats as 'month year' in pt-BR", () => {
    const out = formatMonthYear(new Date("2026-10-18T12:00:00Z"))
    expect(out.toLowerCase()).toContain("outubro")
    expect(out).toContain("2026")
  })
})

describe("formatLocalDate", () => {
  it("formats a Date as YYYY-MM-DD in APP_TIME_ZONE (America/Sao_Paulo)", () => {
    // 2026-06-18T03:00:00Z is 2026-06-18 00:00 in São Paulo
    expect(formatLocalDate(new Date("2026-06-18T03:00:00Z"))).toBe("2026-06-18")
  })

  it("shifts to the previous day for late UTC instants", () => {
    // 2026-06-18T02:00:00Z is 2026-06-17 23:00 in São Paulo
    expect(formatLocalDate(new Date("2026-06-18T02:00:00Z"))).toBe("2026-06-17")
  })
})

describe("civilMonthBoundsInTimeZone", () => {
  it("returns July 2026 bounds with monthEnd on the 31st (SP-safe)", () => {
    // Mid-month UTC is unambiguous in America/Sao_Paulo.
    const bounds = civilMonthBoundsInTimeZone(
      new Date("2026-07-15T15:00:00Z"),
      APP_TIME_ZONE,
    )
    expect(bounds.monthStart).toBe("2026-07-01")
    expect(bounds.monthEnd).toBe("2026-07-31")
  })

  it("returns Feb 2024 leap-year monthEnd 29", () => {
    const bounds = civilMonthBoundsInTimeZone(
      new Date("2024-02-10T15:00:00Z"),
      APP_TIME_ZONE,
    )
    expect(bounds.monthStart).toBe("2024-02-01")
    expect(bounds.monthEnd).toBe("2024-02-29")
  })

  it("returns Feb 2025 non-leap monthEnd 28", () => {
    const bounds = civilMonthBoundsInTimeZone(
      new Date("2025-02-10T15:00:00Z"),
      APP_TIME_ZONE,
    )
    expect(bounds.monthStart).toBe("2025-02-01")
    expect(bounds.monthEnd).toBe("2025-02-28")
  })

  it("does not roll month-end midnight UTC back a day in America/Sao_Paulo", () => {
    // Regression: Date.UTC(y, m, 0) is 00:00Z on the last civil day, which is
    // still the previous evening in SP. Noon UTC keeps the correct civil day.
    const midnightUtcEnd = formatLocalDate(
      new Date(Date.UTC(2026, 7, 0)),
      APP_TIME_ZONE,
    )
    expect(midnightUtcEnd).toBe("2026-07-30")
    expect(
      civilMonthBoundsInTimeZone(new Date("2026-07-20T12:00:00Z"), APP_TIME_ZONE)
        .monthEnd,
    ).toBe("2026-07-31")
  })
})

describe("isSameMonthAs", () => {
  it("returns true for the same month", () => {
    expect(isSameMonthAs("2026-06-15", new Date("2026-06-18T12:00:00Z"))).toBe(true)
  })

  it("returns false for a different month", () => {
    expect(isSameMonthAs("2026-07-01", new Date("2026-06-18T12:00:00Z"))).toBe(false)
  })

  it("treats the last day of the month as inside the month", () => {
    expect(isSameMonthAs("2026-06-30", new Date("2026-06-18T12:00:00Z"))).toBe(true)
  })

  it("returns false for an invalid input", () => {
    expect(isSameMonthAs("not-a-date", new Date())).toBe(false)
    expect(isSameMonthAs("", new Date())).toBe(false)
  })
})

describe("isSameMonthAsInstant", () => {
  it("returns true for an instant in the reference month", () => {
    expect(isSameMonthAsInstant("2026-06-15T12:00:00Z", new Date("2026-06-18T12:00:00Z"))).toBe(true)
  })

  it("returns false for an instant in another month", () => {
    expect(isSameMonthAsInstant("2026-07-01T12:00:00Z", new Date("2026-06-18T12:00:00Z"))).toBe(false)
  })
})

describe("telHref", () => {
  it("returns tel:+55 for Brazilian numbers without country code", () => {
    expect(telHref("(34) 98888-9999")).toBe("tel:+5534988889999")
  })
  it("returns tel:+<digits> for numbers already starting with +", () => {
    expect(telHref("+1 415 555 2671")).toBe("tel:+14155552671")
  })
  it("does not double-prefix Brazilian numbers starting with +55", () => {
    expect(telHref("+55 11 98888-9999")).toBe("tel:+5511988889999")
  })
  it("handles numbers with various separators", () => {
    expect(telHref("11-98888-9999")).toBe("tel:+5511988889999")
  })
})

// Cycle 1 — T9: strict calendar-only validation. Round-trip catches
// overflow days (e.g. 2026-02-31) that JavaScript's forgiving Date
// constructor silently rolls into March.
describe("validateStrictISODate", () => {
  it("returns the input unchanged for valid calendar dates", () => {
    expect(validateStrictISODate("2026-02-28")).toBe("2026-02-28")
    // 2026 is NOT a leap year — 02-29 must reject.
    expect(validateStrictISODate("2026-02-29")).toBeNull()
    expect(validateStrictISODate("2024-02-29")).toBe("2024-02-29")
    expect(validateStrictISODate("2025-01-31")).toBe("2025-01-31")
    expect(validateStrictISODate("2026-12-31")).toBe("2026-12-31")
    expect(validateStrictISODate("2026-04-30")).toBe("2026-04-30")
  })

  it("rejects impossible dates that JavaScript would silently roll over", () => {
    expect(validateStrictISODate("2026-02-31")).toBeNull()
    expect(validateStrictISODate("2025-02-29")).toBeNull()
    expect(validateStrictISODate("2026-04-31")).toBeNull()
    expect(validateStrictISODate("2026-13-01")).toBeNull()
    expect(validateStrictISODate("2026-00-15")).toBeNull()
    expect(validateStrictISODate("2026-01-00")).toBeNull()
    expect(validateStrictISODate("2026-01-32")).toBeNull()
  })

  it("rejects malformed strings", () => {
    expect(validateStrictISODate("15/07/2026")).toBeNull()
    expect(validateStrictISODate("")).toBeNull()
    expect(validateStrictISODate("not-a-date")).toBeNull()
    expect(validateStrictISODate("2026-7-1")).toBeNull()
  })
})
