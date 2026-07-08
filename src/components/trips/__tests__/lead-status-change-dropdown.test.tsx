// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, waitFor, cleanup } from "@testing-library/react"
import userEvent from "@testing-library/user-event"

import { SubmissionsDrawer } from "@/components/trips/submissions-drawer"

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

describe("LeadStatusChangeDropdown — eyebrow dedupe (docs/design.md §6 Don't)", () => {
  // The dropdown renders two mutually exclusive branches (won / lost).
  // Both branches use the Manrope group label
  // (`text-sm font-medium text-muted-foreground`) — matching the Lost
  // label and the trip-settings-form.tsx precedent. No tracked
  // eyebrows ship from this dialog.
  //
  // We test the dropdown through SubmissionsDrawer (its only consumer)
  // — there's no dedicated test file for the dropdown component.
  const baseSubmission = {
    id: "sub-status",
    trip_group_id: "t-status",
    traveler_id: "tr-status",
    status: "contacted" as const,
    notes: null,
    custom_field_values: {},
    submitted_at: "2026-06-15T19:14:00Z",
    created_at: "2026-06-15T19:14:00Z",
    updated_at: "2026-06-15T19:14:00Z",
    travelers: {
      id: "tr-status",
      full_name: "Status Tester",
      email: "s@x.com",
      phone: "11900000000",
    },
  }

  function renderDrawer() {
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({
        submission: baseSubmission,
        others: [],
        history: [],
        notes: [],
      }),
    } as Response)
    render(
      <SubmissionsDrawer
        tripId="t-status"
        submissionId="sub-status"
        onClose={vi.fn()}
      />
    )
  }

  it("renders the Won branch label (Valor fechado) as a Manrope group label (not tracked)", async () => {
    const user = userEvent.setup()
    renderDrawer()

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "Status Tester", level: 2 })
      ).toBeInTheDocument()
    })

    await user.click(screen.getByRole("button", { name: /mudar status/i }))
    await user.click(
      await screen.findByRole("menuitem", { name: /mover para ganho/i })
    )

    // Won dialog mounts. The "Valor fechado (R$)" label was converted
    // to a Manrope group label so both dialog branches read
    // consistently — the user only sees one branch at a time and
    // Won no longer carries the tracked eyebrow tokens.
    const label = await screen.findByText("Valor fechado (R$)")
    expect(label).toBeInTheDocument()
    const cn = String(label.className ?? "")
    expect(cn).not.toContain("text-[11px]")
    expect(cn).not.toContain("font-semibold")
    expect(cn).not.toContain("uppercase")
    expect(cn).not.toContain("tracking-[0.2em]")
    expect(cn).toContain("text-sm")
    expect(cn).toContain("font-medium")
    expect(cn).toContain("text-muted-foreground")
    // The value field renders through the shared Input primitive so the
    // locked control tokens (rounded-lg, focus ring, aria-invalid) come
    // from a single source of truth.
    expect(screen.getByRole("textbox", { name: /valor fechado/i })).toHaveAttribute(
      "data-slot",
      "input",
    )
  })

  it("converts the Lost branch label (Motivo da perda) to a Manrope group label", async () => {
    const user = userEvent.setup()
    renderDrawer()

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "Status Tester", level: 2 })
      ).toBeInTheDocument()
    })

    await user.click(screen.getByRole("button", { name: /mudar status/i }))
    await user.click(
      await screen.findByRole("menuitem", { name: /mover para perdido/i })
    )

    // Lost dialog mounts. The "Motivo da perda" label was converted
    // to a Manrope group label — it no longer carries any of the
    // tracked eyebrow class tokens.
    const label = await screen.findByText("Motivo da perda")
    expect(label).toBeInTheDocument()
    const cn = String(label.className ?? "")
    expect(cn).not.toContain("text-[11px]")
    expect(cn).not.toContain("font-semibold")
    expect(cn).not.toContain("uppercase")
    expect(cn).not.toContain("tracking-[0.2em]")
    expect(cn).toContain("text-sm")
    expect(cn).toContain("font-medium")
  })
})