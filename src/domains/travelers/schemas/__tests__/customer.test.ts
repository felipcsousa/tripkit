import { describe, it, expect } from "vitest"
import {
  customerPageOptionsSchema,
  customerViewSchema,
  customerListViewSchema,
  customerDetailViewSchema,
} from "../customer"

describe("customerPageOptionsSchema", () => {
  it("rejects pageSize > 100", () => {
    expect(() => customerPageOptionsSchema.parse({ pageSize: 1000 })).toThrow()
  })

  it("defaults pageSize to 25 and offset to 0", () => {
    const parsed = customerPageOptionsSchema.parse({})
    expect(parsed.pageSize).toBe(25)
    expect(parsed.offset).toBe(0)
  })

  it("rejects an oversized search string", () => {
    expect(() => customerPageOptionsSchema.parse({ search: "x".repeat(200) })).toThrow()
  })

  it("rejects a negative offset", () => {
    expect(() => customerPageOptionsSchema.parse({ offset: -1 })).toThrow()
  })
})

describe("customerViewSchema", () => {
  it("accepts a valid customer view", () => {
    const valid = {
      id: "11111111-1111-4111-8111-111111111111",
      fullName: "Maria Silva",
      email: "maria@example.com",
      phone: "+55 11 99999-9999",
      agencyId: "22222222-2222-4222-8222-222222222222",
      createdAt: "2026-06-01T00:00:00.000Z",
      updatedAt: "2026-06-10T00:00:00.000Z",
      submissionsCount: 3,
      wonCount: 1,
      lifetimeRevenueCents: 150_000,
      lastActivityAt: "2026-06-10T00:00:00.000Z",
      status: "recorrente" as const,
    }
    expect(customerViewSchema.parse(valid)).toEqual(valid)
  })

  it("rejects a phone with letters", () => {
    expect(() =>
      customerViewSchema.parse({
        id: "11111111-1111-4111-8111-111111111111",
        fullName: "X",
        email: "x@y.com",
        phone: "abc",
        agencyId: "22222222-2222-4222-8222-222222222222",
        createdAt: "2026-06-01T00:00:00.000Z",
        updatedAt: "2026-06-10T00:00:00.000Z",
        submissionsCount: 0,
        wonCount: 0,
        lifetimeRevenueCents: 0,
        lastActivityAt: null,
        status: "novo" as const,
      }),
    ).toThrow()
  })
})

describe("customerListViewSchema", () => {
  it("formats href from id", () => {
    const list = customerListViewSchema.parse({
      id: "11111111-1111-4111-8111-111111111111",
      fullName: "Maria",
      email: "maria@example.com",
      phone: "+",
      submissionsCount: 1,
      wonCount: 0,
      lastActivityAt: null,
      status: "novo" as const,
      href: "/travelers/abc",
      firstName: "Maria",
      avatarInitial: "M",
    })
    expect(list.href).toBe("/travelers/abc")
  })

  it("inherits the phone regex from customerViewSchema (rejects letters)", () => {
    expect(() =>
      customerListViewSchema.parse({
        id: "11111111-1111-4111-8111-111111111111",
        fullName: "Maria",
        email: "maria@example.com",
        phone: "abc",
        submissionsCount: 1,
        wonCount: 0,
        lastActivityAt: null,
        status: "novo" as const,
        href: "/travelers/abc",
        firstName: "Maria",
        avatarInitial: "M",
      }),
    ).toThrow()
  })
})

describe("customerDetailViewSchema", () => {
  it("accepts a detail with only the customer view", () => {
    const detail = {
      customer: {
        id: "11111111-1111-4111-8111-111111111111",
        fullName: "Maria",
        email: "maria@example.com",
        phone: "+55 11 99999-9999",
        agencyId: "22222222-1111-4111-8111-222222222222",
        createdAt: "2026-06-01T00:00:00.000Z",
        updatedAt: "2026-06-10T00:00:00.000Z",
        submissionsCount: 1,
        wonCount: 0,
        lifetimeRevenueCents: 0,
        lastActivityAt: null,
        status: "novo" as const,
      },
    }
    expect(customerDetailViewSchema.parse(detail)).toEqual(detail)
  })
})
