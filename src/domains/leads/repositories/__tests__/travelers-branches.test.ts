import { describe, it, expect, vi, beforeEach } from "vitest"
import type { Call } from "@/test/supabase-mock"

const createClientMock = vi.fn()

vi.mock("server-only", () => ({}))
vi.mock("@/integrations/supabase/server", () => ({
  createClient: () => createClientMock(),
}))

function setupChainMock(opts: {
  terminatorResult: { data: unknown; error: unknown }
  terminatorMethod?: string
} = { terminatorResult: { data: null, error: null } }) {
  const calls: Call[] = []
  const builder: Record<string, ReturnType<typeof vi.fn>> = {}
  const terminator = opts.terminatorMethod ?? "single"
  const record = (method: string) => vi.fn((...args: unknown[]) => {
    calls.push({ method, args })
    if (method === terminator) return Promise.resolve(opts.terminatorResult)
    return builder
  })
  for (const m of [
    "select",
    "eq",
    "or",
    "update",
    "insert",
    "maybeSingle",
    "single",
  ]) {
    builder[m] = record(m)
  }
  return { builder, calls }
}

import { findTravelerByEmailOrPhone, upsertTraveler } from "../travelers"

const TRAVELER_ID = "11111111-1111-4111-8111-111111111111"
const AGENCY_ID = "agency-1"

beforeEach(() => {
  createClientMock.mockReset()
})

describe("findTravelerByEmailOrPhone (coverage for branches)", () => {
  it("normalizes trip_submissions to a single count when it's a non-array aggregate", async () => {
    const data = [{
      id: TRAVELER_ID,
      full_name: "Maria",
      email: "m@x.com",
      phone: "11",
      trip_submissions: { count: 7 }, // non-array shape (PostgREST aggregate)
    }]
    const { builder } = setupChainMock({
      terminatorResult: { data, error: null },
      terminatorMethod: "or",
    })
    createClientMock.mockResolvedValue({ from: vi.fn(() => builder) })

    const result = await findTravelerByEmailOrPhone(AGENCY_ID, "m@x.com", "11")
    expect(result).toEqual([
      {
        id: TRAVELER_ID,
        full_name: "Maria",
        email: "m@x.com",
        phone: "11",
        submission_count: 7,
        matched_by: "email",
      },
    ])
  })

  it("treats an empty/null trip_submissions payload as submission_count 0", async () => {
    const data = [{
      id: TRAVELER_ID,
      full_name: "Maria",
      email: "m@x.com",
      phone: "11",
      trip_submissions: null,
    }]
    const { builder } = setupChainMock({
      terminatorResult: { data, error: null },
      terminatorMethod: "or",
    })
    createClientMock.mockResolvedValue({ from: vi.fn(() => builder) })

    const result = await findTravelerByEmailOrPhone(AGENCY_ID, "different@x.com", "11")
    expect(result[0]?.submission_count).toBe(0)
    expect(result[0]?.matched_by).toBe("phone")
  })
})

describe("upsertTraveler (coverage for branches)", () => {
  it("inserts a brand-new traveler with the unique-constraint path", async () => {
    const inserted = {
      id: "new-id",
      agency_id: AGENCY_ID,
      full_name: "Maria",
      email: "m@x.com",
      phone: "11",
    }
    const { builder, calls } = setupChainMock({
      terminatorResult: { data: inserted, error: null },
      terminatorMethod: "single",
    })
    createClientMock.mockResolvedValue({ from: vi.fn(() => builder) })

    const result = await upsertTraveler({
      agency_id: AGENCY_ID,
      full_name: "Maria",
      email: "m@x.com",
      phone: "11",
    })

    expect(result.id).toBe("new-id")
    expect(calls.some((c) => c.method === "insert")).toBe(true)
    expect(calls.some((c) => c.method === "upsert")).toBe(false)
  })

  it("propagates insert errors when creating a new traveler", async () => {
    const { builder } = setupChainMock({
      terminatorResult: { data: null, error: { message: "unique violation" } },
      terminatorMethod: "single",
    })
    createClientMock.mockResolvedValue({ from: vi.fn(() => builder) })

    await expect(
      upsertTraveler({ agency_id: AGENCY_ID, full_name: "X", email: "x@x.com", phone: "11" })
    ).rejects.toEqual({ message: "unique violation" })
  })

  it("propagates lookup errors on the sync path", async () => {
    const { builder } = setupChainMock({
      terminatorResult: { data: null, error: { message: "lookup failed" } },
      terminatorMethod: "maybeSingle",
    })
    createClientMock.mockResolvedValue({ from: vi.fn(() => builder) })

    await expect(
      upsertTraveler({
        id: TRAVELER_ID,
        agency_id: AGENCY_ID,
        full_name: "Updated",
        email: "new@x.com",
        phone: "11",
      })
    ).rejects.toEqual({ message: "lookup failed" })
  })
})