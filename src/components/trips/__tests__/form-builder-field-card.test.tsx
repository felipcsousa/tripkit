// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, fireEvent, cleanup } from "@testing-library/react"
import { FormBuilderFieldCard } from "@/components/trips/form-builder-field-card"
import type { FormFieldRow } from "@/domains/trips/repositories/form-fields"

const field: FormFieldRow = {
  id: "f-1", trip_group_id: "t-1", type: "email", label: "Email profissional",
  placeholder: null, help_text: "Use seu email de trabalho", is_required: true, sort_order: 0,
  options: null, deleted_at: null, created_at: "", updated_at: "",
}

describe("FormBuilderFieldCard", () => {
  afterEach(() => cleanup())

  it("renders collapsed view with label, help text, and required badge", () => {
    render(<FormBuilderFieldCard field={field} expanded={false} onClick={vi.fn()} onPatch={vi.fn()} onDone={vi.fn()} onArchive={vi.fn()} />)
    expect(screen.getByText("Email profissional")).toBeInTheDocument()
    expect(screen.getByLabelText("Obrigatório")).toBeInTheDocument()
    expect(screen.getByText("Use seu email de trabalho")).toBeInTheDocument()
  })

  it("calls onClick when collapsed card is activated", () => {
    const onClick = vi.fn()
    render(<FormBuilderFieldCard field={field} expanded={false} onClick={onClick} onPatch={vi.fn()} onDone={vi.fn()} onArchive={vi.fn()} />)
    fireEvent.click(screen.getByTestId("field-card-collapsed"))
    expect(onClick).toHaveBeenCalled()
  })

  it("renders the editor when expanded", () => {
    render(<FormBuilderFieldCard field={field} expanded onClick={vi.fn()} onPatch={vi.fn()} onDone={vi.fn()} onArchive={vi.fn()} />)
    expect(screen.getByTestId("field-editor")).toBeInTheDocument()
  })

  it("shows a type label in collapsed view", () => {
    render(<FormBuilderFieldCard field={field} expanded={false} onClick={vi.fn()} onPatch={vi.fn()} onDone={vi.fn()} onArchive={vi.fn()} />)
    expect(screen.getByText("Email")).toBeInTheDocument()
  })

  it("applies border-primary/50 and shadow-sm to the expanded (active) card", () => {
    render(<FormBuilderFieldCard field={field} expanded onClick={vi.fn()} onPatch={vi.fn()} onDone={vi.fn()} onArchive={vi.fn()} />)
    const card = screen.getByTestId("field-card-expanded")
    expect(card.className).toMatch(/\bborder-primary\/50\b/)
    expect(card.className).toMatch(/\bshadow-sm\b/)
  })
})
