// @vitest-environment jsdom
import React from "react"
import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, fireEvent, cleanup, act } from "@testing-library/react"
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

  // --- dogfood bug #13: choice types need an options editor ---
  const singleChoiceField: FormFieldRow = { ...field, type: "single_choice" }
  const multiChoiceField: FormFieldRow = { ...field, type: "multi_choice" }

  it("renders an 'Adicionar opção' button when type is single_choice", () => {
    render(<FormBuilderFieldEditor field={singleChoiceField} onPatch={vi.fn()} onDone={vi.fn()} onArchive={vi.fn()} />)
    expect(screen.getByRole("button", { name: /Adicionar opção/i })).toBeInTheDocument()
  })

  it("renders an 'Adicionar opção' button when type is multi_choice", () => {
    render(<FormBuilderFieldEditor field={multiChoiceField} onPatch={vi.fn()} onDone={vi.fn()} onArchive={vi.fn()} />)
    expect(screen.getByRole("button", { name: /Adicionar opção/i })).toBeInTheDocument()
  })

  it("does NOT render options UI for short_text (avoid clutter on simple fields)", () => {
    render(<FormBuilderFieldEditor field={field} onPatch={vi.fn()} onDone={vi.fn()} onArchive={vi.fn()} />)
    expect(screen.queryByRole("button", { name: /Adicionar opção/i })).not.toBeInTheDocument()
  })

  it("emits an options patch with one new option when 'Adicionar opção' is clicked (single_choice, no existing options)", () => {
    const onPatch = vi.fn()
    render(<FormBuilderFieldEditor field={singleChoiceField} onPatch={onPatch} onDone={vi.fn()} onArchive={vi.fn()} />)
    fireEvent.click(screen.getByRole("button", { name: /Adicionar opção/i }))
    expect(onPatch).toHaveBeenCalledWith(expect.objectContaining({
      options: expect.arrayContaining([expect.objectContaining({ value: expect.any(String), label: "" })]),
    }))
  })

  it("emits an options patch appending to existing options (multi_choice, options already present)", () => {
    const onPatch = vi.fn()
    const fieldWithOptions: FormFieldRow = {
      ...multiChoiceField,
      options: [{ value: "beach", label: "Praia" }],
    }
    render(<FormBuilderFieldEditor field={fieldWithOptions} onPatch={onPatch} onDone={vi.fn()} onArchive={vi.fn()} />)
    fireEvent.click(screen.getByRole("button", { name: /Adicionar opção/i }))
    expect(onPatch).toHaveBeenCalledWith(expect.objectContaining({
      options: expect.arrayContaining([
        { value: "beach", label: "Praia" },
        expect.objectContaining({ value: expect.any(String), label: "" }),
      ]),
    }))
  })

  // --- Task B: OptionsEditor comprehensive tests ---

  it("renders options-editor for choice types (data-testid present)", () => {
    render(<FormBuilderFieldEditor field={singleChoiceField} onPatch={vi.fn()} onDone={vi.fn()} onArchive={vi.fn()} />)
    expect(screen.getByTestId("options-editor")).toBeInTheDocument()
  })

  it("does NOT render options-editor for non-choice types (short_text)", () => {
    render(<FormBuilderFieldEditor field={field} onPatch={vi.fn()} onDone={vi.fn()} onArchive={vi.fn()} />)
    expect(screen.queryByTestId("options-editor")).not.toBeInTheDocument()
  })

  it("emits patch with new option when 'Adicionar opção' is clicked", () => {
    const onPatch = vi.fn()
    render(<FormBuilderFieldEditor field={singleChoiceField} onPatch={onPatch} onDone={vi.fn()} onArchive={vi.fn()} />)
    fireEvent.click(screen.getByRole("button", { name: /Adicionar opção/i }))
    expect(onPatch).toHaveBeenCalledWith(expect.objectContaining({
      options: expect.arrayContaining([
        expect.objectContaining({ value: expect.any(String), label: expect.any(String) }),
      ]),
    }))
  })

  it("emits patch with fewer options when remove is clicked", () => {
    const onPatch = vi.fn()
    const fieldWithTwo: FormFieldRow = {
      ...singleChoiceField,
      options: [
        { value: "opt1", label: "Primeira" },
        { value: "opt2", label: "Segunda" },
      ],
    }
    render(<FormBuilderFieldEditor field={fieldWithTwo} onPatch={onPatch} onDone={vi.fn()} onArchive={vi.fn()} />)
    fireEvent.click(screen.getByRole("button", { name: /Remover opção 2/i }))
    expect(onPatch).toHaveBeenCalledWith(expect.objectContaining({
      options: [{ value: "opt1", label: "Primeira" }],
    }))
  })

  it("emits patch with updated value when typing in value input", () => {
    const onPatch = vi.fn()
    const fieldWithOne: FormFieldRow = {
      ...singleChoiceField,
      options: [{ value: "old_value", label: "Rótulo" }],
    }
    render(<FormBuilderFieldEditor field={fieldWithOne} onPatch={onPatch} onDone={vi.fn()} onArchive={vi.fn()} />)
    const valueInput = screen.getByLabelText("Valor da opção 1")
    fireEvent.change(valueInput, { target: { value: "new_value" } })
    expect(onPatch).toHaveBeenCalledWith(expect.objectContaining({
      options: [{ value: "new_value", label: "Rótulo" }],
    }))
  })

  it("emits patch with updated label when typing in label input", () => {
    const onPatch = vi.fn()
    const fieldWithOne: FormFieldRow = {
      ...singleChoiceField,
      options: [{ value: "opt1", label: "Velho" }],
    }
    render(<FormBuilderFieldEditor field={fieldWithOne} onPatch={onPatch} onDone={vi.fn()} onArchive={vi.fn()} />)
    const labelInput = screen.getByLabelText("Rótulo da opção 1")
    fireEvent.change(labelInput, { target: { value: "Novo rótulo" } })
    expect(onPatch).toHaveBeenCalledWith(expect.objectContaining({
      options: [{ value: "opt1", label: "Novo rótulo" }],
    }))
  })

  it("shows empty-state helper text when there are no options", () => {
    const fieldNoOptions: FormFieldRow = { ...singleChoiceField, options: null }
    render(<FormBuilderFieldEditor field={fieldNoOptions} onPatch={vi.fn()} onDone={vi.fn()} onArchive={vi.fn()} />)
    expect(screen.getByText("Adicione ao menos uma opção para o viajante poder escolher.")).toBeInTheDocument()
  })

  it("retains focus on value input after typing (regression: unstable key caused remount)", () => {
    const fieldWithOne: FormFieldRow = {
      ...singleChoiceField,
      options: [{ value: "initial", label: "Label" }],
    }
    const onPatch = vi.fn()
    function Wrapper() {
      const [f, setF] = React.useState(fieldWithOne)
      const handlePatch = (patch: Record<string, unknown>) => {
        onPatch(patch)
        if (patch.options) setF((prev) => ({ ...prev, options: patch.options as { value: string; label: string }[] }))
      }
      return <FormBuilderFieldEditor field={f} onPatch={handlePatch} onDone={vi.fn()} onArchive={vi.fn()} />
    }
    render(<Wrapper />)
    const valueInput = screen.getByLabelText("Valor da opção 1")
    act(() => { valueInput.focus() })
    expect(valueInput).toHaveFocus()
    fireEvent.change(valueInput, { target: { value: "changed" } })
    expect(onPatch).toHaveBeenCalled()
    expect(screen.getByLabelText("Valor da opção 1")).toHaveFocus()
  })
})
