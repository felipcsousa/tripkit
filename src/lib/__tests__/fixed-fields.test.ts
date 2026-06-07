import { describe, it, expect } from "vitest"
import { FIXED_FIELDS, fixedFieldCount } from "@/lib/fixed-fields"

describe("fixed-fields", () => {
  it("exports exactly 5 fixed fields", () => {
    expect(FIXED_FIELDS).toHaveLength(5)
    expect(fixedFieldCount).toBe(5)
  })

  it("contains the locked 5 by id", () => {
    const ids = FIXED_FIELDS.map((f) => f.id)
    expect(ids).toEqual([
      "full_name", "email", "phone", "party_size", "notes",
    ])
  })

  it("every fixed field has a non-empty label and a stable sortOrder", () => {
    for (const field of FIXED_FIELDS) {
      expect(field.label.length).toBeGreaterThan(0)
      expect(field.type).toMatch(/^(text|email|tel|number|textarea)$/)
      expect(field.sortOrder).toBeGreaterThanOrEqual(0)
    }
  })

  it("sortOrders are unique and contiguous from 0", () => {
    const orders = FIXED_FIELDS.map((f) => f.sortOrder).sort((a, b) => a - b)
    expect(orders).toEqual([0, 1, 2, 3, 4])
  })
})
