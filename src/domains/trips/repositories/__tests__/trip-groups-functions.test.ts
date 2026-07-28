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
    "is",
    "update",
    "insert",
    "order",
    "limit",
    "or",
    "single",
    "maybeSingle",
  ]) {
    builder[m] = record(m)
  }
  return { builder, calls }
}

import {
  insertTripGroup,
  selectTripGroupById,
  selectTripGroupPublic,
  selectTripGroupsByAgency,
  selectTripGroupWithAgencyById,
  softDeleteTripGroup,
  updateTripGroup,
} from "../trip-groups"

const AGENCY_ID = "agency-1"
const TRIP_ID = "00000000-0000-4000-8000-000000000001"

beforeEach(() => {
  createClientMock.mockReset()
})

describe("insertTripGroup", () => {
  it("inserts a row and returns the new TripGroupRow", async () => {
    const inserted = {
      id: TRIP_ID,
      agency_id: AGENCY_ID,
      name: "Noronha",
      destination: "PE",
      departure_date: "2026-10-01",
      return_date: "2026-10-10",
      status: "draft",
      total_spots: 20,
      price_per_person_cents: 500000,
      currency: "BRL",
      slug: "noronha",
      cover_image_url: null,
      public_description: null,
      interest_deadline: null,
      deleted_at: null,
      created_at: "2026-01-01T00:00:00.000Z",
      updated_at: "2026-01-01T00:00:00.000Z",
    }
    const { builder } = setupChainMock({
      terminatorResult: { data: inserted, error: null },
      terminatorMethod: "single",
    })
    createClientMock.mockResolvedValue({ from: vi.fn(() => builder) })

    const result = await insertTripGroup({
      agency_id: AGENCY_ID,
      name: "Noronha",
      destination: "PE",
      departure_date: "2026-10-01",
      return_date: "2026-10-10",
      total_spots: 20,
      price_per_person_cents: 500000,
      slug: "noronha",
    })

    expect(builder.insert).toHaveBeenCalledWith(
      expect.objectContaining({ agency_id: AGENCY_ID, slug: "noronha" })
    )
    expect(builder.select).toHaveBeenCalled()
    expect(builder.single).toHaveBeenCalled()
    expect(result.id).toBe(TRIP_ID)
  })

  it("propagates insert errors", async () => {
    const { builder } = setupChainMock({
      terminatorResult: { data: null, error: { message: "constraint violation" } },
      terminatorMethod: "single",
    })
    createClientMock.mockResolvedValue({ from: vi.fn(() => builder) })

    await expect(
      insertTripGroup({
        agency_id: AGENCY_ID,
        name: "X",
        destination: "Y",
        departure_date: "2026-01-01",
        return_date: "2026-01-02",
        total_spots: 1,
        price_per_person_cents: 0,
        slug: "x",
      })
    ).rejects.toEqual({ message: "constraint violation" })
  })
})

describe("selectTripGroupById", () => {
  it("scopes by id + soft-deleted filter and joins the agency", async () => {
    const row = {
      id: TRIP_ID,
      agency_id: AGENCY_ID,
      agencies: { slug: "agency-slug" },
      deleted_at: null,
    }
    const { builder, calls } = setupChainMock({
      terminatorResult: { data: row, error: null },
      terminatorMethod: "single",
    })
    createClientMock.mockResolvedValue({ from: vi.fn(() => builder) })

    await selectTripGroupById(TRIP_ID)

    expect(calls.some((c) => c.method === "select")).toBe(true)
    expect(calls.some((c) => c.method === "eq" && c.args[0] === "id" && c.args[1] === TRIP_ID)).toBe(true)
    expect(calls.some((c) => c.method === "is" && c.args[0] === "deleted_at" && c.args[1] === null)).toBe(true)
  })

  it("propagates read errors", async () => {
    const { builder } = setupChainMock({
      terminatorResult: { data: null, error: { message: "RLS denied" } },
      terminatorMethod: "single",
    })
    createClientMock.mockResolvedValue({ from: vi.fn(() => builder) })

    await expect(selectTripGroupById(TRIP_ID)).rejects.toEqual({ message: "RLS denied" })
  })
})

describe("selectTripGroupPublic", () => {

  it("selects only the public allowlist of columns (H1, no agency_id/price/total_spots/currency/timestamps)", async () => {
    const row = {
      id: TRIP_ID,
      slug: "trip-slug",
      agencies: { slug: "agency-slug", name: "Agency", public_branding: null },
    }
    const { builder, calls } = setupChainMock({
      terminatorResult: { data: row, error: null },
      terminatorMethod: "maybeSingle",
    })
    createClientMock.mockResolvedValue({ from: vi.fn(() => builder) })

    await selectTripGroupPublic("agency-slug", "trip-slug")

    const selectCall = calls.find((c) => c.method === "select")
    expect(selectCall).toBeDefined()
    const projection = selectCall!.args[0] as string
    // H1: never `*` on the public surface — the anon trip page must not
    // be able to enumerate internal columns even if the row happens to
    // be cached or echoed by a different RPC.
    expect(projection).not.toMatch(/^\*$|,\s*\*\s*,?|\*\s*,/)
    // H1: explicitly forbid the columns that would leak tenant PnL or
    // internal row metadata.
    for (const forbidden of [
      "agency_id",
      "price_per_person_cents",
      "total_spots",
      "currency",
      "created_at",
      "updated_at",
      "deleted_at",
    ]) {
      expect(projection).not.toContain(forbidden)
    }
    // H1: the required public fields + agencies join must remain.
    expect(projection).toContain("id")
    expect(projection).toContain("name")
    expect(projection).toContain("slug")
    expect(projection).toContain("destination")
    expect(projection).toContain("departure_date")
    expect(projection).toContain("return_date")
    expect(projection).toContain("status")
    expect(projection).toContain("cover_image_url")
    expect(projection).toContain("public_description")
    expect(projection).toContain("interest_deadline")
    expect(projection).toMatch(/agencies!inner\([\w,\s]*slug[\w,\s]*name[\w,\s]*public_branding[\w,\s]*\)/)
  })
  it("returns null when no row matches (PGRST116)", async () => {
    const { builder } = setupChainMock({
      terminatorResult: { data: null, error: { code: "PGRST116", message: "no rows" } },
      terminatorMethod: "maybeSingle",
    })
    createClientMock.mockResolvedValue({ from: vi.fn(() => builder) })

    const result = await selectTripGroupPublic("agency-slug", "trip-slug")
    expect(result).toBeNull()
  })

  it("returns the row with nested agencies when present", async () => {
    const row = {
      id: TRIP_ID,
      agencies: { slug: "agency-slug", name: "Agency", public_branding: null },
    }
    const { builder } = setupChainMock({
      terminatorResult: { data: row, error: null },
      terminatorMethod: "maybeSingle",
    })
    createClientMock.mockResolvedValue({ from: vi.fn(() => builder) })

    const result = await selectTripGroupPublic("agency-slug", "trip-slug")
    expect(result?.id).toBe(TRIP_ID)
    expect(result?.agencies.slug).toBe("agency-slug")
  })

  it("propagates non-PGRST116 errors", async () => {
    const { builder } = setupChainMock({
      terminatorResult: { data: null, error: { message: "db offline" } },
      terminatorMethod: "maybeSingle",
    })
    createClientMock.mockResolvedValue({ from: vi.fn(() => builder) })

    await expect(selectTripGroupPublic("a", "b")).rejects.toEqual({ message: "db offline" })
  })
})

describe("selectTripGroupsByAgency", () => {
  it("returns an empty array when the query returns no rows", async () => {
    // No cursor → `.limit()` is awaited directly.
    const { builder } = setupChainMock({
      terminatorResult: { data: null, error: null },
      terminatorMethod: "limit",
    })
    createClientMock.mockResolvedValue({ from: vi.fn(() => builder) })

    const result = await selectTripGroupsByAgency(AGENCY_ID)
    expect(result).toEqual([])
  })

  it("propagates query errors", async () => {
    // No cursor → `.limit()` is awaited directly.
    const { builder } = setupChainMock({
      terminatorResult: { data: null, error: { message: "boom" } },
      terminatorMethod: "limit",
    })
    createClientMock.mockResolvedValue({ from: vi.fn(() => builder) })

    await expect(selectTripGroupsByAgency(AGENCY_ID)).rejects.toEqual({ message: "boom" })
  })
})

describe("updateTripGroup", () => {
  it("updates the row by id and returns the updated row", async () => {
    const updated = {
      id: TRIP_ID,
      name: "Updated",
    }
    const { builder } = setupChainMock({
      terminatorResult: { data: updated, error: null },
      terminatorMethod: "single",
    })
    createClientMock.mockResolvedValue({ from: vi.fn(() => builder) })

    const result = await updateTripGroup(TRIP_ID, { name: "Updated" })
    expect(result.id).toBe(TRIP_ID)
    expect(builder.update).toHaveBeenCalledWith({ name: "Updated" })
    expect(builder.eq).toHaveBeenCalledWith("id", TRIP_ID)
  })

  it("propagates update errors", async () => {
    const { builder } = setupChainMock({
      terminatorResult: { data: null, error: { message: "RLS denied" } },
      terminatorMethod: "single",
    })
    createClientMock.mockResolvedValue({ from: vi.fn(() => builder) })

    await expect(updateTripGroup(TRIP_ID, { name: "X" })).rejects.toEqual({ message: "RLS denied" })
  })
})

describe("softDeleteTripGroup", () => {
  it("sets deleted_at to the current ISO timestamp", async () => {
    const { builder, calls } = setupChainMock({
      terminatorResult: { data: null, error: null },
      terminatorMethod: "eq",
    })
    createClientMock.mockResolvedValue({ from: vi.fn(() => builder) })

    await softDeleteTripGroup(TRIP_ID)

    const updateCall = calls.find((c) => c.method === "update")
    expect(updateCall?.args[0]).toEqual({ deleted_at: expect.any(String) })
    expect(calls.some((c) => c.method === "eq" && c.args[0] === "id" && c.args[1] === TRIP_ID)).toBe(true)
  })

  it("propagates soft-delete errors", async () => {
    const { builder } = setupChainMock({
      terminatorResult: { data: null, error: { message: "permission denied" } },
      terminatorMethod: "eq",
    })
    createClientMock.mockResolvedValue({ from: vi.fn(() => builder) })

    await expect(softDeleteTripGroup(TRIP_ID)).rejects.toEqual({ message: "permission denied" })
  })
})

describe("selectTripGroupWithAgencyById", () => {
  it("returns null when no row matches (PGRST116)", async () => {
    const { builder } = setupChainMock({
      terminatorResult: { data: null, error: { code: "PGRST116", message: "no rows" } },
      terminatorMethod: "maybeSingle",
    })
    createClientMock.mockResolvedValue({ from: vi.fn(() => builder) })

    const result = await selectTripGroupWithAgencyById(TRIP_ID)
    expect(result).toBeNull()
  })

  it("flattens the joined agency slug into agency_slug", async () => {
    const row = {
      id: TRIP_ID,
      agency_id: AGENCY_ID,
      agencies: { slug: "agency-slug" },
    }
    const { builder } = setupChainMock({
      terminatorResult: { data: row, error: null },
      terminatorMethod: "maybeSingle",
    })
    createClientMock.mockResolvedValue({ from: vi.fn(() => builder) })

    const result = await selectTripGroupWithAgencyById(TRIP_ID)
    expect(result?.agency_slug).toBe("agency-slug")
    expect(result?.id).toBe(TRIP_ID)
  })

  it("propagates non-PGRST116 errors", async () => {
    const { builder } = setupChainMock({
      terminatorResult: { data: null, error: { message: "db down" } },
      terminatorMethod: "maybeSingle",
    })
    createClientMock.mockResolvedValue({ from: vi.fn(() => builder) })

    await expect(selectTripGroupWithAgencyById(TRIP_ID)).rejects.toEqual({ message: "db down" })
  })
})