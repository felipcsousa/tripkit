// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"

vi.mock("@/domains/trips/actions", () => ({
  addFormFieldAction: vi.fn(),
  updateFormFieldAction: vi.fn(),
  archiveFormFieldAction: vi.fn(),
  reinstateFormFieldAction: vi.fn(),
  reorderFormFieldsAction: vi.fn(),
}))
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }))

import { renderWithViewport } from "./test-utils"
import type { FormFieldRow } from "@/domains/trips/repositories/form-fields"

const fields: (FormFieldRow & { responseCount: number })[] = []

describe("renderWithViewport", () => {
  // Restore the matchMedia polyfill (and any other spies) installed
  // by renderWithViewport, otherwise the stub leaks to subsequent tests
  // in the same vitest worker.
  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  it("renders the desktop sidebar with default desktop", () => {
    render(renderWithViewport({ active: fields, archived: [] }))
    // The polyfill from vitest.setup.ts gives matches:false, so the
    // hook resolves to [false, true] and renders the desktop JSX.
    // The outer FormBuilderTab wrapper is present on BOTH branches
    // (desktop and mobile), so we assert on the desktop-only sidebar
    // to actually distinguish the two JSX trees.
    expect(screen.getByTestId("form-builder-sidebar")).toBeInTheDocument()
  })

  it("forces mobile when isMobile: true", () => {
    const oneField: (FormFieldRow & { responseCount: number })[] = [
      {
        id: "c-1",
        trip_group_id: "t-1",
        type: "short_text",
        label: "Inicial",
        placeholder: null,
        help_text: null,
        is_required: false,
        sort_order: 0,
        options: null,
        deleted_at: null,
        created_at: "",
        updated_at: "",
        responseCount: 0,
      },
    ]
    render(renderWithViewport({ active: oneField, archived: [] }, { isMobile: true }))
    // The mobile-only sticky "Adicionar campo" button carries a stable
    // data-testid, so we assert on it directly. This is a refactor-proof
    // contract: it works for the current dual-tree and the post-Task-4
    // conditional render.
    expect(screen.getByTestId("add-field-mobile")).toBeInTheDocument()
  })
})
