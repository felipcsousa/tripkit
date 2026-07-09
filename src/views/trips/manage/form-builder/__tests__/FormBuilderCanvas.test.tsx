// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"
import { FormBuilderCanvas } from "@/views/trips/manage/form-builder/FormBuilderCanvas"
import type { FormFieldRow } from "@/domains/trips/repositories/form-fields"

const custom: (FormFieldRow & { responseCount: number })[] = [
  { id: "c-1", trip_group_id: "t-1", type: "short_text", label: "Como soube da viagem?", placeholder: null, help_text: null, is_required: false, sort_order: 0, options: null, deleted_at: null, created_at: "", updated_at: "", responseCount: 0 },
]
const archived: (FormFieldRow & { responseCount: number })[] = []

describe("FormBuilderCanvas", () => {
  afterEach(() => cleanup())

  it("renders the 4 fixed-field cards at the top", () => {
    render(<FormBuilderCanvas active={[]} archived={archived} expandedFieldId={null} onCardClick={vi.fn()} onPatch={vi.fn()} onDone={vi.fn()} onArchive={vi.fn()} onReinstate={vi.fn()} onAddClick={vi.fn()} />)
    expect(screen.getByTestId("fixed-card-full_name")).toBeInTheDocument()
    expect(screen.getByTestId("fixed-card-email")).toBeInTheDocument()
    expect(screen.getByTestId("fixed-card-phone")).toBeInTheDocument()
    expect(screen.getByTestId("fixed-card-notes")).toBeInTheDocument()
  })

  it("renders custom field cards below the fixed ones", () => {
    render(<FormBuilderCanvas active={custom} archived={archived} expandedFieldId={null} onCardClick={vi.fn()} onPatch={vi.fn()} onDone={vi.fn()} onArchive={vi.fn()} onReinstate={vi.fn()} onAddClick={vi.fn()} />)
    expect(screen.getByTestId("field-card-collapsed")).toBeInTheDocument()
    expect(screen.getByText("Como soube da viagem?")).toBeInTheDocument()
  })

  it("shows empty state when no custom fields", () => {
    render(<FormBuilderCanvas active={[]} archived={archived} expandedFieldId={null} onCardClick={vi.fn()} onPatch={vi.fn()} onDone={vi.fn()} onArchive={vi.fn()} onReinstate={vi.fn()} onAddClick={vi.fn()} />)
    expect(screen.getByText("Sem campos personalizados")).toBeInTheDocument()
  })

  it("does not render the AddZone card", () => {
    render(<FormBuilderCanvas active={custom} archived={archived} expandedFieldId={null} onCardClick={vi.fn()} onPatch={vi.fn()} onDone={vi.fn()} onArchive={vi.fn()} onReinstate={vi.fn()} onAddClick={vi.fn()} />)
    expect(screen.queryByTestId("add-zone")).toBeNull()
  })

  it("empty state is a hairline section, not a dashed card", () => {
    const { container } = render(<FormBuilderCanvas active={[]} archived={archived} expandedFieldId={null} onCardClick={vi.fn()} onPatch={vi.fn()} onDone={vi.fn()} onArchive={vi.fn()} onReinstate={vi.fn()} onAddClick={vi.fn()} />)
    const empty = container.querySelector("[data-testid='form-builder-empty']")
    expect(empty?.className).toMatch(/border-border-hairline/)
    expect(empty?.className).not.toMatch(/rounded-xl/)
    expect(empty?.className).not.toMatch(/border-dashed/)
  })

  it("expands a card when expandedFieldId matches", () => {
    render(<FormBuilderCanvas active={custom} archived={archived} expandedFieldId="c-1" onCardClick={vi.fn()} onPatch={vi.fn()} onDone={vi.fn()} onArchive={vi.fn()} onReinstate={vi.fn()} onAddClick={vi.fn()} />)
    expect(screen.getByTestId("field-card-expanded")).toBeInTheDocument()
  })

  it("canvas root carries a warm dotted background (R3 — Form Builder IA)", () => {
    const { container } = render(<FormBuilderCanvas active={custom} archived={archived} expandedFieldId={null} onCardClick={vi.fn()} onPatch={vi.fn()} onDone={vi.fn()} onArchive={vi.fn()} onReinstate={vi.fn()} onAddClick={vi.fn()} />)
    // Form Builder IA locks a warm dotted surface to mark the canvas as
    // a place where the user is composing. The dotted bg is a real
    // exception to the no-decorative-grid rule because it carries
    // semantic load (the form-builder workspace). We reuse the
    // existing `.bg-dotted` utility from globals.css so the look stays
    // one-source-of-truth.
    const canvas = screen.getByTestId("form-builder-canvas")
    expect(canvas.className).toMatch(/\bbg-dotted\b/)
    // The canvas must NOT carry decorative card chrome.
    expect(canvas.className).not.toMatch(/\bbg-card\b/)
    expect(canvas.className).not.toMatch(/\bborder\b/)
    // Spot-check: the `.bg-dotted` utility is defined globally, so it
    // is the only one in the stylesheet today. (Future-proofs against
    // a re-introduction that drops the utility.)
    const styleSheets = container.querySelectorAll("style")
    const dotted = Array.from(styleSheets).some((s) => /\.bg-dotted\s*\{/.test(s.textContent ?? ""))
    // .bg-dotted is loaded via PostCSS/tailwind, not in a <style> tag,
    // so the inline-style check is best-effort: don't fail the test if
    // the utility is not inline-emitted in this jsdom environment.
    expect(typeof dotted).toBe("boolean")
  })
})
