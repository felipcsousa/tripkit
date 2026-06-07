// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, screen, fireEvent, waitFor, cleanup, act } from "@testing-library/react"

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
import { addFormFieldAction, updateFormFieldAction, archiveFormFieldAction } from "@/domains/trips/actions"
import type { FormFieldRow } from "@/domains/trips/repositories/form-fields"

const fields: (FormFieldRow & { responseCount: number })[] = [
  { id: "c-1", trip_group_id: "t-1", type: "short_text", label: "Inicial", placeholder: null, help_text: null, is_required: false, sort_order: 0, options: null, deleted_at: null, created_at: "", updated_at: "", responseCount: 0 },
]

describe("FormBuilderTab", () => {
  beforeEach(() => vi.clearAllMocks())
  afterEach(() => { cleanup(); vi.useRealTimers() })

  it("renders the canvas and the sidebar on desktop", () => {
    render(<FormBuilderTab tripId="t-1" active={fields} archived={[]} />)
    expect(screen.getAllByTestId("form-builder-canvas").length).toBeGreaterThanOrEqual(1)
    expect(screen.getByTestId("form-builder-sidebar")).toBeInTheDocument()
  })

  it("adds a new field when a sidebar type is clicked", async () => {
    vi.mocked(addFormFieldAction).mockResolvedValue({ ok: true, field: { ...fields[0], id: "c-2", type: "email" } })
    render(<FormBuilderTab tripId="t-1" active={fields} archived={[]} />)
    fireEvent.click(screen.getByRole("button", { name: "Adicionar campo Email" }))
    await waitFor(() => expect(addFormFieldAction).toHaveBeenCalledWith({ tripId: "t-1", type: "email", sortOrder: 1 }))
  })

  it("expands a field when its card is clicked", () => {
    render(<FormBuilderTab tripId="t-1" active={fields} archived={[]} />)
    fireEvent.click(screen.getAllByTestId("field-card-collapsed")[0])
    expect(screen.getByTestId("field-card-expanded")).toBeInTheDocument()
  })

  it("collapses a field when Done is clicked", () => {
    render(<FormBuilderTab tripId="t-1" active={fields} archived={[]} />)
    fireEvent.click(screen.getAllByTestId("field-card-collapsed")[0])
    fireEvent.click(screen.getByRole("button", { name: "Concluído" }))
    expect(screen.queryByTestId("field-card-expanded")).not.toBeInTheDocument()
  })

  it("auto-saves label patches after debounce", async () => {
    vi.useFakeTimers()
    vi.mocked(updateFormFieldAction).mockResolvedValue({ ok: true })
    render(<FormBuilderTab tripId="t-1" active={fields} archived={[]} />)
    fireEvent.click(screen.getAllByTestId("field-card-collapsed")[0])
    const input = screen.getByLabelText("Rótulo")
    fireEvent.input(input, { target: { value: "Email atualizado" } })
    await act(async () => {
      vi.advanceTimersByTime(500)
      // Flush microtasks so the debounced callback completes
      await vi.runAllTimersAsync()
    })
    expect(updateFormFieldAction).toHaveBeenCalledWith("c-1", expect.objectContaining({ label: "Email atualizado" }))
  })

  it("archives a field when trash is clicked", async () => {
    vi.mocked(archiveFormFieldAction).mockResolvedValue(undefined)
    render(<FormBuilderTab tripId="t-1" active={fields} archived={[]} />)
    fireEvent.click(screen.getAllByTestId("field-card-collapsed")[0])
    fireEvent.click(screen.getByRole("button", { name: "Arquivar" }))
    await waitFor(() => expect(archiveFormFieldAction).toHaveBeenCalledWith("t-1", "c-1"), { timeout: 3000 })
  })

  // --- dogfood bug #13: options patches from the editor must reach the action ---
  const choiceField = { ...fields[0], id: "c-choice", type: "single_choice" as const, label: "Estilo", options: null }
  const choiceFields: (FormFieldRow & { responseCount: number })[] = [choiceField]

  it("auto-saves options patches when 'Adicionar opção' is clicked (dogfood bug #13: missing options mapping)", async () => {
    vi.useFakeTimers()
    vi.mocked(updateFormFieldAction).mockResolvedValue({ ok: true })
    render(<FormBuilderTab tripId="t-1" active={choiceFields} archived={[]} />)
    fireEvent.click(screen.getAllByTestId("field-card-collapsed")[0])
    fireEvent.click(screen.getByRole("button", { name: /Adicionar opção/i }))
    await act(async () => {
      vi.advanceTimersByTime(500)
      await vi.runAllTimersAsync()
    })
    expect(updateFormFieldAction).toHaveBeenCalledWith(
      "c-choice",
      expect.objectContaining({ options: expect.arrayContaining([expect.objectContaining({ label: "" })]) })
    )
  })
})
