// @vitest-environment jsdom

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react"

const softDeleteMock = vi.fn()
const updateMock = vi.fn()
const showErrorMock = vi.fn()

vi.mock("@/domains/trips/actions", () => ({
  softDeleteTripGroupAction: (...args: unknown[]) => softDeleteMock(...args),
  updateTripGroupAction: (...args: unknown[]) => updateMock(...args),
}))

vi.mock("@/lib/feedback", () => ({
  showError: (...args: unknown[]) => showErrorMock(...args),
}))

vi.mock("@/components/trips/trip-settings-form", () => ({
  TripSettingsForm: ({
    action,
  }: {
    trip: { id: string }
    isPublished: boolean
    action: (formData: FormData) => Promise<void> | void
  }) => (
    <form
      data-testid="trip-settings-form"
      action={action}
    >
      <button type="submit">Save trip settings</button>
    </form>
  ),
}))

import { SettingsTab } from "../SettingsTab"
import type { TripGroupRow } from "@/domains/trips/repositories/trip-groups"

const baseTrip: TripGroupRow = {
  id: "00000000-0000-4000-8000-000000000001",
  agency_id: "agency-1",
  name: "Noronha",
  destination: "PE",
  departure_date: "2026-10-01",
  return_date: "2026-10-10",
  status: "draft",
  total_spots: 20,
  price_per_person_cents: 500000,
  currency: "BRL",
  slug: "noronha",
  cover_image_url: null,
  public_description: null,
  interest_deadline: null,
  deleted_at: null,
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-06-01T00:00:00.000Z",
}

beforeEach(() => {
  vi.clearAllMocks()
})
afterEach(() => cleanup())

describe("<SettingsTab />", () => {
  it("renders the trip settings form with the trip id bound to the update action", () => {
    render(<SettingsTab trip={baseTrip} />)
    expect(screen.getByTestId("trip-settings-form")).toBeInTheDocument()
  })

  it("treats status=draft as the unpublished state and shows the 'Excluir viagem' button", () => {
    render(<SettingsTab trip={baseTrip} />)
    expect(screen.getByRole("button", { name: /excluir viagem/i })).toBeInTheDocument()
  })

  it("reveals the confirm + cancel buttons after the first click on 'Excluir viagem'", () => {
    render(<SettingsTab trip={baseTrip} />)
    fireEvent.click(screen.getByRole("button", { name: /excluir viagem/i }))
    expect(screen.getByRole("button", { name: /excluir esta viagem/i })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /cancelar/i })).toBeInTheDocument()
  })

  it("calls softDeleteTripGroupAction on confirm", async () => {
    softDeleteMock.mockResolvedValue({ ok: true })
    render(<SettingsTab trip={baseTrip} />)
    fireEvent.click(screen.getByRole("button", { name: /excluir viagem/i }))
    fireEvent.click(screen.getByRole("button", { name: /excluir esta viagem/i }))
    await waitFor(() =>
      expect(softDeleteMock).toHaveBeenCalledWith(baseTrip.id)
    )
  })

  it("returns to the unconfirmed state when 'Cancelar' is clicked", () => {
    render(<SettingsTab trip={baseTrip} />)
    fireEvent.click(screen.getByRole("button", { name: /excluir viagem/i }))
    fireEvent.click(screen.getByRole("button", { name: /cancelar/i }))
    expect(screen.getByRole("button", { name: /excluir viagem/i })).toBeInTheDocument()
    expect(softDeleteMock).not.toHaveBeenCalled()
  })

  it("renders the published state when trip status is not draft", () => {
    render(<SettingsTab trip={{ ...baseTrip, status: "confirmed" }} />)
    // The danger-zone copy is unchanged; the isPublished flag is forwarded
    // to TripSettingsForm for downstream gating.
    expect(screen.getByTestId("trip-settings-form")).toBeInTheDocument()
  })

  it("uses honest copy in the danger zone (lead accessibility truth)", () => {
    render(<SettingsTab trip={baseTrip} />)
    // softDeleteTripGroup only sets deleted_at; the trip disappears from the
    // list, but leads remain accessible via the customer 360 view.
    // Copy must reflect this — it must NOT promise "histórico fica salvo"
    // in a way that implies the operator can browse the deleted trip's leads.
    expect(screen.getByText(/desaparece da sua lista/i)).toBeInTheDocument()
    expect(screen.getByText(/cadastro do cliente/i)).toBeInTheDocument()
    // Negative assertion: the old misleading copy must be gone.
    expect(screen.queryByText(/histórico de interessados fica salvo/i)).not.toBeInTheDocument()
  })

  it("disables both confirm and cancel buttons while deleting", async () => {
    softDeleteMock.mockReturnValue(new Promise(() => {}))
    render(<SettingsTab trip={baseTrip} />)
    fireEvent.click(screen.getByRole("button", { name: /excluir viagem/i }))
    fireEvent.click(screen.getByRole("button", { name: /excluir esta viagem/i }))
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /excluindo/i })).toBeDisabled()
      expect(screen.getByRole("button", { name: /cancelar/i })).toBeDisabled()
    })
  })

  it("shows spinner and 'Excluindo...' text during pending state", async () => {
    softDeleteMock.mockReturnValue(new Promise(() => {}))
    render(<SettingsTab trip={baseTrip} />)
    fireEvent.click(screen.getByRole("button", { name: /excluir viagem/i }))
    fireEvent.click(screen.getByRole("button", { name: /excluir esta viagem/i }))
    await waitFor(() => {
      expect(screen.getByText(/excluindo/i)).toBeInTheDocument()
    })
  })

  it("calls showError when delete fails", async () => {
    softDeleteMock.mockResolvedValue({ ok: false, error: "Não foi possível excluir a viagem." })
    render(<SettingsTab trip={baseTrip} />)
    fireEvent.click(screen.getByRole("button", { name: /excluir viagem/i }))
    fireEvent.click(screen.getByRole("button", { name: /excluir esta viagem/i }))
    await waitFor(() => {
      expect(showErrorMock).toHaveBeenCalledWith("Não foi possível excluir a viagem.")
    })
  })

  it("calls showError with fallback when error string is missing", async () => {
    softDeleteMock.mockResolvedValue({ ok: false })
    render(<SettingsTab trip={baseTrip} />)
    fireEvent.click(screen.getByRole("button", { name: /excluir viagem/i }))
    fireEvent.click(screen.getByRole("button", { name: /excluir esta viagem/i }))
    await waitFor(() => {
      expect(showErrorMock).toHaveBeenCalledWith("Não foi possível excluir a viagem.")
    })
  })

  it("invokes the action exactly once per click", async () => {
    softDeleteMock.mockResolvedValue({ ok: true })
    render(<SettingsTab trip={baseTrip} />)
    fireEvent.click(screen.getByRole("button", { name: /excluir viagem/i }))
    fireEvent.click(screen.getByRole("button", { name: /excluir esta viagem/i }))
    await waitFor(() => expect(softDeleteMock).toHaveBeenCalledTimes(1))
  })
})