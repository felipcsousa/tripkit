import { describe, it, expect, vi, beforeEach } from "vitest"

const createClientMock = vi.fn()

vi.mock("server-only", () => ({}))
vi.mock("@/integrations/supabase/server", () => ({
  createClient: () => createClientMock(),
}))

interface Call {
  method: string
  args: unknown[]
}

function terminal(result: { data: unknown; error: unknown }) {
  return {
    then: (resolve: (v: unknown) => void) => Promise.resolve(result).then(resolve),
  }
}

import { findTravelerByEmailOrPhone } from "../travelers"

const TERMINATING = new Set(["or"])

function setupMock(result: { data: unknown; error: unknown } = { data: [], error: null }) {
  const calls: Call[] = []
  const builder: Record<string, ReturnType<typeof vi.fn>> = {}
  for (const m of ["select", "eq", "or"]) {
    builder[m] = vi.fn((...args: unknown[]) => {
      calls.push({ method: m, args })
      if (TERMINATING.has(m)) return terminal(result)
      return builder
    })
  }
  const fromFn = vi.fn(() => builder)
  createClientMock.mockReturnValue({ from: fromFn })
  return { calls, builder, fromFn }
}

describe("findTravelerByEmailOrPhone", () => {
  beforeEach(() => vi.clearAllMocks())

  it("returns empty array when no traveler matches", async () => {
    setupMock({ data: [], error: null })
    expect(await findTravelerByEmailOrPhone("agency-1", "x@y.com", "12345678")).toEqual([])
  })

  it("returns matched traveler with submission_count and matched_by=email", async () => {
    setupMock({
      data: [{
        id: "trav-1",
        full_name: "Maria Silva",
        email: "maria@x.com",
        phone: "11988881234",
        trip_submissions: [{ count: 3 }],
      }],
      error: null,
    })
    expect(await findTravelerByEmailOrPhone("agency-1", "maria@x.com", "11111")).toEqual([{
      id: "trav-1",
      full_name: "Maria Silva",
      email: "maria@x.com",
      phone: "11988881234",
      submission_count: 3,
      matched_by: "email",
    }])
  })

  it("returns matched_by=phone when only phone matches", async () => {
    setupMock({
      data: [{
        id: "trav-2",
        full_name: "Joao",
        email: "joao@x.com",
        phone: "11988881234",
        trip_submissions: [{ count: 0 }],
      }],
      error: null,
    })
    const result = await findTravelerByEmailOrPhone("agency-1", "different@x.com", "11988881234")
    expect(result[0]?.matched_by).toBe("phone")
  })

  it("returns multiple candidates when both email AND phone match different travelers", async () => {
    setupMock({
      data: [
        { id: "trav-1", full_name: "Maria", email: "maria@x.com", phone: "111", trip_submissions: [{ count: 5 }] },
        { id: "trav-2", full_name: "Joao", email: "joao@x.com", phone: "11988881234", trip_submissions: [{ count: 2 }] },
      ],
      error: null,
    })
    const result = await findTravelerByEmailOrPhone("agency-1", "maria@x.com", "11988881234")
    expect(result.map((r) => r.id)).toEqual(["trav-1", "trav-2"])
  })

  it("scopes the query to the given agency_id", async () => {
    const { builder, fromFn } = setupMock({ data: [], error: null })
    await findTravelerByEmailOrPhone("agency-1", "x@y.com", "12345678")
    expect(fromFn).toHaveBeenCalledWith("travelers")
    const agencyCall = builder.eq.mock.calls.find((c) => c[0] === "agency_id")
    expect(agencyCall?.[1]).toBe("agency-1")
  })

  it("escapes commas in email to prevent PostgREST filter injection", async () => {
    const { builder } = setupMock({ data: [], error: null })
    await findTravelerByEmailOrPhone("agency-1", "x@y.com,eq.y", "12345678")
    expect(builder.or.mock.calls[0]?.[0] ?? "").toContain("\\,")
  })

  it("throws when supabase returns an error", async () => {
    setupMock({ data: null, error: { message: "boom" } })
    await expect(findTravelerByEmailOrPhone("agency-1", "x@y.com", "12345678")).rejects.toThrow()
  })
})