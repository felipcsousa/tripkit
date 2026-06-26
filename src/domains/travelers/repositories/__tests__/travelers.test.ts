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
    "maybeSingle",
    "single",
  ]) {
    builder[m] = record(m)
  }
  return { builder, calls }
}

import { selectTravelerByEmail, selectTravelerById } from "../travelers"

const TRAVELER_ID = "11111111-1111-4111-8111-111111111111"

beforeEach(() => {
  createClientMock.mockReset()
})

describe("selectTravelerById", () => {
  it("selects by id and returns the row", async () => {
    const row = {
      id: TRAVELER_ID,
      agency_id: "agency-1",
      full_name: "Maria",
      email: "m@x.com",
      phone: "11",
      created_at: "2026-01-01T00:00:00.000Z",
      updated_at: "2026-01-01T00:00:00.000Z",
    }
    const { builder, calls } = setupChainMock({
      terminatorResult: { data: row, error: null },
    })
    createClientMock.mockResolvedValue({ from: vi.fn(() => builder) })

    const result = await selectTravelerById(TRAVELER_ID)
    expect(result).toEqual(row)
    expect(calls.some((c) => c.method === "select" && c.args[0] === "*")).toBe(true)
    expect(calls.some((c) => c.method === "eq" && c.args[0] === "id" && c.args[1] === TRAVELER_ID)).toBe(true)
  })

  it("propagates read errors", async () => {
    const { builder } = setupChainMock({
      terminatorResult: { data: null, error: { message: "RLS denied" } },
    })
    createClientMock.mockResolvedValue({ from: vi.fn(() => builder) })

    await expect(selectTravelerById(TRAVELER_ID)).rejects.toEqual({ message: "RLS denied" })
  })
})

describe("selectTravelerByEmail", () => {
  it("returns null when no traveler matches", async () => {
    const { builder } = setupChainMock({
      terminatorResult: { data: null, error: null },
      terminatorMethod: "maybeSingle",
    })
    createClientMock.mockResolvedValue({ from: vi.fn(() => builder) })

    const result = await selectTravelerByEmail("agency-1", "missing@x.com")
    expect(result).toBeNull()
  })

  it("returns the matched row scoped by agency_id and email", async () => {
    const row = {
      id: TRAVELER_ID,
      agency_id: "agency-1",
      full_name: "Maria",
      email: "m@x.com",
      phone: "11",
      created_at: "2026-01-01T00:00:00.000Z",
      updated_at: "2026-01-01T00:00:00.000Z",
    }
    const { builder, calls } = setupChainMock({
      terminatorResult: { data: row, error: null },
      terminatorMethod: "maybeSingle",
    })
    createClientMock.mockResolvedValue({ from: vi.fn(() => builder) })

    const result = await selectTravelerByEmail("agency-1", "m@x.com")
    expect(result).toEqual(row)
    const agencyCall = calls.find((c) => c.method === "eq" && c.args[0] === "agency_id")
    expect(agencyCall?.args[1]).toBe("agency-1")
    const emailCall = calls.find((c) => c.method === "eq" && c.args[0] === "email")
    expect(emailCall?.args[1]).toBe("m@x.com")
  })

  it("propagates non-PGRST116 errors", async () => {
    const { builder } = setupChainMock({
      terminatorResult: { data: null, error: { message: "db down" } },
      terminatorMethod: "maybeSingle",
    })
    createClientMock.mockResolvedValue({ from: vi.fn(() => builder) })

    await expect(selectTravelerByEmail("agency-1", "m@x.com")).rejects.toEqual({ message: "db down" })
  })
})