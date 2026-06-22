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
  for (const m of ["upsert", "select", "eq", "single", "maybeSingle"]) {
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

  it("inserts when no id is provided", async () => {
    const { builder } = setupMock(
      { data: null, error: null },
      { data: { id: "new-1", full_name: "Maria", email: "m@x.com", phone: "12345678" }, error: null }
    )
    await upsertTraveler({ agency_id: "a-1", full_name: "Maria", email: "m@x.com", phone: "12345678" })
    expect(builder.upsert).toHaveBeenCalledWith(
      { agency_id: "a-1", full_name: "Maria", email: "m@x.com", phone: "12345678" },
      { onConflict: "agency_id,email" }
    )
  })

  it("rejects when input id's agency_id doesn't match", async () => {
    setupMock({ data: { id: "trav-1", agency_id: "OTHER-AGENCY", email: "m@x.com" }, error: null })
    await expect(
      upsertTraveler({ id: "trav-1", agency_id: "a-1", full_name: "Maria", email: "m@x.com", phone: "1" })
    ).rejects.toThrow(/não pertence à agência/i)
  })

  it("rejects when input id's email doesn't match", async () => {
    setupMock({ data: { id: "trav-1", agency_id: "a-1", email: "m@x.com" }, error: null })
    await expect(
      upsertTraveler({ id: "trav-1", agency_id: "a-1", full_name: "Maria", email: "DIFFERENT@x.com", phone: "1" })
    ).rejects.toThrow(/email não confere/i)
  })

  it("rejects when input id doesn't exist", async () => {
    setupMock({ data: null, error: null })
    await expect(
      upsertTraveler({ id: "missing", agency_id: "a-1", full_name: "Maria", email: "m@x.com", phone: "1" })
    ).rejects.toThrow(/não encontrado/i)
  })

  it("updates when id + agency + email all match", async () => {
    const { builder } = setupMock(
      { data: { id: "trav-1", agency_id: "a-1", email: "m@x.com" }, error: null },
      { data: { id: "trav-1", full_name: "Maria S.", email: "m@x.com", phone: "12345678" }, error: null }
    )
    await upsertTraveler({ id: "trav-1", agency_id: "a-1", full_name: "Maria S.", email: "m@x.com", phone: "12345678" })
    expect(builder.upsert).toHaveBeenCalledWith(
      { id: "trav-1", agency_id: "a-1", full_name: "Maria S.", email: "m@x.com", phone: "12345678" },
      { onConflict: "agency_id,email" }
    )
  })
})