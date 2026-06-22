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

import { insertManualSubmission } from "../submissions"

function setupMock(result: { data: unknown; error: unknown } = { data: null, error: null }) {
  const calls: Call[] = []
  const builder: Record<string, ReturnType<typeof vi.fn>> = {}
  const chainMethods = ["insert", "select", "single"]
  for (const m of chainMethods) {
    builder[m] = vi.fn((...args: unknown[]) => {
      calls.push({ method: m, args })
      if (m === "single") return terminal(result)
      return builder
    })
  }
  const fromFn = vi.fn(() => builder)
  createClientMock.mockReturnValue({ from: fromFn })
  return { calls, builder, fromFn }
}

describe("insertManualSubmission", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("inserts with source='manual' and created_by_user_id", async () => {
    const { builder } = setupMock({ data: { id: "sub-1" }, error: null })
    await insertManualSubmission({
      trip_group_id: "tg-1",
      traveler_id: "trav-1",
      party_size: 2,
      notes: "WhatsApp",
      custom_field_values: {},
      created_by_user_id: "user-1",
    })
    expect(builder.insert).toHaveBeenCalledWith({
      trip_group_id: "tg-1",
      traveler_id: "trav-1",
      party_size: 2,
      notes: "WhatsApp",
      custom_field_values: {},
      source: "manual",
      created_by_user_id: "user-1",
    })
  })

  it("returns the inserted submission with traveler", async () => {
    setupMock({
      data: {
        id: "sub-1",
        travelers: { id: "trav-1", full_name: "Maria", email: "m@x.com", phone: "12345678" },
      },
      error: null,
    })
    const result = await insertManualSubmission({
      trip_group_id: "tg-1",
      traveler_id: "trav-1",
      party_size: 1,
      notes: null,
      custom_field_values: {},
      created_by_user_id: "user-1",
    })
    expect(result.id).toBe("sub-1")
  })

  it("throws on supabase error", async () => {
    setupMock({ data: null, error: { message: "boom" } })
    await expect(
      insertManualSubmission({
        trip_group_id: "tg-1",
        traveler_id: "trav-1",
        party_size: 1,
        notes: null,
        custom_field_values: {},
        created_by_user_id: "user-1",
      })
    ).rejects.toThrow()
  })
})
