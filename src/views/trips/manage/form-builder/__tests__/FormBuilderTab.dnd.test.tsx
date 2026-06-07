// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react"

vi.mock("@/domains/trips/actions", () => ({
  addFormFieldAction: vi.fn(),
  updateFormFieldAction: vi.fn(),
  archiveFormFieldAction: vi.fn(),
  reinstateFormFieldAction: vi.fn(),
  reorderFormFieldsAction: vi.fn(),
}))

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }))

import { FormBuilderTab } from "@/views/trips/manage/form-builder/FormBuilderTab"
import { addFormFieldAction, reorderFormFieldsAction } from "@/domains/trips/actions"
import type { FormFieldRow } from "@/domains/trips/repositories/form-fields"

const active: (FormFieldRow & { responseCount: number })[] = [
  { id: "c-1", trip_group_id: "t-1", type: "short_text", label: "A", placeholder: null, help_text: null, is_required: false, sort_order: 0, options: null, deleted_at: null, created_at: "", updated_at: "", responseCount: 0 },
]

describe("FormBuilderTab (DnD)", () => {
  beforeEach(() => vi.clearAllMocks())
  afterEach(() => cleanup())

  it("adds a field at the end when its sidebar type is clicked (fallback for click-only)", async () => {
    vi.mocked(addFormFieldAction).mockResolvedValue({ ok: true, field: { ...active[0], id: "c-2", type: "email" } })
    render(<FormBuilderTab tripId="t-1" active={active} archived={[]} />)
    fireEvent.click(screen.getByRole("button", { name: "Adicionar campo Email" }))
    await waitFor(() => expect(addFormFieldAction).toHaveBeenCalledWith({ tripId: "t-1", type: "email", sortOrder: 1 }))
  })
})
