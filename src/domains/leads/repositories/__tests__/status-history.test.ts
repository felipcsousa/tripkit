import { describe, it, expect, vi, beforeEach } from "vitest"

const createClientMock = vi.fn()

vi.mock("server-only", () => ({}))

vi.mock("@/integrations/supabase/server", () => ({
  createClient: () => createClientMock(),
}))

import { selectStatusHistory } from "../status-history"

function terminal(result: { data: unknown; error: unknown }) {
  return {
    then: (resolve: (v: unknown) => void) => Promise.resolve(result).then(resolve),
  }
}

function setupSupabaseMock(result: { data: unknown; error: unknown } = { data: [], error: null }) {
  const from = vi.fn()
  const select = vi.fn()
  const eq = vi.fn()
  const order = vi.fn()
  from.mockReturnValue({ select })
  select.mockReturnValue({ eq })
  eq.mockReturnValue({ order })
  order.mockReturnValue(terminal(result))
  createClientMock.mockResolvedValue({ from })
  return { from, select, eq, order }
}

describe("status-history repository", () => {
  beforeEach(() => {
    createClientMock.mockReset()
  })

  it("queries submission_status_history filtered by submission_id ordered by changed_at DESC", async () => {
    const { from, select, eq, order } = setupSupabaseMock({ data: [], error: null })
    const result = await selectStatusHistory("sub-1")
    expect(from).toHaveBeenCalledWith("submission_status_history")
    expect(select).toHaveBeenCalledWith(
      "id, submission_id, from_status, to_status, changed_by_user_id, changed_at, metadata",
    )
    expect(eq).toHaveBeenCalledWith("submission_id", "sub-1")
    expect(order).toHaveBeenCalledWith("changed_at", { ascending: false })
    expect(result).toEqual([])
  })

  it("returns rows when present", async () => {
    const rows = [
      { id: "h1", submission_id: "sub-1", from_status: "new", to_status: "contacted", changed_by_user_id: "u1", changed_at: "2026-06-15T00:00:00Z" },
    ]
    setupSupabaseMock({ data: rows, error: null })
    const result = await selectStatusHistory("sub-1")
    expect(result).toEqual(rows)
  })

  it("throws when the query errors", async () => {
    setupSupabaseMock({ data: null, error: { message: "db down" } })
    await expect(selectStatusHistory("sub-1")).rejects.toEqual({ message: "db down" })
  })
})
