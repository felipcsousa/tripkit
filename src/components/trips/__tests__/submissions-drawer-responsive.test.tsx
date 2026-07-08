// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, waitFor, cleanup } from "@testing-library/react"

import { SubmissionsDrawer } from "@/components/trips/submissions-drawer"
import { fetchedResponse } from "./submissions-drawer-fixtures"

vi.mock("@/domains/leads/actions", () => ({
  updateSubmissionStatusAction: vi.fn(),
  createLeadNoteAction: vi.fn(),
  updateLeadNoteAction: vi.fn(),
  deleteLeadNoteAction: vi.fn(),
  updateLeadContactAction: vi.fn(),
  updateLeadCustomFieldsAction: vi.fn(),
}))

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}))

vi.mock("@/domains/payments/actions", () => ({
  archiveActivePaymentPlanForSubmissionAction: vi.fn(),
}))

vi.mock("@/lib/feedback", () => ({
  showError: vi.fn(),
  showSuccess: vi.fn(),
}))

vi.mock("@/domains/leads", async () => {
  const actual = await vi.importActual<typeof import("@/domains/leads")>("@/domains/leads")
  return actual
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe("SubmissionsDrawer — ResponsiveSurface canonical surface", () => {
  // The drawer must route through ResponsiveSurface (not raw Sheet with
  // a hard-coded side). ResponsiveSurface owns the mobile/desktop side
  // decision — mobile = bottom sheet, desktop = right sheet.
  //
  // The drawer's tree contains a second ResponsiveSurface (inside
  // LeadDrawerHero → LeadTemplatePickerButton → TemplatePicker); that
  // one is unrelated to the drawer's own surface. We identify the
  // drawer's sheet by walking from the submission H2 up to its enclosing
  // sheet-content. The template-picker's ResponsiveSurface is closed
  // (open=false) so it renders no SheetContent; the dropdown's
  // SheetContent is gated behind user interaction. The drawer's sheet
  // is the only one open at render time.
  //
  // The Drawer's ResponsiveSurface wrapper is in the React tree, while
  // its portaled SheetContent is mounted under document.body. We drive
  // the breakpoint through a mocked `useIsMobile` and assert the
  // drawer's sheet-content flips data-side based on the breakpoint.

  function setupFetchOk() {
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => fetchedResponse,
    } as Response)
  }

  // Find the drawer's main sheet-content by walking from the visible
  // H2 ("Maria Silva") up to its enclosing dialog (sheet-content). The
  // template-picker's ResponsiveSurface is closed (open=false) so it
  // renders no SheetContent; the dropdown's SheetContent is also gated
  // behind user interaction. The drawer's sheet is the only one open at
  // render time, identified by being an ancestor of the submission H2.
  function getDrawerSheet(): Element | null {
    const h2 = document.querySelector("h2")
    if (!h2) return null
    let el: Element | null = h2
    while (el) {
      if (el.getAttribute("data-slot") === "sheet-content") return el
      el = el.parentElement
    }
    return null
  }

  it("the drawer's main sheet surfaces as a right sheet on desktop (default useIsMobile = false)", async () => {
    setupFetchOk()
    render(
      <SubmissionsDrawer
        tripId="trip-uuid-1234567890abcdef"
        submissionId="sub-1"
        onClose={vi.fn()}
      />
    )
    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "Maria Silva", level: 2 })
      ).toBeInTheDocument()
    })
    // The default matchMedia mock returns matches=false for every
    // query, so useIsMobile resolves to false → desktop → right side.
    const drawerSheet = getDrawerSheet()
    expect(drawerSheet).not.toBeNull()
    expect(drawerSheet!.getAttribute("data-side")).toBe("right")
  })

  it("the drawer's main sheet surfaces as a bottom sheet on mobile (mocked useIsMobile = true)", async () => {
    // Override matchMedia to make the (max-width: 767px) breakpoint
    // match. ResponsiveSurface consumes the breakpoint and flips the
    // drawer to a bottom sheet.
    const originalMM = globalThis.matchMedia
    globalThis.matchMedia = ((query: string) => ({
      matches: query === "(max-width: 767px)",
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    })) as typeof globalThis.matchMedia

    try {
      setupFetchOk()
      render(
        <SubmissionsDrawer
          tripId="trip-uuid-1234567890abcdef"
          submissionId="sub-1"
          onClose={vi.fn()}
        />
      )
      await waitFor(() => {
        expect(
          screen.getByRole("heading", { name: "Maria Silva", level: 2 })
        ).toBeInTheDocument()
      })
      const drawerSheet = getDrawerSheet()
      expect(drawerSheet).not.toBeNull()
      expect(drawerSheet!.getAttribute("data-side")).toBe("bottom")
    } finally {
      globalThis.matchMedia = originalMM
    }
  })
})