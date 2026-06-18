// @vitest-environment jsdom

import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, cleanup, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"

afterEach(() => cleanup())

const updateAction = vi.fn()
vi.mock("@/domains/leads/actions", () => ({
  updateSubmissionStatusAction: (...args: unknown[]) => updateAction(...args),
}))

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}))

import { SubmissionRow } from "../submission-row"

const baseSubmission = {
  id: "sub-1",
  trip_group_id: "trip-1",
  traveler_id: "tr-1",
  party_size: 2,
  notes: null,
  status: "new" as const,
  custom_field_values: {},
  submitted_at: "2026-06-15T15:00:00Z",
  created_at: "2026-06-15T15:00:00Z",
  updated_at: "2026-06-15T15:00:00Z",
  travelers: { id: "tr-1", full_name: "Maria Silva", email: "maria@example.com", phone: "11999998888" },
}

describe("SubmissionRow", () => {
  it("renders the traveler's name, status badge, contact info, and party size", () => {
    render(
      <SubmissionRow submission={baseSubmission} tripId="trip-1" onOpen={() => {}} />,
    )
    expect(screen.getByText("Maria Silva")).toBeInTheDocument()
    expect(screen.getByText("maria@example.com")).toBeInTheDocument()
    expect(screen.getByText("11999998888")).toBeInTheDocument()
    expect(screen.getByText(/2 pessoas/)).toBeInTheDocument()
  })

  it("uses singular 'pessoa' when party_size is 1", () => {
    render(
      <SubmissionRow
        submission={{ ...baseSubmission, party_size: 1 }}
        tripId="trip-1"
        onOpen={() => {}}
      />,
    )
    expect(screen.getByText(/1 pessoa/)).toBeInTheDocument()
  })

  it("opens the submission when the main button is clicked", async () => {
    const onOpen = vi.fn()
    const user = userEvent.setup()
    render(
      <SubmissionRow submission={baseSubmission} tripId="trip-1" onOpen={onOpen} />,
    )
    await user.click(screen.getByText("Maria Silva"))
    expect(onOpen).toHaveBeenCalledWith("sub-1")
  })

  it("shows a WhatsApp link with the proper wa.me URL", () => {
    render(
      <SubmissionRow submission={baseSubmission} tripId="trip-1" onOpen={() => {}} />,
    )
    const waLink = screen.getByLabelText(/abrir conversa no whatsapp/i)
    expect(waLink).toHaveAttribute("href")
    expect(waLink.getAttribute("href")).toMatch(/^https:\/\/wa\.me\/55\d+/)
    expect(waLink).toHaveAttribute("target", "_blank")
  })

  it("renders custom field count when custom_field_values is non-empty", () => {
    render(
      <SubmissionRow
        submission={{ ...baseSubmission, custom_field_values: { a: 1, b: 2 } }}
        tripId="trip-1"
        onOpen={() => {}}
      />,
    )
    expect(screen.getByText(/2 custom/)).toBeInTheDocument()
  })
})
