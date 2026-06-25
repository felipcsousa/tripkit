import { describe, it, expect } from "vitest"
import { customerKeys, travelerKeys } from "../queryKeys"

describe("customerKeys", () => {
  it("builds a list key with filters", () => {
    expect(customerKeys.list({ search: "maria" })).toEqual([
      "customers",
      "list",
      { search: "maria" },
    ])
  })

  it("builds a list key without filters", () => {
    expect(customerKeys.list()).toEqual(["customers", "list", {}])
  })

  it("builds a detail key", () => {
    expect(customerKeys.detail("t-1")).toEqual(["customers", "detail", "t-1"])
  })

  it("has a sweeping all prefix", () => {
    expect(customerKeys.all).toEqual(["customers"])
  })
})

describe("travelerKeys (unchanged legacy)", () => {
  it("still works", () => {
    expect(travelerKeys.all).toEqual(["travelers"])
  })
})
