import { describe, it, expect, vi, beforeEach } from "vitest"

vi.mock("server-only", () => ({}))
vi.mock("@/integrations/supabase/server", () => ({
  createClient: () => mockSupabase,
}))
vi.mock("@/domains/_shared/current-agency", () => ({
  getCurrentAgencyId: vi.fn().mockResolvedValue("agency-1"),
}))
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }))

const mockSupabase = { from: vi.fn() }
const TRIP_ID = "00000000-0000-0000-0000-000000000000"

const chain = {
  insert: vi.fn().mockReturnThis(),
  select: vi.fn().mockReturnThis(),
  single: vi.fn().mockResolvedValue({
    data: {
      id: "f-1",
      trip_group_id: TRIP_ID,
      type: "short_text",
      label: "Sem rótulo",
      sort_order: 0,
      is_required: false,
      placeholder: null,
      help_text: null,
      options: null,
      deleted_at: null,
      created_at: "2026-06-07T00:00:00Z",
      updated_at: "2026-06-07T00:00:00Z",
    },
    error: null,
  }),
}
mockSupabase.from.mockReturnValue(chain)

import { addFormFieldAction } from "@/domains/trips/actions"

describe("addFormFieldAction (new signature)", () => {
  beforeEach(() => vi.clearAllMocks())

  it("creates a field with type and sortOrder, defaulting label to 'Sem rótulo'", async () => {
    const result = await addFormFieldAction({
      tripId: TRIP_ID,
      type: "short_text",
      sortOrder: 0,
    })
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.field.id).toBe("f-1")
      expect(result.field.type).toBe("short_text")
    }
  })

  it("returns a localized error on failure", async () => {
    chain.single.mockResolvedValueOnce({
      data: null,
      error: { message: "db down" },
    })
    const result = await addFormFieldAction({
      tripId: TRIP_ID,
      type: "email",
      sortOrder: 1,
    })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toBe("Não foi possível adicionar o campo.")
  })

  it("creates a single_choice field even when no options are provided (dogfood bug #13: schema was rejecting initial create)", async () => {
    const result = await addFormFieldAction({
      tripId: TRIP_ID,
      type: "single_choice",
      sortOrder: 2,
    })
    expect(result.ok).toBe(true)
  })

  it("creates a multi_choice field even when no options are provided (same flow as single_choice)", async () => {
    const result = await addFormFieldAction({
      tripId: TRIP_ID,
      type: "multi_choice",
      sortOrder: 3,
    })
    expect(result.ok).toBe(true)
  })
})
