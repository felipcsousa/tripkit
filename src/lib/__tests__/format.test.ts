import { describe, it, expect } from "vitest"
import { formatCurrency, formatDate, formatDateRange } from "../format"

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
