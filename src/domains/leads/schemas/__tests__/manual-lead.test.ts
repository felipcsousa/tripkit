import { describe, it, expect } from "vitest"
import { manualLeadFirstStepSchema, manualLeadConfirmSchema } from "../manual-lead"

const validFixed = {
  full_name: "Maria Silva",
  email: "maria@example.com",
  phone: "11988881234",
  party_size: 1,
  notes: "Veio do WhatsApp",
}

const validTripId = "11111111-1111-4111-8111-111111111111"
const validCandidateId = "22222222-2222-4222-8222-222222222222"

describe("manualLeadFirstStepSchema", () => {
  const validBase = { kind: "first" as const, trip_group_id: validTripId, fixed: validFixed }

  it("accepts a minimal valid payload (contact only)", () => {
    const result = manualLeadFirstStepSchema.parse(validBase)
    expect(result.custom).toEqual({})
  })

  it("defaults party_size to 1 when omitted", () => {
    const result = manualLeadFirstStepSchema.parse({
      ...validBase,
      fixed: { ...validFixed, party_size: undefined as unknown as number },
    })
    expect(result.fixed.party_size).toBe(1)
  })

  it("rejects full_name shorter than 2 chars", () => {
    expect(() =>
      manualLeadFirstStepSchema.parse({
        ...validBase,
        fixed: { ...validFixed, full_name: "M" },
      })
    ).toThrow()
  })

  it("rejects full_name longer than 120 chars (defense-in-depth)", () => {
    expect(() =>
      manualLeadFirstStepSchema.parse({
        ...validBase,
        fixed: { ...validFixed, full_name: "x".repeat(121) },
      })
    ).toThrow()
  })

  it("rejects invalid email", () => {
    expect(() =>
      manualLeadFirstStepSchema.parse({
        ...validBase,
        fixed: { ...validFixed, email: "not-an-email" },
      })
    ).toThrow()
  })

  it("rejects phone shorter than 8 chars", () => {
    expect(() =>
      manualLeadFirstStepSchema.parse({
        ...validBase,
        fixed: { ...validFixed, phone: "1234567" },
      })
    ).toThrow()
  })

  it("rejects phone with PostgREST-injection chars (comma)", () => {
    expect(() =>
      manualLeadFirstStepSchema.parse({
        ...validBase,
        fixed: { ...validFixed, phone: "12345678,x.eq.y" },
      })
    ).toThrow(/caracteres/i)
  })

  it("rejects phone with PostgREST-injection chars (dot)", () => {
    expect(() =>
      manualLeadFirstStepSchema.parse({
        ...validBase,
        fixed: { ...validFixed, phone: "12.345.678" },
      })
    ).toThrow(/caracteres/i)
  })

  it("accepts phone with safe formatting chars (digits, +, -, spaces, parens)", () => {
    const result = manualLeadFirstStepSchema.parse({
      ...validBase,
      fixed: { ...validFixed, phone: "+55 (11) 98888-1234" },
    })
    expect(result.fixed.phone).toBe("+55 (11) 98888-1234")
  })

  it("rejects party_size over 99", () => {
    expect(() =>
      manualLeadFirstStepSchema.parse({
        ...validBase,
        fixed: { ...validFixed, party_size: 100 },
      })
    ).toThrow()
  })

  it("rejects notes over 1000 chars", () => {
    expect(() =>
      manualLeadFirstStepSchema.parse({
        ...validBase,
        fixed: { ...validFixed, notes: "x".repeat(1001) },
      })
    ).toThrow()
  })

  it("accepts a custom record", () => {
    const result = manualLeadFirstStepSchema.parse({
      ...validBase,
      custom: { origem_pais: "Portugal" },
    })
    expect(result.custom).toEqual({ origem_pais: "Portugal" })
  })

  it("rejects custom record with too many keys", () => {
    const oversized: Record<string, unknown> = {}
    for (let i = 0; i < 51; i++) oversized[`key_${i}`] = "v"
    expect(() =>
      manualLeadFirstStepSchema.parse({ ...validBase, custom: oversized })
    ).toThrow(/limite/i)
  })

  it("rejects custom record with invalid key (special chars)", () => {
    expect(() =>
      manualLeadFirstStepSchema.parse({ ...validBase, custom: { "bad key with space": "v" } })
    ).toThrow(/inválid/i)
  })

  it("does NOT accept confirm_reuse_traveler_id (wrong schema for round-trip)", () => {
    expect(() =>
      manualLeadFirstStepSchema.parse({
        ...validBase,
        confirm_reuse_traveler_id: validCandidateId,
      })
    ).toThrow()
  })
})

describe("manualLeadConfirmSchema", () => {
  const validBase = {
    kind: "confirm" as const,
    trip_group_id: validTripId,
    fixed: validFixed,
    confirm_reuse_traveler_id: validCandidateId,
    sync_traveler_fields: false,
  }

  it("accepts sync_traveler_fields=false with confirm_reuse_traveler_id", () => {
    const result = manualLeadConfirmSchema.parse(validBase)
    expect(result.sync_traveler_fields).toBe(false)
  })

  it("accepts sync_traveler_fields=true with confirm_reuse_traveler_id", () => {
    const result = manualLeadConfirmSchema.parse({ ...validBase, sync_traveler_fields: true })
    expect(result.sync_traveler_fields).toBe(true)
  })

  it("rejects when confirm_reuse_traveler_id is missing", () => {
    const withoutConfirm = { ...validBase, confirm_reuse_traveler_id: undefined }
    expect(() => manualLeadConfirmSchema.parse(withoutConfirm)).toThrow()
  })

  it("rejects when sync_traveler_fields is missing", () => {
    const withoutSync = { ...validBase, sync_traveler_fields: undefined }
    expect(() => manualLeadConfirmSchema.parse(withoutSync)).toThrow()
  })

  it("rejects bad UUIDs", () => {
    expect(() =>
      manualLeadConfirmSchema.parse({ ...validBase, confirm_reuse_traveler_id: "not-a-uuid" })
    ).toThrow()
  })
})