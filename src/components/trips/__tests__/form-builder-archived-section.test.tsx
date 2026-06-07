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
    expect(screen.getByText(/Arquivados \(1\)/)).toBeInTheDocument()
    expect(screen.queryByText("Antigo campo")).not.toBeVisible()
  })

  it("expands on click and calls onReinstate when Restaurar is clicked", () => {
    const onReinstate = vi.fn()
    render(<FormBuilderArchivedSection fields={archived} onReinstate={onReinstate} />)
    fireEvent.click(screen.getByText(/Arquivados/))
    fireEvent.click(screen.getByRole("button", { name: "Restaurar" }))
    expect(onReinstate).toHaveBeenCalledWith("a-1")
  })
})
