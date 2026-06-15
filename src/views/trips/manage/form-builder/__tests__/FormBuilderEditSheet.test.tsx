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
    expect(screen.getByRole("heading", { name: /Editar: Email/ })).toBeInTheDocument()
  })

  it("falls back to the type label when the field label is empty", () => {
    const emptyLabelField = { ...field, label: "" }
    render(<FormBuilderEditSheet field={emptyLabelField} open onOpenChange={vi.fn()} onPatch={vi.fn()} onDone={vi.fn()} onArchive={vi.fn()} />)
    expect(screen.getByRole("heading", { name: /Editar: Resposta curta/ })).toBeInTheDocument()
  })

  it("calls onDone and onOpenChange(false) when Done is clicked", async () => {
    const onDone = vi.fn()
    const onOpenChange = vi.fn()
    render(<FormBuilderEditSheet field={field} open onOpenChange={onOpenChange} onPatch={vi.fn()} onDone={onDone} onArchive={vi.fn()} />)
    fireEvent.click(screen.getByRole("button", { name: "Concluído" }))
    // Workstream D, issue #9: Done shows "Salvo" feedback for ~600ms
    // before calling onDone.
    await vi.waitFor(() => expect(onDone).toHaveBeenCalled(), { timeout: 1000 })
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it("wraps the field editor with px-4 pt-2 pb-6 padding", () => {
    render(<FormBuilderEditSheet field={field} open onOpenChange={vi.fn()} onPatch={vi.fn()} onDone={vi.fn()} onArchive={vi.fn()} />)
    const editor = screen.getByTestId("field-editor")
    const wrapper = editor.parentElement
    expect(wrapper?.className).toMatch(/px-4/)
    expect(wrapper?.className).toMatch(/pt-2/)
    expect(wrapper?.className).toMatch(/pb-6/)
  })
})
