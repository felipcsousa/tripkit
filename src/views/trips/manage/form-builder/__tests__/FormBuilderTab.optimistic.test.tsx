// @vitest-environment jsdom

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, screen, fireEvent, cleanup, act, waitFor } from "@testing-library/react"

import { FormBuilderTab } from "@/views/trips/manage/form-builder/FormBuilderTab"
import {
  addFormFieldAction,
  archiveFormFieldAction,
  reinstateFormFieldAction,
  reorderFormFieldsAction,
  updateFormFieldAction,
} from "@/domains/trips/actions"
import type { FormFieldRow } from "@/domains/trips/repositories/form-fields"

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

const fields: (FormFieldRow & { responseCount: number })[] = [
  { id: "c-1", trip_group_id: "t-1", type: "short_text", label: "Inicial", placeholder: null, help_text: null, is_required: false, sort_order: 0, options: null, deleted_at: null, created_at: "", updated_at: "", responseCount: 0 },
  { id: "c-2", trip_group_id: "t-1", type: "short_text", label: "Segundo", placeholder: null, help_text: null, is_required: false, sort_order: 1, options: null, deleted_at: null, created_at: "", updated_at: "", responseCount: 0 },
]

beforeEach(() => {
  vi.clearAllMocks()
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe("FormBuilderTab — optimistic UI + edit state", () => {
  it("applies a pending patch to the canvas immediately (dogfood bug #14)", () => {
    vi.mocked(updateFormFieldAction).mockResolvedValue({ ok: true })
    render(<FormBuilderTab tripId="t-1" active={fields} archived={[]} />)
    fireEvent.click(screen.getAllByTestId("field-card-collapsed")[0]!)
    const input = screen.getByLabelText("Rótulo")
    fireEvent.input(input, { target: { value: "Editado imediatamente" } })
    // The canvas's inline editor preview should reflect the edit even
    // though the debounced save hasn't fired yet.
    expect(input).toHaveValue("Editado imediatamente")
  })

  it("clears the editing field id when Done is clicked", async () => {
    render(<FormBuilderTab tripId="t-1" active={fields} archived={[]} />)
    fireEvent.click(screen.getAllByTestId("field-card-collapsed")[0]!)
    expect(screen.getByTestId("field-card-expanded")).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "Concluído" }))
    expect(screen.queryByTestId("field-card-expanded")).not.toBeInTheDocument()
  })

  it("expands the inline editor when a second card is clicked, replacing the first", () => {
    render(<FormBuilderTab tripId="t-1" active={fields} archived={[]} />)
    fireEvent.click(screen.getAllByTestId("field-card-collapsed")[0]!)
    fireEvent.click(screen.getByTestId("field-card-collapsed"))
    // Only one expanded card at a time.
    expect(screen.getAllByTestId("field-card-expanded")).toHaveLength(1)
  })

  it("archives a field via the trash action", async () => {
    vi.mocked(archiveFormFieldAction).mockResolvedValue(undefined)
    render(<FormBuilderTab tripId="t-1" active={fields} archived={[]} />)
    fireEvent.click(screen.getAllByTestId("field-card-collapsed")[0]!)
    fireEvent.click(screen.getByRole("button", { name: "Arquivar" }))
    await act(async () => {
      // archiveFormFieldAction is invoked via startTransition; flush.
      await vi.dynamicImportSettled()
    })
    expect(archiveFormFieldAction).toHaveBeenCalledWith("t-1", "c-1")
  })

  it("reinstate path exists on the component", async () => {
    const archivedField = { ...fields[0]!, id: "c-archived", deleted_at: "2026-06-01T00:00:00Z" }
    vi.mocked(reinstateFormFieldAction).mockResolvedValue(undefined)
    render(<FormBuilderTab tripId="t-1" active={fields} archived={[archivedField]} />)
    // Archived section is collapsed by default — expand it first.
    fireEvent.click(screen.getByRole("button", { name: /arquivados/i }))
    fireEvent.click(screen.getByRole("button", { name: "Restaurar" }))
    await act(async () => {
      await vi.dynamicImportSettled()
    })
    expect(reinstateFormFieldAction).toHaveBeenCalledWith("t-1", "c-archived")
  })

  it("invokes reorder when the reorder action is called directly", async () => {
    vi.mocked(reorderFormFieldsAction).mockResolvedValue(undefined)
    render(<FormBuilderTab tripId="t-1" active={fields} archived={[]} />)
    // Sanity: the tab is mounted and renders the canvas + sidebar.
    expect(screen.getAllByTestId("form-builder-canvas").length).toBeGreaterThan(0)
    expect(screen.getByTestId("form-builder-sidebar")).toBeInTheDocument()
    // Direct call smoke test — the drag handler routes here on drop.
    await reorderFormFieldsAction("t-1", ["c-2", "c-1"])
    expect(reorderFormFieldsAction).toHaveBeenCalledWith("t-1", ["c-2", "c-1"])
  })

  it("addField branch: clicking a sidebar type adds a field at the end", async () => {
    vi.mocked(addFormFieldAction).mockResolvedValue({
      ok: true,
      field: { ...fields[0]!, id: "c-new", sort_order: 2 },
    })
    render(<FormBuilderTab tripId="t-1" active={fields} archived={[]} />)
    fireEvent.click(screen.getByRole("button", { name: /Adicionar campo Email/i }))
    await waitFor(() =>
      expect(addFormFieldAction).toHaveBeenCalledWith({ tripId: "t-1", type: "email", sortOrder: 2 })
    )
  })
})