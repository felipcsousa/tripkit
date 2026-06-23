import { describe, it, expect, vi, beforeEach } from "vitest"

const repoUpdateFormField = vi.fn()

vi.mock("server-only", () => ({}))
vi.mock("@/domains/trips/repositories/form-fields", () => ({
  updateFormField: (...args: unknown[]) => repoUpdateFormField(...args),
}))

import { updateFormFieldAction } from "@/domains/trips/actions"

describe("updateFormFieldAction", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("patches only provided fields", async () => {
    repoUpdateFormField.mockResolvedValueOnce({ id: "f-1" })
    const result = await updateFormFieldAction("f-1", {
      label: "Email profissional",
      is_required: true,
    })
    expect(result.ok).toBe(true)
    expect(repoUpdateFormField).toHaveBeenCalledWith("f-1", {
      label: "Email profissional",
      is_required: true,
    })
  })

  it("returns a localized error when the update fails", async () => {
    repoUpdateFormField.mockRejectedValueOnce(new Error("db error"))
    const result = await updateFormFieldAction("f-1", { label: "x" })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toBe("Não foi possível salvar o campo.")
  })
})
