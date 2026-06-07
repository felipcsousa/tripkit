// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, fireEvent, cleanup } from "@testing-library/react"
import { FormBuilderFieldEditor } from "@/components/trips/form-builder-field-editor"
import type { FormFieldRow } from "@/domains/trips/repositories/form-fields"

afterEach(cleanup)

const field: FormFieldRow = {
  id: "f-1", trip_group_id: "t-1", type: "short_text", label: "Email",
  placeholder: null, help_text: null, is_required: false, sort_order: 0,
  options: null, deleted_at: null, created_at: "", updated_at: "",
}

describe("FormBuilderFieldEditor", () => {
  it("renders label input, help text, type select, required switch", () => {
    render(<FormBuilderFieldEditor field={field} onPatch={vi.fn()} onDone={vi.fn()} onArchive={vi.fn()} />)
    expect(screen.getByLabelText("Rótulo")).toHaveValue("Email")
    expect(screen.getByLabelText("Texto de ajuda")).toBeInTheDocument()
    expect(screen.getByLabelText("Tipo")).toBeInTheDocument()
    expect(screen.getByLabelText("Obrigatório")).toBeInTheDocument()
  })

  it("emits patch with new label on blur", () => {
    const onPatch = vi.fn()
    render(<FormBuilderFieldEditor field={field} onPatch={onPatch} onDone={vi.fn()} onArchive={vi.fn()} />)
    const input = screen.getByLabelText("Rótulo")
    fireEvent.input(input, { target: { value: "Email profissional" } })
    expect(onPatch).toHaveBeenCalledWith(expect.objectContaining({ label: "Email profissional" }))
  })

  it("emits patch when type changes", () => {
    const onPatch = vi.fn()
    render(<FormBuilderFieldEditor field={field} onPatch={onPatch} onDone={vi.fn()} onArchive={vi.fn()} />)
    fireEvent.change(screen.getByLabelText("Tipo"), { target: { value: "long_text" } })
    expect(onPatch).toHaveBeenCalledWith(expect.objectContaining({ type: "long_text" }))
  })

  it("calls onDone when Done is clicked", () => {
    const onDone = vi.fn()
    render(<FormBuilderFieldEditor field={field} onPatch={vi.fn()} onDone={onDone} onArchive={vi.fn()} />)
    fireEvent.click(screen.getByRole("button", { name: "Concluído" }))
    expect(onDone).toHaveBeenCalled()
  })

  it("calls onArchive when trash is clicked", () => {
    const onArchive = vi.fn()
    render(<FormBuilderFieldEditor field={field} onPatch={vi.fn()} onDone={vi.fn()} onArchive={onArchive} />)
    fireEvent.click(screen.getByRole("button", { name: "Arquivar" }))
    expect(onArchive).toHaveBeenCalled()
  })
})
