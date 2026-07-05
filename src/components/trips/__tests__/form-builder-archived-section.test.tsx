// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, fireEvent, cleanup } from "@testing-library/react"
import { FormBuilderArchivedSection } from "@/components/trips/form-builder-archived-section"
import type { FormFieldRow } from "@/domains/trips/repositories/form-fields"

const archived: (FormFieldRow & { responseCount: number })[] = [
  { id: "a-1", trip_group_id: "t-1", type: "short_text", label: "Antigo campo", placeholder: null, help_text: null, is_required: false, sort_order: 5, options: null, deleted_at: "2026-06-01", created_at: "", updated_at: "", responseCount: 3 },
]

describe("FormBuilderArchivedSection", () => {
  afterEach(() => cleanup())

  it("shows the count and is collapsed by default", () => {
    render(<FormBuilderArchivedSection fields={archived} onReinstate={vi.fn()} />)
    const header = screen.getByText((content) => content.includes("Arquivados"))
    expect(header).toBeInTheDocument()
    expect(header.querySelector(".font-mono")).toHaveTextContent("(1)")
    expect(screen.queryByText("Antigo campo")).not.toBeVisible()
  })

  it("links the toggle button to the list via aria-controls and hides decorative icons", () => {
    const { container } = render(<FormBuilderArchivedSection fields={archived} onReinstate={vi.fn()} />)
    const button = screen.getByRole("button", { expanded: false })
    const listId = button.getAttribute("aria-controls")
    expect(listId).toBeTruthy()
    const list = container.querySelector(`ul#${listId?.replace(/:/g, '\\:')}`)
    expect(list).toBeInTheDocument()

    // Check that icons are hidden from screen readers
    const hiddenIcons = container.querySelectorAll('svg[aria-hidden="true"]')
    expect(hiddenIcons.length).toBeGreaterThanOrEqual(2)
  })

  it("expands on click and calls onReinstate when Restaurar is clicked", () => {
    const onReinstate = vi.fn()
    render(<FormBuilderArchivedSection fields={archived} onReinstate={onReinstate} />)
    fireEvent.click(screen.getByText(/Arquivados/))
    fireEvent.click(screen.getByRole("button", { name: "Restaurar" }))
    expect(onReinstate).toHaveBeenCalledWith("a-1")
  })

  describe("mono rule (DESIGN.md §3)", () => {
    const field = (overrides: Partial<FormFieldRow & { responseCount: number }> = {}) =>
      ({
        id: "f1",
        trip_group_id: "t1",
        label: "Restrição",
        type: "short_text",
        sort_order: 0,
        is_required: false,
        help_text: null,
        placeholder: null,
        options: null,
        created_at: "",
        updated_at: "",
        deleted_at: null,
        responseCount: 3,
        ...overrides,
      }) as FormFieldRow & { responseCount: number }

    it("renders header count in mono", () => {
      render(<FormBuilderArchivedSection fields={[field()]} onReinstate={vi.fn()} />)
      const headerBtn = screen.getByText(/Arquivados/)
      const count = headerBtn.parentElement?.querySelector(".font-mono")
      expect(count).toHaveTextContent("1")
    })

    it("renders per-field response count in mono", () => {
      render(<FormBuilderArchivedSection fields={[field({ responseCount: 3 })]} onReinstate={vi.fn()} />)
      const countSpan = screen.getByText(/3 respostas/)
      expect(countSpan.className).toContain("font-mono")
    })
  })
})
