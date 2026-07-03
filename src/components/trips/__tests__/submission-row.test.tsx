// @vitest-environment jsdom

import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, cleanup, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

const { updateAction, showErrorMock, showSuccessMock, refreshMock } = vi.hoisted(() => ({
  updateAction: vi.fn(),
  showErrorMock: vi.fn(),
  showSuccessMock: vi.fn(),
  refreshMock: vi.fn(),
}))

vi.mock("@/domains/leads/actions", () => ({
  updateSubmissionStatusAction: (...args: unknown[]) => updateAction(...args),
}))

vi.mock("@/lib/feedback", () => ({
  showError: (...args: unknown[]) => showErrorMock(...args),
  showSuccess: (...args: unknown[]) => showSuccessMock(...args),
}))

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: refreshMock }),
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
  source: "public_form" as const,
  created_by_user_id: null,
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

  it("refreshes the router when the action returns { ok: true }", async () => {
    updateAction.mockResolvedValueOnce({ ok: true, data: undefined })
    const user = userEvent.setup()
    render(
      <SubmissionRow submission={baseSubmission} tripId="trip-1" onOpen={() => {}} />,
    )
    await user.click(screen.getByRole("button", { name: /mais ações/i }))
    await user.click(await screen.findByRole("menuitem", { name: /mover para contactado/i }))
    await waitFor(() => {
      expect(refreshMock).toHaveBeenCalledTimes(1)
    })
    expect(showErrorMock).not.toHaveBeenCalled()
  })

  it("surfaces a localized error via showError and does NOT refresh the router when the action returns { ok: false }", async () => {
    updateAction.mockResolvedValueOnce({
      ok: false,
      error: "Não foi possível atualizar o status.",
    })
    const user = userEvent.setup()
    render(
      <SubmissionRow submission={baseSubmission} tripId="trip-1" onOpen={() => {}} />,
    )
    await user.click(screen.getByRole("button", { name: /mais ações/i }))
    await user.click(await screen.findByRole("menuitem", { name: /mover para contactado/i }))
    await waitFor(() => {
      expect(showErrorMock).toHaveBeenCalledWith("Não foi possível atualizar o status.")
    })
    expect(refreshMock).not.toHaveBeenCalled()
  })

  it("shows the inline status-change menu for won leads", () => {
    render(
      <SubmissionRow
        submission={{ ...baseSubmission, status: "won" }}
        tripId="trip-1"
        onOpen={() => {}}
      />,
    )
    expect(screen.getByRole("button", { name: /mais ações/i })).toBeInTheDocument()
  })

  it("applies the terracota left-border + soft tint for lost leads", () => {
    const { container } = render(
      <SubmissionRow
        submission={{ ...baseSubmission, status: "lost" }}
        tripId="trip-1"
        onOpen={() => {}}
      />,
    )
    const row = container.querySelector('[data-status="lost"]') as HTMLElement
    expect(row).not.toBeNull()
    expect(row.className).toMatch(/border-accent-terracota-line/)
    expect(row.className).toMatch(/bg-accent-terracota-soft/)
  })

  it("uses no decorative left-border for new leads (status badge carries the semantic)", () => {
    const { container } = render(
      <SubmissionRow
        submission={{ ...baseSubmission, status: "new" }}
        tripId="trip-1"
        onOpen={() => {}}
      />,
    )
    const row = container.querySelector('[data-status="new"]') as HTMLElement
    expect(row.className).not.toMatch(/border-l-2/)
    expect(row.className).not.toMatch(/border-primary/)
    expect(row.className).toMatch(/\bpl-3\.5\b/)
  })

  it("recedes won leads with reduced opacity", () => {
    const { container } = render(
      <SubmissionRow
        submission={{ ...baseSubmission, status: "won" }}
        tripId="trip-1"
        onOpen={() => {}}
      />,
    )
    const row = container.querySelector('[data-status="won"]') as HTMLElement
    expect(row.className).toMatch(/opacity-70/)
  })

  it("renders the custom-field count in mono per the design system", () => {
    const { container } = render(
      <SubmissionRow
        submission={{ ...baseSubmission, custom_field_values: { a: 1 } }}
        tripId="trip-1"
        onOpen={() => {}}
      />,
    )
    const pill = screen.getByText(/1 custom/)
    expect(pill.className).toMatch(/font-mono/)
    void container
  })
})
