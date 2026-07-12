// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, waitFor, screen, cleanup } from "@testing-library/react"
import { axe } from "vitest-axe"

import { SubmissionsDrawer } from "../submissions-drawer"

vi.mock("@/domains/leads/actions", () => ({
  updateSubmissionStatusAction: vi.fn().mockResolvedValue({ ok: true, data: undefined }),
}))

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}))

const baseSubmission = {
  id: "s-1",
  trip_group_id: "t-1",
  traveler_id: "tr-1",
  status: "new",
  notes: null,
  custom_field_values: {},
  submitted_at: "2026-06-15T19:14:00Z",
  created_at: "2026-06-15T19:14:00Z",
  updated_at: "2026-06-15T19:14:00Z",
  travelers: { id: "tr-1", full_name: "Felipe", email: "f@x.com", phone: "(34) 99795-5422" },
}

const fetchedResponse = {
  submission: baseSubmission,
  others: [],
  history: [],
  formFields: [],
}

beforeEach(() => {
  vi.spyOn(globalThis, "fetch").mockResolvedValue({
    ok: true,
    json: async () => fetchedResponse,
  } as Response)
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe("SubmissionsDrawer a11y", () => {
  it("has no axe violations in the open state", async () => {
    const { container } = render(
      <SubmissionsDrawer tripId="t-1" submissionId="s-1" onClose={() => {}} />
    )
    await waitFor(() => {
      expect(screen.getAllByText("Felipe").length).toBeGreaterThan(0)
    })
    const results = await axe(container)
    expect(results).toHaveNoViolations()
  })

  it("names the drawer and no-plan action with the traveler context", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({
        submission: {
          ...baseSubmission,
          status: "won",
          travelers: {
            ...baseSubmission.travelers,
            full_name: "Ana Silva",
          },
        },
        others: [],
        history: [
          {
            id: "history-1",
            from_status: "negotiating",
            to_status: "won",
            changed_at: "2026-06-15T19:15:00Z",
            changed_by_user_id: null,
            metadata: { closed_value_cents: 150_000 },
          },
        ],
        formFields: [],
        paymentPlan: { activePlan: null, archivedPlans: [] },
        notes: [],
        userNames: {},
      }),
    } as Response)

    render(
      <SubmissionsDrawer tripId="t-1" submissionId="s-1" onClose={() => {}} />,
    )

    expect(
      await screen.findByRole("dialog", { name: "Lead de Ana Silva" }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: "Criar plano para Ana Silva" }),
    ).toBeInTheDocument()
  })
})
