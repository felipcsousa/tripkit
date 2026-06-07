// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"
import { DndContext } from "@dnd-kit/core"
import { FormBuilderCanvas } from "@/views/trips/manage/form-builder/FormBuilderCanvas"
import type { FormFieldRow } from "@/domains/trips/repositories/form-fields"

const active: (FormFieldRow & { responseCount: number })[] = [
  { id: "c-1", trip_group_id: "t-1", type: "short_text", label: "A", placeholder: null, help_text: null, is_required: false, sort_order: 0, options: null, deleted_at: null, created_at: "", updated_at: "", responseCount: 0 },
  { id: "c-2", trip_group_id: "t-1", type: "short_text", label: "B", placeholder: null, help_text: null, is_required: false, sort_order: 1, options: null, deleted_at: null, created_at: "", updated_at: "", responseCount: 0 },
]

describe("FormBuilderCanvas (sortable)", () => {
  afterEach(() => cleanup())

  it("renders each custom card with a data-sortable-id", () => {
    render(
      <DndContext>
        <FormBuilderCanvas active={active} archived={[]} expandedFieldId={null} onCardClick={vi.fn()} onPatch={vi.fn()} onDone={vi.fn()} onArchive={vi.fn()} onReinstate={vi.fn()} onAddClick={vi.fn()} onCardMoveUp={vi.fn()} onCardMoveDown={vi.fn()} />
      </DndContext>
    )
    const cards = screen.getAllByTestId("field-card-collapsed")
    expect(cards[0]).toHaveAttribute("data-sortable-id", "c-1")
    expect(cards[1]).toHaveAttribute("data-sortable-id", "c-2")
  })
})
