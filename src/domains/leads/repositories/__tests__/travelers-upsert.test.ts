import { describe, it, expect, vi, beforeEach } from "vitest"

const createClientMock = vi.fn()

vi.mock("server-only", () => ({}))
vi.mock("@/integrations/supabase/server", () => ({
  createClient: () => createClientMock(),
}))

interface Call {
  method: string
  args: unknown[]
  stage?: number
}

import { upsertTraveler } from "../travelers"

const TERMINATING = new Set(["single", "maybeSingle"])

function setupMock(
  lookupResult: { data: unknown; error: unknown } = { data: null, error: null },
  upsertResult: { data: unknown; error: unknown } = { data: null, error: null }
) {
  const calls: Call[] = []
  let stage = 0
  const builder: Record<string, ReturnType<typeof vi.fn>> = {}
  for (const m of ["upsert", "insert", "update", "select", "eq", "single", "maybeSingle"]) {
    builder[m] = vi.fn((...args: unknown[]) => {
      calls.push({ method: m, args, stage })
      if (m === "select" || m === "eq") return builder
      if (TERMINATING.has(m)) {
        const result = stage === 0 ? lookupResult : upsertResult
        const nextStage = stage + 1
        return {
          then: (resolve: (v: unknown) => void) => {
            stage = nextStage
            return Promise.resolve(result).then(resolve)
          },
        }
      }
      return builder
    })
  }
  const fromFn = vi.fn(() => builder)
  createClientMock.mockReturnValue({ from: fromFn })
  return { calls, builder, fromFn }
}

describe("upsertTraveler", () => {
  beforeEach(() => vi.clearAllMocks())

  it("inserts when no id is provided (new traveler path)", async () => {
    const { builder, calls } = setupMock(
      { data: null, error: null },
      { data: { id: "new-1", full_name: "Maria", email: "m@x.com", phone: "12345678" }, error: null }
    )
    await upsertTraveler({ agency_id: "a-1", full_name: "Maria", email: "m@x.com", phone: "12345678" })
    expect(builder.insert).toHaveBeenCalledWith({
      agency_id: "a-1",
      full_name: "Maria",
      email: "m@x.com",
      phone: "12345678",
    })
    expect(builder.upsert).not.toHaveBeenCalled()
    expect(calls.find((c) => c.method === "upsert")).toBeUndefined()
  })

  it("rejects when input id's agency_id doesn't match", async () => {
    setupMock({ data: { id: "trav-1", agency_id: "OTHER-AGENCY" }, error: null })
    await expect(
      upsertTraveler({ id: "trav-1", agency_id: "a-1", full_name: "Maria", email: "m@x.com", phone: "1" })
    ).rejects.toThrow(/não pertence à agência/i)
  })

  it("rejects when input id doesn't exist", async () => {
    setupMock({ data: null, error: null })
    await expect(
      upsertTraveler({ id: "missing", agency_id: "a-1", full_name: "Maria", email: "m@x.com", phone: "1" })
    ).rejects.toThrow(/não encontrado/i)
  })

  it("updates when id + agency match, even if email changes (sync path)", async () => {
    // Regression for the sync_traveler_fields path: updating the email
    // must use update() (not upsert with onConflict=agency_id,email)
    // or it trips on travelers_pkey.
    const { builder, calls } = setupMock(
      { data: { id: "trav-1", agency_id: "a-1" }, error: null },
      { data: { id: "trav-1", full_name: "Ana C.", email: "new@x.com", phone: "12345678" }, error: null }
    )
    await upsertTraveler({ id: "trav-1", agency_id: "a-1", full_name: "Ana C.", email: "new@x.com", phone: "12345678" })
    expect(builder.update).toHaveBeenCalledWith({
      full_name: "Ana C.",
      email: "new@x.com",
      phone: "12345678",
    })
    expect(builder.insert).not.toHaveBeenCalled()
    expect(builder.upsert).not.toHaveBeenCalled()
    // Update must filter by id AND agency_id (defense in depth alongside
    // the agency_id pre-check).
    const updateEqs = calls.filter((c) => c.method === "eq" && c.stage === 1)
    expect(updateEqs.map((c) => c.args)).toEqual(
      expect.arrayContaining([
        ["id", "trav-1"],
        ["agency_id", "a-1"],
      ])
    )
  })
})