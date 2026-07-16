import { describe, it, expect, vi, beforeEach } from "vitest"
import type { Call } from "@/test/supabase-mock"

function terminal(result: { data: unknown; error: unknown; count?: number | null }) {
  return {
    then: (resolve: (v: unknown) => void) => Promise.resolve(result).then(resolve),
  }
}

const createClientMock = vi.fn()

vi.mock("server-only", () => ({}))
vi.mock("@/integrations/supabase/server", () => ({
  createClient: () => createClientMock(),
}))

import {
  selectCustomersPageByAgency,
  selectTravelerAggregatesByAgency,
  getCustomerCountByAgency,
  selectCustomerDetailById,
  selectTravelerDisplayNameById,
  normalizeCustomerSearch,
  CUSTOMER_SEARCH_MAX_LEN,
} from "../customer-directory"

type TableResult = { data?: unknown; error?: unknown; count?: number | null | undefined }

function setupBuilder(
  perTable: Record<string, TableResult> = {},
  defaults: TableResult = {},
) {
  const calls: Call[] = []
  const merged: Record<string, TableResult> = {}
  for (const [k, v] of Object.entries(perTable)) {
    merged[k] = { ...defaults, ...v }
  }
  const tableResults: Record<string, TableResult> = merged
  const allBuilders: Record<string, Record<string, unknown>> = {}
  const builderFor = (table: string) => {
    if (allBuilders[table]) return allBuilders[table]
    const calls: Call[] = []
    const result = () => {
      const r = tableResults[table] ?? tableResults["__default__"] ?? {}
      return {
        data: "data" in r ? r.data : [],
        error: r.error ?? null,
        count: r.count ?? null,
      }
    }
    const builder: Record<string, unknown> = {}
    for (const m of ["select", "eq", "or", "order", "range", "in", "not", "single", "maybeSingle"]) {
      builder[m] = vi.fn((...args: unknown[]) => {
        calls.push({ method: m, args })
        if (TERMINATING.has(m)) return terminal(result())
        return builder
      })
    }
    builder.then = (resolve: (v: unknown) => void) =>
      Promise.resolve(result()).then(resolve)
    allBuilders[table] = builder
    return builder
  }

  const perTableKeys = Object.keys(perTable)
  const sharedBuilder = perTableKeys.length === 0 ? builderFor("__default__") : null
  if (sharedBuilder) allBuilders["__default__"] = sharedBuilder
  for (const t of perTableKeys) builderFor(t)

  const fromFn = vi.fn((table: string) => {
    if (sharedBuilder) return sharedBuilder
    return builderFor(table)
  })
  createClientMock.mockReturnValue({ from: fromFn })

  const primaryTable = perTableKeys[0] ?? "__default__"
  return {
    calls,
    builder: allBuilders[primaryTable]!,
    fromFn,
    builderFor,
  }
}

const TERMINATING = new Set(["range", "single", "maybeSingle"])

beforeEach(() => vi.clearAllMocks())

describe("normalizeCustomerSearch", () => {
  it("returns empty for null/undefined/empty", () => {
    expect(normalizeCustomerSearch(undefined)).toBe("")
    expect(normalizeCustomerSearch(null)).toBe("")
    expect(normalizeCustomerSearch("")).toBe("")
  })

  it("trims whitespace", () => {
    expect(normalizeCustomerSearch("  abc  ")).toBe("abc")
  })

  it("truncates to CUSTOMER_SEARCH_MAX_LEN", () => {
    const s = "a".repeat(CUSTOMER_SEARCH_MAX_LEN + 10)
    expect(normalizeCustomerSearch(s)).toHaveLength(CUSTOMER_SEARCH_MAX_LEN)
  })
})

describe("selectCustomersPageByAgency", () => {
  it("queries travelers scoped by agency_id with default ordering and page size", async () => {
    const { builder, fromFn } = setupBuilder()
    await selectCustomersPageByAgency("agency-1")
    expect(fromFn).toHaveBeenCalledWith("travelers")
    expect(builder.select).toHaveBeenCalledWith(
      "id, agency_id, full_name, email, phone, created_at, updated_at",
    )
    expect(builder.eq).toHaveBeenCalledWith("agency_id", "agency-1")
    expect(builder.order).toHaveBeenCalledWith("updated_at", { ascending: false })
    expect(builder.order).toHaveBeenCalledWith("id", { ascending: false })
    expect(builder.range).toHaveBeenCalledWith(0, 24)
  })

  it("applies ILIKE search across full_name, email, phone when search is provided", async () => {
    const { builder } = setupBuilder()
    await selectCustomersPageByAgency("agency-1", { search: "maria" })
    expect(builder.or).toHaveBeenCalledWith(
      "full_name.ilike.*maria*,email.ilike.*maria*,phone.ilike.*maria*",
    )
  })

  it("escapes PostgREST special characters in search", async () => {
    const { builder } = setupBuilder()
    await selectCustomersPageByAgency("agency-1", { search: "x@y,eq.y" })
    expect((builder.or as ReturnType<typeof vi.fn>).mock.calls[0]?.[0] ?? "").toContain(
      "x@y\\,eq.y",
    )
  })

  it("escapes SQL LIKE wildcards in search without double-escaping", async () => {
    const { builder } = setupBuilder()
    await selectCustomersPageByAgency("agency-1", { search: "100%" })
    const arg = (builder.or as ReturnType<typeof vi.fn>).mock.calls[0]?.[0] ?? ""
    expect(arg).toContain("100\\%")
    expect(arg).not.toContain("100\\\\%")
  })

  it("escapes * so PostgREST does not interpret it as a wildcard boundary", async () => {
    const { builder } = setupBuilder()
    await selectCustomersPageByAgency("agency-1", { search: "foo*bar" })
    const arg = (builder.or as ReturnType<typeof vi.fn>).mock.calls[0]?.[0] ?? ""
    expect(arg).toContain("foo\\*bar")
  })

  it("truncates oversized search to CUSTOMER_SEARCH_MAX_LEN", async () => {
    const { builder } = setupBuilder()
    const longSearch = "a".repeat(CUSTOMER_SEARCH_MAX_LEN + 10)
    await selectCustomersPageByAgency("agency-1", { search: longSearch })
    const arg = (builder.or as ReturnType<typeof vi.fn>).mock.calls[0]?.[0] ?? ""
    const match = arg.match(/\*([a]+)\*/)
    expect(match?.[1]?.length).toBe(CUSTOMER_SEARCH_MAX_LEN)
  })

  it("returns the requested range of rows", async () => {
    const rows = Array.from({ length: 25 }, (_, i) => ({
      id: `t-${i}`,
      agency_id: "a-1",
      full_name: `Maria ${i}`,
      email: `m${i}@a`,
      phone: "",
      created_at: "2026-06-01T00:00:00.000Z",
      updated_at: "2026-06-10T00:00:00.000Z",
    }))
    setupBuilder({ travelers: { data: rows } })
    const out = await selectCustomersPageByAgency("agency-1")
    expect(out).toHaveLength(25)
  })

  it("returns the rows when fewer than page size", async () => {
    setupBuilder({
      travelers: {
        data: [
          {
            id: "t-1",
            agency_id: "a-1",
            full_name: "Maria",
            email: "m@a",
            phone: "",
            created_at: "2026-06-01T00:00:00.000Z",
            updated_at: "2026-06-10T00:00:00.000Z",
          },
        ],
      },
    })
    const out = await selectCustomersPageByAgency("agency-1")
    expect(out).toHaveLength(1)
  })

  it("respects an explicit offset and pageSize", async () => {
    const { builder } = setupBuilder()
    await selectCustomersPageByAgency("agency-1", { offset: 50, pageSize: 10 })
    expect(builder.range).toHaveBeenCalledWith(50, 59)
  })

  it("throws when supabase returns an error", async () => {
    setupBuilder({ travelers: { data: null, error: { message: "boom" } } })
    await expect(selectCustomersPageByAgency("agency-1")).rejects.toThrow()
  })
})

describe("selectTravelerAggregatesByAgency", () => {
  it("returns an empty map when no traveler ids are passed", async () => {
    const { fromFn } = setupBuilder()
    const out = await selectTravelerAggregatesByAgency("agency-1", [])
    expect(out).toEqual({})
    expect(fromFn).not.toHaveBeenCalled()
  })

  it("queries trip_submissions and payment_installments in parallel", async () => {
    const { fromFn } = setupBuilder()
    await selectTravelerAggregatesByAgency("agency-1", ["t-1"])
    expect(fromFn).toHaveBeenCalledWith("trip_submissions")
    expect(fromFn).toHaveBeenCalledWith("payment_installments")
  })

  it("aggregates submission counts, won counts, and revenue per traveler", async () => {
    setupBuilder({
      trip_submissions: {
        data: [
          { traveler_id: "t-1", status: "won", updated_at: "2026-06-10T00:00:00.000Z" },
          { traveler_id: "t-1", status: "lead", updated_at: "2026-06-12T00:00:00.000Z" },
        ],
      },
      payment_installments: {
        data: [
          { paid_amount_cents: 100, payment_plans: [{ traveler_id: "t-1" }] },
          { paid_amount_cents: 50, payment_plans: [{ traveler_id: "t-1" }] },
        ],
      },
    })
    const out = await selectTravelerAggregatesByAgency("agency-1", ["t-1"])
    expect(out["t-1"]?.submissions_count).toBe(2)
    expect(out["t-1"]?.won_count).toBe(1)
    expect(out["t-1"]?.paid_revenue_cents).toBe(150)
    expect(out["t-1"]?.last_activity_at).toBe("2026-06-12T00:00:00.000Z")
  })

  it("scopes by agency_id and traveler_ids", async () => {
    const { builder } = setupBuilder()
    await selectTravelerAggregatesByAgency("agency-1", ["t-1"])
    const eqCalls = (builder.eq as ReturnType<typeof vi.fn>).mock.calls
    const agencyCall = eqCalls.find((c) => c[0] === "trip_groups.agency_id" || c[0] === "payment_plans.agency_id")
    expect(agencyCall).toBeDefined()
    const inCalls = (builder.in as ReturnType<typeof vi.fn>).mock.calls
    expect(inCalls.length).toBeGreaterThan(0)
    expect(inCalls[0]?.[1]).toEqual(["t-1"])
  })

  it("skips rows with no traveler_id from payment_plans", async () => {
    setupBuilder({
      trip_submissions: { data: [] },
      payment_installments: {
        data: [{ paid_amount_cents: 100, payment_plans: [] }],
      },
    })
    const out = await selectTravelerAggregatesByAgency("agency-1", ["t-1"])
    expect(out).toEqual({})
  })

  it("throws when supabase returns an error on submissions", async () => {
    setupBuilder({
      trip_submissions: { data: null, error: { message: "boom" } },
    })
    await expect(selectTravelerAggregatesByAgency("agency-1", ["t-1"])).rejects.toThrow()
  })

  it("throws when supabase returns an error on revenue", async () => {
    setupBuilder({
      payment_installments: { data: null, error: { message: "boom" } },
    })
    await expect(selectTravelerAggregatesByAgency("agency-1", ["t-1"])).rejects.toThrow()
  })
})

describe("getCustomerCountByAgency", () => {
  it("returns the exact count from travelers scoped by agency", async () => {
    const { builder } = setupBuilder({ travelers: { data: null, count: 42 } })
    const count = await getCustomerCountByAgency("agency-1")
    expect(count).toBe(42)
    expect(builder.select).toHaveBeenCalledWith("id", { count: "exact", head: true })
    expect(builder.eq).toHaveBeenCalledWith("agency_id", "agency-1")
  })

  it("returns 0 when count is null", async () => {
    setupBuilder({ travelers: { data: null, count: null } })
    const count = await getCustomerCountByAgency("agency-1")
    expect(count).toBe(0)
  })

  it("applies the same normalized search clause as the page query", async () => {
    const { builder } = setupBuilder({ travelers: { data: null, count: 5 } })
    const longSearch = "a".repeat(CUSTOMER_SEARCH_MAX_LEN + 10)
    await getCustomerCountByAgency("agency-1", longSearch)
    const arg = (builder.or as ReturnType<typeof vi.fn>).mock.calls[0]?.[0] ?? ""
    expect(arg).toBe(`full_name.ilike.*${"a".repeat(CUSTOMER_SEARCH_MAX_LEN)}*,email.ilike.*${"a".repeat(CUSTOMER_SEARCH_MAX_LEN)}*,phone.ilike.*${"a".repeat(CUSTOMER_SEARCH_MAX_LEN)}*`)
  })

  it("truncates oversized search to CUSTOMER_SEARCH_MAX_LEN (same as page query)", async () => {
    const { builder } = setupBuilder({ travelers: { data: null, count: 5 } })
    await getCustomerCountByAgency("agency-1", "  " + "x".repeat(CUSTOMER_SEARCH_MAX_LEN + 10) + "  ")
    const arg = (builder.or as ReturnType<typeof vi.fn>).mock.calls[0]?.[0] ?? ""
    const match = arg.match(/\*([x]+)\*/)
    expect(match?.[1]?.length).toBe(CUSTOMER_SEARCH_MAX_LEN)
  })

  it("throws when supabase returns an error", async () => {
    setupBuilder({ travelers: { data: null, error: { message: "boom" } } })
    await expect(getCustomerCountByAgency("agency-1")).rejects.toThrow()
  })
})

describe("selectTravelerDisplayNameById", () => {
  it("selects only full_name scoped by traveler id and agency", async () => {
    const { builder, fromFn } = setupBuilder({
      travelers: { data: { full_name: "Maria" } },
    })

    await expect(
      selectTravelerDisplayNameById("t-1", "agency-1"),
    ).resolves.toBe("Maria")
    expect(fromFn).toHaveBeenCalledWith("travelers")
    expect(builder.select).toHaveBeenCalledWith("full_name")
    expect(builder.eq).toHaveBeenCalledWith("id", "t-1")
    expect(builder.eq).toHaveBeenCalledWith("agency_id", "agency-1")
    expect(builder.maybeSingle).toHaveBeenCalled()
  })

  it("returns null when the traveler is not found", async () => {
    setupBuilder({ travelers: { data: null } })

    await expect(
      selectTravelerDisplayNameById("missing", "agency-1"),
    ).resolves.toBeNull()
  })
})

describe("selectCustomerDetailById", () => {
  it("returns the traveler row scoped by id and agency", async () => {
    const { builder, fromFn } = setupBuilder({
      travelers: {
        data: {
          id: "t-1",
          agency_id: "agency-1",
          full_name: "Maria",
          email: "m@a",
          phone: "",
          created_at: "2026-06-01T00:00:00.000Z",
          updated_at: "2026-06-10T00:00:00.000Z",
        },
      },
    })
    const row = await selectCustomerDetailById("t-1", "agency-1")
    expect(row?.id).toBe("t-1")
    expect(fromFn).toHaveBeenCalledWith("travelers")
    expect(builder.eq).toHaveBeenCalledWith("id", "t-1")
    expect(builder.eq).toHaveBeenCalledWith("agency_id", "agency-1")
    expect(builder.maybeSingle).toHaveBeenCalled()
  })

  it("returns null when the traveler is not found", async () => {
    setupBuilder({ travelers: { data: null } })
    const row = await selectCustomerDetailById("missing", "agency-1")
    expect(row).toBeNull()
  })

  it("throws when supabase returns an unexpected error", async () => {
    setupBuilder({ travelers: { data: null, error: { message: "boom" } } })
    await expect(selectCustomerDetailById("t-1", "agency-1")).rejects.toThrow()
  })
})
