// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, screen, fireEvent, cleanup } from "@testing-library/react"

vi.mock("@/domains/trips/actions", () => ({
  addFormFieldAction: vi.fn(),
  updateFormFieldAction: vi.fn(),
  archiveFormFieldAction: vi.fn(),
  reinstateFormFieldAction: vi.fn(),
  reorderFormFieldsAction: vi.fn(),
}))

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}))

import { FormBuilderTab } from "@/views/trips/manage/form-builder/FormBuilderTab"
import { addFormFieldAction } from "@/domains/trips/actions"
import type { FormFieldRow } from "@/domains/trips/repositories/form-fields"

const fields: (FormFieldRow & { responseCount: number })[] = [
  { id: "c-1", trip_group_id: "t-1", type: "short_text", label: "Inicial", placeholder: null, help_text: null, is_required: false, sort_order: 0, options: null, deleted_at: null, created_at: "", updated_at: "", responseCount: 0 },
  { id: "c-2", trip_group_id: "t-1", type: "short_text", label: "Segundo", placeholder: null, help_text: null, is_required: false, sort_order: 1, options: null, deleted_at: null, created_at: "", updated_at: "", responseCount: 0 },
]

describe("FormBuilderTab — Workstream A (editing state unification)", () => {
  beforeEach(() => vi.clearAllMocks())
  afterEach(() => cleanup())

  // Workstream A, issue #1 (Polish 3.5 update): on desktop, the edit sheet
  // is no longer in the DOM at all — clicking a card expands the inline
  // editor; clicking Concluído inside the inline editor is what clears
  // editingFieldId. This test now exercises that desktop contract.
  it("clears editing state when the desktop inline editor is dismissed via onDone", () => {
    vi.mocked(addFormFieldAction).mockResolvedValue({ ok: true, field: { ...fields[0], id: "c-2", type: "email" } })
    render(<FormBuilderTab tripId="t-1" active={fields} archived={[]} />)
    fireEvent.click(screen.getAllByTestId("field-card-collapsed")[0])
    expect(screen.getByTestId("field-card-expanded")).toBeInTheDocument()
    // The edit sheet must NOT be mounted on desktop.
    expect(document.querySelector("[data-slot=sheet-content]")).toBeNull()
    // Concluído in the inline editor clears editing state.
    fireEvent.click(screen.getByRole("button", { name: "Concluído" }))
    expect(screen.queryByTestId("field-card-expanded")).not.toBeInTheDocument()
    expect(screen.getAllByTestId("field-card-collapsed")).toHaveLength(fields.length)
  })

  // Workstream A, issue #2/#4: editingFieldId is the single source of truth
  // for what is being edited. The desktop canvas never shows >1 expanded card.
  it("never has two cards expanded simultaneously on desktop", () => {
    render(<FormBuilderTab tripId="t-1" active={fields} archived={[]} />)
    fireEvent.click(screen.getAllByTestId("field-card-collapsed")[0])
    expect(screen.getByTestId("field-card-expanded")).toBeInTheDocument()
    // After expanding the first card, the second card is the only one
    // still in the collapsed state, so a singular query works.
    fireEvent.click(screen.getByTestId("field-card-collapsed"))
    expect(screen.getAllByTestId("field-card-expanded")).toHaveLength(1)
  })

  // Workstream A, issue #8: onCardMoveUp/onCardMoveDown are no-ops that
  // confused code. They are removed. Pressing Alt+Arrow is a no-op
  // (KeyboardSensor from dnd-kit owns keyboard reordering).
  it("does not render move-up/move-down controls on field cards", () => {
    render(<FormBuilderTab tripId="t-1" active={fields} archived={[]} />)
    expect(screen.queryByRole("button", { name: /mover para (cima|acima)/i })).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: /mover para (baixo|abaixo)/i })).not.toBeInTheDocument()
  })
})
