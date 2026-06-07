// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, fireEvent, cleanup } from "@testing-library/react"
import { FormBuilderEditSheet } from "@/views/trips/manage/form-builder/FormBuilderEditSheet"
import type { FormFieldRow } from "@/domains/trips/repositories/form-fields"

const field: FormFieldRow = {
  id: "f-1", trip_group_id: "t-1", type: "short_text", label: "Email",
  placeholder: null, help_text: null, is_required: false, sort_order: 0,
  options: null, deleted_at: null, created_at: "", updated_at: "",
}

describe("FormBuilderEditSheet", () => {
  afterEach(() => cleanup())

  it("renders the field editor when open", () => {
    render(<FormBuilderEditSheet field={field} open onOpenChange={vi.fn()} onPatch={vi.fn()} onDone={vi.fn()} onArchive={vi.fn()} />)
    expect(screen.getByTestId("field-editor")).toBeInTheDocument()
  })

  it("calls onDone and onOpenChange(false) when Done is clicked", () => {
    const onDone = vi.fn()
    const onOpenChange = vi.fn()
    render(<FormBuilderEditSheet field={field} open onOpenChange={onOpenChange} onPatch={vi.fn()} onDone={onDone} onArchive={vi.fn()} />)
    fireEvent.click(screen.getByRole("button", { name: "Concluído" }))
    expect(onDone).toHaveBeenCalled()
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })
})
