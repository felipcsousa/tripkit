// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, waitFor, cleanup } from "@testing-library/react"
import { SubmissionsDrawer } from "@/components/trips/submissions-drawer"

vi.mock("@/domains/leads/actions", () => ({
  updateSubmissionStatusAction: vi.fn(),
}))

vi.mock("@/domains/leads", async () => {
  const actual = await vi.importActual<typeof import("@/domains/leads")>("@/domains/leads")
  return actual
})

const fetchedSubmission = {
  id: "sub-1",
  trip_group_id: "trip-uuid-1234567890abcdef",
  status: "novo" as const,
  party_size: 2,
  notes: null,
  custom_values: { "f-custom-1": "Aventura com snorkel" },
  submitted_at: "2026-06-07T15:21:00Z",
  travelers: {
    id: "trav-1",
    full_name: "Maria Silva",
    email: "maria@example.com",
    phone: "11999998888",
  },
  trips: { name: "Maragogi", slug: "maragogi" },
}

const fetchedResponse = {
  submission: fetchedSubmission,
  others: [],
  history: [],
}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe("SubmissionsDrawer — no debug leak", () => {
  it("does not render the raw trip id anywhere in the UI", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => fetchedResponse,
    } as Response)

    render(
      <SubmissionsDrawer
        tripId="trip-uuid-1234567890abcdef"
        submissionId="sub-1"
        onClose={vi.fn()}
      />
    )

    // Wait for the fetch to resolve and the inner block to render.
    await waitFor(() => {
      expect(screen.getByText("Maria Silva")).toBeInTheDocument()
    })

    const body = document.body.textContent ?? ""
    // Dogfood bug #19: a debug paragraph rendered the truncated trip
    // id at the bottom of the drawer. It should be gone.
    expect(body).not.toMatch(/trip:\s+\S/)
  })
})
