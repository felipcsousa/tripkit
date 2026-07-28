import { describe, it, expect, vi, beforeEach } from "vitest"
import type { Call } from "@/test/supabase-mock"

const createClientMock = vi.fn()

vi.mock("server-only", () => ({}))
vi.mock("@/integrations/supabase/server", () => ({
  createClient: () => createClientMock(),
}))

interface ThenableBuilder {
  [key: string]: ReturnType<typeof vi.fn>
  then: ReturnType<typeof vi.fn>
}

function makeThenable({
  terminator,
  terminatorResult,
}: {
  terminator: string
  terminatorResult: { data: unknown; error: unknown }
}): { builder: ThenableBuilder; calls: Call[] } {
  const calls: Call[] = []
  const builder: Record<string, ReturnType<typeof vi.fn>> = {}
  const record = (method: string) => vi.fn((...args: unknown[]) => {
    calls.push({ method, args })
    if (method === terminator) {
      // terminator returns a Promise, but to keep the chain alive we
      // make it thenable by returning the same builder. This mimics
      // supabase's PostgrestFilterBuilder, which is itself awaitable.
      return builder
    }
    return builder
  })
  for (const m of [
    "from",
    "select",
    "insert",
    "update",
    "eq",
    "in",
    "is",
    "order",
    "single",
    "maybeSingle",
  ]) {
    builder[m] = record(m)
  }
  // Make the builder awaitable.
  builder.then = vi.fn((resolve) => resolve(terminatorResult))
  return { builder: builder as ThenableBuilder, calls }
}

import {
  selectFormFieldsByTrip,
  insertFormField,
  updateFormField,
  softDeleteFormField,
  restoreFormField,
  countSubmissionsByField,
} from "../form-fields"

beforeEach(() => {
  createClientMock.mockReset()
})

function setupChain(opts: {
  terminator?: string
  data?: unknown
  error?: unknown
} = {}) {
  const { builder, calls } = makeThenable({
    terminator: opts.terminator ?? "single",
    terminatorResult: { data: opts.data ?? null, error: opts.error ?? null },
  })
  createClientMock.mockResolvedValue({
    from: vi.fn((table: string) => {
      calls.push({ method: "from", args: [table] })
      return builder
    }),
  })
  return { builder, calls }
}

describe("selectFormFieldsByTrip", () => {
  it("queries form_fields scoped by trip, filters out soft-deleted rows by default, and orders by sort_order", async () => {
    const { calls } = setupChain({
      terminator: "is",
      data: [],
    })
    const rows = await selectFormFieldsByTrip("trip-1")
    expect(calls.some((c) => c.method === "from" && c.args[0] === "form_fields")).toBe(true)
    expect(calls.some((c) => c.method === "select" && c.args[0] === "*")).toBe(true)
    expect(calls.some((c) => c.method === "eq" && c.args[0] === "trip_group_id" && c.args[1] === "trip-1")).toBe(true)
    expect(calls.some((c) => c.method === "order" && c.args[0] === "sort_order")).toBe(true)
    expect(calls.some((c) => c.method === "is" && c.args[0] === "deleted_at" && c.args[1] === null)).toBe(true)
    expect(rows).toEqual([])
  })

  it("omits the deleted_at filter when includeDeleted=true", async () => {
    const { calls } = setupChain({
      terminator: "order",
      data: [],
    })
    await selectFormFieldsByTrip("trip-1", true)
    expect(calls.some((c) => c.method === "is")).toBe(false)
  })

  it("returns the rows returned by the query", async () => {
    const row = {
      id: "f-1",
      trip_group_id: "trip-1",
      type: "short_text",
      label: "Nome",
      placeholder: null,
      help_text: null,
      is_required: false,
      sort_order: 0,
      options: null,
      deleted_at: null,
      created_at: "2026-06-25T00:00:00Z",
      updated_at: "2026-06-25T00:00:00Z",
    }
    setupChain({
      terminator: "is",
      data: [row],
    })
    const rows = await selectFormFieldsByTrip("trip-1")
    expect(rows).toHaveLength(1)
    expect(rows[0]?.id).toBe("f-1")
  })

  it("throws when the query returns an error", async () => {
    setupChain({
      terminator: "is",
      error: { message: "db down" },
    })
    await expect(selectFormFieldsByTrip("trip-1")).rejects.toEqual({ message: "db down" })
  })

  it("returns an empty array when data is null", async () => {
    setupChain({ terminator: "is", data: null })
    const rows = await selectFormFieldsByTrip("trip-1")
    expect(rows).toEqual([])
  })
})

describe("insertFormField", () => {
  it("inserts a row, selects, and returns the inserted record", async () => {
    const inserted = {
      id: "f-1",
      trip_group_id: "trip-1",
      type: "short_text",
      label: "Nome",
      placeholder: null,
      help_text: null,
      is_required: false,
      sort_order: 0,
      options: null,
      deleted_at: null,
      created_at: "2026-06-25T00:00:00Z",
      updated_at: "2026-06-25T00:00:00Z",
    }
    const { calls } = setupChain({
      terminator: "single",
      data: inserted,
    })
    const result = await insertFormField({
      trip_group_id: "trip-1",
      type: "short_text",
      label: "Nome",
      placeholder: null,
      help_text: null,
      is_required: false,
      sort_order: 0,
      options: null,
    })
    expect(calls.some((c) => c.method === "insert")).toBe(true)
    expect(calls.some((c) => c.method === "single")).toBe(true)
    expect(result.id).toBe("f-1")
  })

  it("throws when the insert fails", async () => {
    setupChain({
      terminator: "single",
      error: { message: "constraint violation" },
    })
    await expect(
      insertFormField({
        trip_group_id: "trip-1",
        type: "short_text",
        label: "Nome",
        placeholder: null,
        help_text: null,
        is_required: false,
        sort_order: 0,
        options: null,
      })
    ).rejects.toEqual({ message: "constraint violation" })
  })
})

describe("updateFormField", () => {
  it("patches the row by id and returns the updated record", async () => {
    const updated = {
      id: "f-1",
      trip_group_id: "trip-1",
      type: "short_text",
      label: "Nome atualizado",
      placeholder: null,
      help_text: null,
      is_required: false,
      sort_order: 0,
      options: null,
      deleted_at: null,
      created_at: "2026-06-25T00:00:00Z",
      updated_at: "2026-06-25T00:00:00Z",
    }
    const { calls } = setupChain({
      terminator: "single",
      data: updated,
    })
    const result = await updateFormField("f-1", "trip-1", { label: "Nome atualizado" })
    expect(calls.some((c) => c.method === "update")).toBe(true)
    expect(calls.some((c) => c.method === "eq" && c.args[0] === "id" && c.args[1] === "f-1")).toBe(true)
    expect(calls.some((c) => c.method === "eq" && c.args[0] === "trip_group_id" && c.args[1] === "trip-1")).toBe(true)
    expect(calls.some((c) => c.method === "single")).toBe(true)
    expect(result.label).toBe("Nome atualizado")
  })

  it("throws when the update fails", async () => {
    setupChain({
      terminator: "single",
      error: { message: "not found" },
    })
    await expect(updateFormField("f-x", "trip-1", { label: "X" })).rejects.toEqual({ message: "not found" })
  })
})

describe("softDeleteFormField", () => {
  it("marks the field as deleted with the current ISO timestamp", async () => {
    const { calls } = setupChain({
      terminator: "eq",
      data: null,
    })
    await softDeleteFormField("f-1", "trip-1")
    const updateCall = calls.find((c) => c.method === "update")
    expect(updateCall?.args[0]).toEqual({ deleted_at: expect.any(String) })
    expect(calls.some((c) => c.method === "eq" && c.args[0] === "id" && c.args[1] === "f-1")).toBe(true)
    expect(calls.some((c) => c.method === "eq" && c.args[0] === "trip_group_id" && c.args[1] === "trip-1")).toBe(true)
  })

  it("throws when the update fails", async () => {
    setupChain({
      terminator: "eq",
      error: { message: "db down" },
    })
    await expect(softDeleteFormField("f-1", "trip-1")).rejects.toEqual({ message: "db down" })
  })
})

describe("restoreFormField", () => {
  it("clears deleted_at on the target row", async () => {
    const { calls } = setupChain({
      terminator: "eq",
      data: null,
    })
    await restoreFormField("f-1", "trip-1")
    const updateCall = calls.find((c) => c.method === "update")
    expect(updateCall?.args[0]).toEqual({ deleted_at: null })
    expect(calls.some((c) => c.method === "eq" && c.args[0] === "id" && c.args[1] === "f-1")).toBe(true)
    expect(calls.some((c) => c.method === "eq" && c.args[0] === "trip_group_id" && c.args[1] === "trip-1")).toBe(true)
  })

  it("throws when the update fails", async () => {
    setupChain({
      terminator: "eq",
      error: { message: "db down" },
    })
    await expect(restoreFormField("f-1", "trip-1")).rejects.toEqual({ message: "db down" })
  })
})

describe("countSubmissionsByField", () => {
  it("counts distinct custom-field keys across submissions for the trip", async () => {
    setupChain({
      terminator: "eq",
      data: [
        { custom_field_values: { "f-1": "Maria", "f-2": "maria@x.com" } },
        { custom_field_values: { "f-1": "João" } },
        { custom_field_values: { "f-3": ["A", "B"] } },
      ],
    })
    const counts = await countSubmissionsByField("trip-1")
    expect(counts).toEqual({ "f-1": 2, "f-2": 1, "f-3": 1 })
  })

  it("treats null custom_field_values as empty", async () => {
    setupChain({
      terminator: "eq",
      data: [
        { custom_field_values: null },
        { custom_field_values: { "f-1": "X" } },
      ],
    })
    const counts = await countSubmissionsByField("trip-1")
    expect(counts).toEqual({ "f-1": 1 })
  })

  it("returns an empty object when there are no submissions", async () => {
    setupChain({ terminator: "eq", data: [] })
    const counts = await countSubmissionsByField("trip-1")
    expect(counts).toEqual({})
  })

  it("returns an empty object when data is null", async () => {
    setupChain({ terminator: "eq", data: null })
    const counts = await countSubmissionsByField("trip-1")
    expect(counts).toEqual({})
  })

  it("throws when supabase returns an error", async () => {
    setupChain({ terminator: "eq", error: { message: "db down" } })
    await expect(countSubmissionsByField("trip-1")).rejects.toEqual({ message: "db down" })
  })
})