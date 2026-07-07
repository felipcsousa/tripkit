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
  afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks() })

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
    fireEvent.click(screen.getByTestId("field-card-collapsed"))
    expect(screen.getByTestId("field-card-expanded")).toBeInTheDocument()
  })

  it("collapses a field when Done is clicked", async () => {
    render(<FormBuilderTab tripId="t-1" active={fields} archived={[]} />)
    fireEvent.click(screen.getByTestId("field-card-collapsed"))
    // After the card expands, the FormBuilderEditSheet opens (its `open`
    // prop is bound to `editingFieldId !== null`). base-ui marks the rest
    // of the page as aria-hidden via the `data-base-ui-inert` wrapper
    // around `form-builder-tab`, so the canvas's inline Concluído is
    // not queryable through getByRole. The Sheet's Concluído (inside the
    // dialog) is the only accessible one — and it dispatches the same
    // onDone handler, so clicking it exercises the same collapse path.
    fireEvent.click(screen.getByRole("button", { name: "Concluído" }))
    // Workstream D: Done used to show "Salvo" feedback for ~600ms before
    // collapsing. After the de-dupe pass, onDone fires synchronously and
    // the card collapses on the next render.
    await waitFor(
      () => expect(screen.queryByTestId("field-card-expanded")).not.toBeInTheDocument(),
      { timeout: 1500 }
    )
  })

  it("auto-saves label patches after debounce", async () => {
    vi.useFakeTimers()
    vi.mocked(updateFormFieldAction).mockResolvedValue({ ok: true })
    render(<FormBuilderTab tripId="t-1" active={fields} archived={[]} />)
    fireEvent.click(screen.getByTestId("field-card-collapsed"))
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
    fireEvent.click(screen.getByTestId("field-card-collapsed"))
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
    fireEvent.click(screen.getByTestId("field-card-collapsed"))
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

  it("mobile: clicking a card opens the sheet instead of expanding inline", () => {
    // Forcing mobile viewport for THIS test via matchMedia override.
    // The polyfill from vitest.setup.ts is restored in afterEach.
    vi.spyOn(window, "matchMedia").mockImplementation((q: string) => ({
      matches: true,
      media: q,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }))

    render(<FormBuilderTab tripId="t-1" active={fields} archived={[]} />)
    fireEvent.click(screen.getByTestId("field-card-collapsed"))

    // In mobile, the card does NOT expand inline (no field-card-expanded
    // in the mobile canvas). Instead, the edit sheet opens.
    expect(screen.queryByTestId("field-card-expanded")).not.toBeInTheDocument()
    expect(screen.getByRole("dialog", { name: /Editar: Inicial/i })).toBeInTheDocument()
  })

  it("mobile sticky add bar is flat (no backdrop-blur, no opacity)", () => {
    // Force mobile viewport via matchMedia override (same pattern as the
    // "clicking a card opens the sheet" test above). Restored in afterEach.
    vi.spyOn(window, "matchMedia").mockImplementation((q: string) => ({
      matches: true,
      media: q,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }))

    const { container } = render(<FormBuilderTab tripId="t-1" active={fields} archived={[]} />)
    const sticky = container.querySelector("[data-testid='add-field-mobile-bar']")
    expect(sticky?.className).not.toMatch(/backdrop-blur/)
    expect(sticky?.className).not.toMatch(/bg-background/)
    expect(sticky?.className).toMatch(/bg-card/)
    expect(sticky?.className).toMatch(/border-border-hairline/)
  })

  // Polish 3.5: on desktop, the edit sheet is mobile-only. Clicking a
  // card expands the inline editor; the sheet must NOT mount.
  it("desktop: clicking a card expands the inline editor and does NOT mount the edit sheet", () => {
    render(<FormBuilderTab tripId="t-1" active={fields} archived={[]} />)
    fireEvent.click(screen.getAllByTestId("field-card-collapsed")[0])

    // The inline editor is the single editing surface on desktop.
    expect(screen.getByTestId("field-card-expanded")).toBeInTheDocument()

    // The bottom sheet must not be in the DOM on desktop.
    expect(document.querySelector("[data-slot=sheet-content]")).toBeNull()
    expect(screen.queryByRole("dialog", { name: /Editar:/i })).toBeNull()
  })
})
