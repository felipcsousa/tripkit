import { describe, it, expect, vi, beforeEach } from "vitest"

vi.mock("server-only", () => ({}))
vi.mock("@/integrations/supabase/server", () => ({
  createClient: () => mockSupabase,
}))
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }))

const updateEq = vi.fn().mockResolvedValue({ data: null, error: null })
const update = vi.fn().mockReturnValue({ eq: updateEq })
const mockSupabase = { from: vi.fn().mockReturnValue({ update }) }

import { updateFormFieldAction } from "@/domains/trips/actions"

describe("updateFormFieldAction", () => {
  beforeEach(() => vi.clearAllMocks())

  it("patches only provided fields", async () => {
    const result = await updateFormFieldAction("f-1", { label: "Email profissional", is_required: true })
    expect(result.ok).toBe(true)
    expect(update).toHaveBeenCalledWith({ label: "Email profissional", is_required: true })
    expect(updateEq).toHaveBeenCalledWith("id", "f-1")
  })

  it("returns a localized error when the update fails", async () => {
    updateEq.mockResolvedValueOnce({ data: null, error: { message: "db error" } })
    const result = await updateFormFieldAction("f-1", { label: "x" })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toBe("Não foi possível salvar o campo.")
  })
})
