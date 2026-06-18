import { describe, it, expect } from "vitest"
import {
  formatCurrency,
  formatDate,
  formatDateRange,
  formatDateTime,
  formatRelativeTime,
  formatPhone,
} from "../format"

describe("formatCurrency", () => {
  it("formats BRL amounts using pt-BR conventions", () => {
    expect(formatCurrency(0)).toMatch(/R\$\s*0,00/)
    expect(formatCurrency(1234.56)).toMatch(/R\$\s*1\.234,56/)
  })
})

describe("formatDate", () => {
  it("returns a short pt-BR month label for the given ISO date", () => {
    // 2026-10-18 → "18 out."
    const out = formatDate("2026-10-18")
    expect(out).toMatch(/18/)
    expect(out.toLowerCase()).toMatch(/out/)
  })
})

describe("formatDateRange", () => {
  it("produces a compact same-month range", () => {
    const out = formatDateRange("2026-10-18", "2026-10-21")
    expect(out).toContain("18")
    expect(out).toContain("21")
    expect(out.toLowerCase()).toContain("out")
    expect(out).toContain("2026")
  })

  it("uses the end date's month in the label", () => {
    const out = formatDateRange("2026-10-30", "2026-11-02")
    expect(out.toLowerCase()).toContain("nov")
  })
})

describe("formatDateTime", () => {
  it("formats a date as 'dd de MMM., HH:mm' in pt-BR", () => {
    // 2026-06-17T19:14:00Z in UTC-3 → 16:14 local
    expect(formatDateTime("2026-06-17T19:14:00Z")).toMatch(/^\d{2} de \w{3}\., \d{2}:\d{2}$/)
  })
  it("accepts a Date object", () => {
    expect(formatDateTime(new Date("2026-06-17T19:14:00Z"))).toMatch(/^\d{2} de \w{3}\., \d{2}:\d{2}$/)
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
