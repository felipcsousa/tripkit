// @vitest-environment jsdom

import { describe, it, expect } from "vitest"
import { brlToCents, fmtBRL } from "../brl"

describe("brlToCents (regression: fix dogfood bug #8 — BRL input mask semantics)", () => {
  it('treats "2300" as R$ 2.300,00 → 230000 cents', () => {
    expect(brlToCents("2300")).toBe(230000)
  })

  it('treats "1.234,56" as R$ 1.234,56 → 123456 cents', () => {
    expect(brlToCents("1.234,56")).toBe(123456)
  })

  it('treats "0,50" as R$ 0,50 → 50 cents', () => {
    expect(brlToCents("0,50")).toBe(50)
  })

  it("returns 0 for empty input", () => {
    expect(brlToCents("")).toBe(0)
  })

  it("returns 0 for non-numeric input", () => {
    expect(brlToCents("abc")).toBe(0)
  })
})

describe("fmtBRL (regression: BRL input displays the value the user expects)", () => {
  it("formats 230000 cents as 2.300,00", () => {
    expect(fmtBRL(230000)).toBe("2.300,00")
  })

  it("formats 123456 cents as 1.234,56", () => {
    expect(fmtBRL(123456)).toBe("1.234,56")
  })

  it("formats 50 cents as 0,50", () => {
    expect(fmtBRL(50)).toBe("0,50")
  })
})

describe("BRL display formatter (regression: dogfood bug #8 — visible value matches user intent)", () => {
  it("displays '2.300,00' when the underlying value is R$ 2.300,00", () => {
    expect(fmtBRL(230000)).toBe("2.300,00")
  })

  it("displays '0,50' when the underlying value is R$ 0,50", () => {
    expect(fmtBRL(50)).toBe("0,50")
  })

  it("displays '0,00' for an empty/zero value", () => {
    expect(fmtBRL(0)).toBe("0,00")
  })
})

describe("BRL parser contract (regression: dogfood bug #8 — server stores the reais the user typed)", () => {
  it("stores 230000 cents when the user typed '2300' (R$ 2.300,00)", () => {
    expect(brlToCents("2300")).toBe(230000)
  })

  it("stores 123456 cents when the user typed '1.234,56' (R$ 1.234,56)", () => {
    expect(brlToCents("1.234,56")).toBe(123456)
  })

  it("stores 50 cents when the user typed '0,50' (R$ 0,50)", () => {
    expect(brlToCents("0,50")).toBe(50)
  })

  it("stores 0 cents for empty input", () => {
    expect(brlToCents("")).toBe(0)
  })

  it("stores 0 cents for non-numeric input", () => {
    expect(brlToCents("abc")).toBe(0)
  })
})
