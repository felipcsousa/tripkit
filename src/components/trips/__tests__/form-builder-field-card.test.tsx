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

  it("uses a hairline + warm tint on the expanded (active) card and stays flat at rest", () => {
    // R3: the expanded card drops the old `rounded-xl border bg-card p-5`
    // cardwall. It now reads as an active hairline section: hairline
    // border on top + bottom and a subtle warm-muted tint. Still flat
    // (no shadow) and never yellow (no border-primary).
    render(<FormBuilderFieldCard field={field} expanded onClick={vi.fn()} onPatch={vi.fn()} onDone={vi.fn()} onArchive={vi.fn()} />)
    const card = screen.getByTestId("field-card-expanded")
    expect(card.className).toMatch(/border-border-hairline/)
    expect(card.className).not.toMatch(/\bborder-primary\b/)
    expect(card.className).not.toMatch(/\bshadow-/)
  })

  it("renders the drag-handle grip icon (dedicated grip is the drag target)", () => {
    const { container } = render(
      <FormBuilderFieldCard field={field} expanded={false} onClick={vi.fn()} onPatch={vi.fn()} onDone={vi.fn()} onArchive={vi.fn()} />
    )
    const card = screen.getByTestId("field-card-collapsed")
    expect(card.querySelector(".lucide-grip-vertical")).not.toBeNull()
  })

  it("does not render the drag-handle grip icon when expanded either", () => {
    const { container } = render(
      <FormBuilderFieldCard field={field} expanded onClick={vi.fn()} onPatch={vi.fn()} onDone={vi.fn()} onArchive={vi.fn()} />
    )
    const card = screen.getByTestId("field-card-expanded")
    expect(card.querySelector(".lucide-grip-vertical")).toBeNull()
    expect(container.querySelector(".lucide-grip-vertical")).toBeNull()
  })

  it("uses bg-foreground/5 on the type pill for proper contrast", () => {
    render(<FormBuilderFieldCard field={field} expanded={false} onClick={vi.fn()} onPatch={vi.fn()} onDone={vi.fn()} onArchive={vi.fn()} />)
    const pill = screen.getByText("Email")
    expect(pill.className).toMatch(/\bbg-foreground\/5\b/)
    expect(pill.className).toMatch(/\btext-foreground\/80\b/)
  })

  it("renders the response count in font-mono (Mono Rule)", () => {
    const withResponses = { ...field, responseCount: 7 }
    render(<FormBuilderFieldCard field={withResponses} expanded={false} onClick={vi.fn()} onPatch={vi.fn()} onDone={vi.fn()} onArchive={vi.fn()} />)
    const count = screen.getByText(/7 respostas/)
    expect(count.className).toMatch(/\bfont-mono\b/)
    expect(count.className).not.toMatch(/\btabular-nums\b/)
  })

  describe("hairline row (DESIGN.md §1)", () => {
    it("collapsed: uses hairline border, not a rounded card", () => {
      render(<FormBuilderFieldCard field={field} expanded={false} onClick={vi.fn()} onPatch={vi.fn()} onDone={vi.fn()} onArchive={vi.fn()} />)
      const card = screen.getByTestId("field-card-collapsed")
      expect(card.className).toMatch(/border-border-hairline/)
      expect(card.className).not.toMatch(/rounded-xl/)
      expect(card.className).not.toMatch(/bg-card/)
    })

    it("collapsed: uses muted hover, not primary border (Passport Yellow Rule)", () => {
      render(<FormBuilderFieldCard field={field} expanded={false} onClick={vi.fn()} onPatch={vi.fn()} onDone={vi.fn()} onArchive={vi.fn()} />)
      const card = screen.getByTestId("field-card-collapsed")
      expect(card.className).toMatch(/hover:bg-muted\/30/)
      expect(card.className).not.toMatch(/hover:border-primary/)
    })

    it("expanded: uses hairline + warm tint, not the old cardwall (R3 — tightened cardwall)", () => {
      // R3 tightened the expanded card to read as a section (hairline
      // top + bottom + warm-muted tint) rather than a Panel (rounded
      // card with paper bg). This is the regression guard.
      render(<FormBuilderFieldCard field={field} expanded onClick={vi.fn()} onPatch={vi.fn()} onDone={vi.fn()} onArchive={vi.fn()} />)
      const card = screen.getByTestId("field-card-expanded")
      // No cardwall chrome.
      expect(card.className).not.toMatch(/\brounded-xl\b/)
      expect(card.className).not.toMatch(/\brounded-lg\b/)
      expect(card.className).not.toMatch(/\bbg-card\b/)
      // Hairline (top + bottom) + warm-muted tint.
      expect(card.className).toMatch(/border-y/)
      expect(card.className).toMatch(/border-border-hairline/)
      expect(card.className).toMatch(/bg-muted/)
      // Tighter padding than the old p-5 (20px). Either `p-4` (16px) or
      // `py-4` (16px) / `px-3` (12px) is acceptable; we just require
      // it to be tighter than the old p-5 by at least one step.
      expect(card.className).not.toMatch(/\bp-5\b/)
      expect(card.className).not.toMatch(/\bp-6\b/)
    })
  })
})
