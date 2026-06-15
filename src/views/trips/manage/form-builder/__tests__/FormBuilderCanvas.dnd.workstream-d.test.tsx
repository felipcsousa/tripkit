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

describe("FormBuilderCanvas — Workstream D (drop zones)", () => {
  afterEach(() => cleanup())

  // Workstream D, issue #6: each drop zone between cards (and at the end)
  // must have a hit area of at least 12px so users can land their drag
  // without pixel-hunting. The old `h-0.5` (2px) was effectively
  // invisible as a target.
  it("renders drop zones with at least 12px of hit area", () => {
    const { container } = render(
      <DndContext>
        <FormBuilderCanvas
          active={active}
          archived={[]}
          expandedFieldId={null}
          onCardClick={vi.fn()}
          onPatch={vi.fn()}
          onDone={vi.fn()}
          onArchive={vi.fn()}
          onReinstate={vi.fn()}
          onAddClick={vi.fn()}
        />
      </DndContext>
    )
    const dropZones = container.querySelectorAll("[data-testid^='drop-zone-']")
    expect(dropZones.length).toBeGreaterThan(0)
    for (const zone of Array.from(dropZones)) {
      const el = zone as HTMLElement
      // jsdom does not compute min-height from Tailwind utilities, so we
      // assert the class is applied instead. The min-h-3 → 12px mapping
      // is documented in the workstream-D report.
      expect(el.className).toMatch(/\bmin-h-3\b/)
    }
  })
})
