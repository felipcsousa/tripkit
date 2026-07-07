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

  it("renders the 5 fixed-field cards at the top", () => {
    render(<FormBuilderCanvas active={[]} archived={archived} expandedFieldId={null} onCardClick={vi.fn()} onPatch={vi.fn()} onDone={vi.fn()} onArchive={vi.fn()} onReinstate={vi.fn()} onAddClick={vi.fn()} />)
    expect(screen.getByTestId("fixed-card-full_name")).toBeInTheDocument()
    expect(screen.getByTestId("fixed-card-email")).toBeInTheDocument()
    expect(screen.getByTestId("fixed-card-phone")).toBeInTheDocument()
    expect(screen.getByTestId("fixed-card-party_size")).toBeInTheDocument()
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
})
