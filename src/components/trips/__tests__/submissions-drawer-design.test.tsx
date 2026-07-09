// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, waitFor, cleanup, within } from "@testing-library/react"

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
  createPaymentPlanForSubmissionAction: vi.fn(),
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

function setupFetchOk() {
  vi.spyOn(globalThis, "fetch").mockResolvedValue({
    ok: true,
    json: async () => fetchedResponse,
  } as Response)
}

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

describe("SubmissionsDrawer — design rules", () => {
  it("drawer content does not force bg-background (lets Sheet's bg-popover advance per §4 Elevation)", async () => {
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

    const sheet = getDrawerSheet()
    expect(sheet).not.toBeNull()
    expect(sheet!.className).not.toMatch(/bg-background\b/)
  })

  it("renders the 'manifestou' date with font-mono (Mono Rule, §3)", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({
        submission: fetchedResponse.submission,
        others: [
          {
            id: "s-other",
            trip_group_id: "t-other",
            status: "lost",
            submitted_at: "2026-06-10T10:00:00Z",
            trip_groups: { name: "Outro pacote", slug: "outro", agency_id: "a-1" },
          },
        ],
        history: [],
        notes: [],
      }),
    } as Response)

    render(
      <SubmissionsDrawer
        tripId="trip-uuid-1234567890abcdef"
        submissionId="sub-1"
        onClose={vi.fn()}
      />
    )

    await waitFor(() => {
      expect(screen.getByText("Outro pacote")).toBeInTheDocument()
    })

    // Scope the query to the "Outras viagens" section to avoid matching
    // the already-mono date in LeadDrawerHero (which uses
    // `formatRelativeTime` and renders "mês passado" / "há X dias").
    const othersSection = screen.getByTestId("submissions-drawer-others-section")
    const dateEl = within(othersSection).getByText("10/06/2026")
    expect(dateEl).toBeInTheDocument()
    expect(dateEl).toHaveClass("font-mono")
  })
})
