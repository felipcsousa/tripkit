// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, screen, fireEvent, cleanup, act } from "@testing-library/react"

vi.mock("@/domains/trips/actions", () => ({
  addFormFieldAction: vi.fn(),
  updateFormFieldAction: vi.fn(),
  archiveFormFieldAction: vi.fn(),
  reinstateFormFieldAction: vi.fn(),
  reorderFormFieldsAction: vi.fn(),
}))

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}))

import { FormBuilderTab } from "@/views/trips/manage/form-builder/FormBuilderTab"
import type { FormFieldRow } from "@/domains/trips/repositories/form-fields"

const fields: (FormFieldRow & { responseCount: number })[] = [
  { id: "c-1", trip_group_id: "t-1", type: "short_text", label: "Inicial", placeholder: null, help_text: null, is_required: false, sort_order: 0, options: null, deleted_at: null, created_at: "", updated_at: "", responseCount: 0 },
]

describe("FormBuilderTab — Workstream C (a11y & keyboard)", () => {
  beforeEach(() => vi.clearAllMocks())
  afterEach(() => cleanup())

  // Workstream C, issue #2: when a field is expanded, the first focusable
  // element inside the editor (the Rótulo input) must receive focus so
  // keyboard users can keep typing without an extra Tab.
  it("moves focus to the Rótulo input when a collapsed card is clicked", async () => {
    render(<FormBuilderTab tripId="t-1" active={fields} archived={[]} />)
    fireEvent.click(screen.getByTestId("field-card-collapsed"))
    const input = screen.getByLabelText("Rótulo") as HTMLInputElement
    await act(async () => {})
    expect(document.activeElement?.tagName).toBe("INPUT")
    expect((document.activeElement as HTMLInputElement).id).toBe(input.id)
  })

  // Task C1: a dedicated grip handle scopes dnd-kit listeners so Space on
  // the card body only expands (onKeyDown) and Space on the grip only
  // starts a drag. No more double-activation.
  it("renders a grip handle with aria-label for drag", () => {
    const { container } = render(<FormBuilderTab tripId="t-1" active={fields} archived={[]} />)
    const grip = container.querySelector("[aria-label='Arrastar para reordenar']")
    expect(grip).toBeInTheDocument()
    expect(grip?.tagName).toBe("BUTTON")
  })

  it("card body keeps role=button for expand but does not carry sortable listeners", () => {
    const { container } = render(<FormBuilderTab tripId="t-1" active={fields} archived={[]} />)
    const card = container.querySelector("[data-testid='field-card-collapsed']")
    expect(card?.getAttribute("role")).toBe("button")
    // dnd-kit spreads `aria-pressed` / `aria-roledescription` via attributes.
    // After scoping them to the grip handle, the card body must NOT carry them.
    expect(card?.getAttribute("aria-roledescription")).toBeNull()
    expect(card?.getAttribute("aria-pressed")).toBeNull()
    // The grip handle is the drag target.
    const grip = container.querySelector("[aria-label='Arrastar para reordenar']")
    expect(grip).toBeInTheDocument()
    expect(grip).not.toBe(card)
  })
})
