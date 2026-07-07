// @vitest-environment jsdom
import React from "react"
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
    expect(screen.getByLabelText("Tipo de resposta")).toBeInTheDocument()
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
    fireEvent.change(screen.getByLabelText("Tipo de resposta"), { target: { value: "long_text" } })
    expect(onPatch).toHaveBeenCalledWith(expect.objectContaining({ type: "long_text" }))
  })

  it("calls onDone when Done is clicked", () => {
    // Workstream D, issue #9: the Done button used to show a "Salvo"
    // feedback for ~600ms before collapsing. That was removed in PR
    // polish (Salvo is now the canvas AutoSaveIndicator's job), so
    // onDone fires synchronously and the collapse is immediate.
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

  it("emits patch with updated label when typing in label input", () => {
    const onPatch = vi.fn()
    const fieldWithOne: FormFieldRow = {
      ...singleChoiceField,
      options: [{ value: "opt1", label: "Velho" }],
    }
    render(<FormBuilderFieldEditor field={fieldWithOne} onPatch={onPatch} onDone={vi.fn()} onArchive={vi.fn()} />)
    const labelInput = screen.getByLabelText("Opção 1")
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

  // --- Task D1: ghost-placeholder label (no destructive onBlur write) ---

  const emptyLabelField: FormFieldRow = { ...field, label: "" }

  it("shows the suggested label as placeholder, not as value", () => {
    render(<FormBuilderFieldEditor field={emptyLabelField} onPatch={vi.fn()} onDone={vi.fn()} onArchive={vi.fn()} />)
    const input = screen.getByLabelText("Rótulo") as HTMLInputElement
    expect(input.value).toBe("")
    expect(input.placeholder).toBe("Resposta curta 1")
  })

  it("does NOT patch the label on blur when empty", () => {
    const onPatch = vi.fn()
    render(<FormBuilderFieldEditor field={emptyLabelField} onPatch={onPatch} onDone={vi.fn()} onArchive={vi.fn()} />)
    const input = screen.getByLabelText("Rótulo")
    fireEvent.blur(input)
    expect(onPatch).not.toHaveBeenCalledWith(expect.objectContaining({ label: expect.any(String) }))
  })

  // --- Polish 3: action row button sizing ---
  it("renders Arquivar link with text-sm and a size-3.5 trash icon", () => {
    render(<FormBuilderFieldEditor field={field} onPatch={vi.fn()} onDone={vi.fn()} onArchive={vi.fn()} />)
    const arquivar = screen.getByRole("button", { name: "Arquivar" })
    expect(arquivar.className).toMatch(/text-sm/)
    expect(arquivar.className).not.toMatch(/text-xs/)
    const icon = arquivar.querySelector("svg")
    expect(icon?.classList.contains("size-3.5")).toBe(true)
  })

  it("renders Concluído button with the default size (h-11 touch target)", () => {
    render(<FormBuilderFieldEditor field={field} onPatch={vi.fn()} onDone={vi.fn()} onArchive={vi.fn()} />)
    const concluido = screen.getByRole("button", { name: "Concluído" })
    // size="default" maps to h-11 in src/components/ui/button.tsx:24
    expect(concluido.className).toMatch(/h-11/)
    expect(concluido.className).not.toMatch(/h-7/)
  })

  // --- Task D2: archive confirmation when responseCount > 0 ---

  it("opens ArchiveConfirm when responseCount > 0 and Arquivar is clicked", () => {
    const onArchive = vi.fn()
    render(<FormBuilderFieldEditor field={{ ...field, responseCount: 5 }} onPatch={() => {}} onDone={() => {}} onArchive={onArchive} />)
    fireEvent.click(screen.getByText("Arquivar"))
    expect(screen.getByText(/5/)).toBeInTheDocument()
    expect(onArchive).not.toHaveBeenCalled()
  })

  it("archives directly when responseCount === 0", () => {
    const onArchive = vi.fn()
    render(<FormBuilderFieldEditor field={{ ...field, responseCount: 0 }} onPatch={() => {}} onDone={() => {}} onArchive={onArchive} />)
    fireEvent.click(screen.getByText("Arquivar"))
    expect(onArchive).toHaveBeenCalledOnce()
  })
})
