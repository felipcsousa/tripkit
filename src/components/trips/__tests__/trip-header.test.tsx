// @vitest-environment jsdom

import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, cleanup, fireEvent, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"

afterEach(() => cleanup())

const { mockRouterRefresh } = vi.hoisted(() => ({
  mockRouterRefresh: vi.fn(),
}))

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: mockRouterRefresh }),
}))

const publishAction = vi.fn()
const closeAction = vi.fn()
const reopenAction = vi.fn()
const unpublishAction = vi.fn()

vi.mock("@/domains/trips/actions", () => ({
  publishTripGroupAction: (...args: unknown[]) => publishAction(...args),
  closeTripGroupAction: (...args: unknown[]) => closeAction(...args),
  reopenTripGroupAction: (...args: unknown[]) => reopenAction(...args),
  unpublishTripGroupAction: (...args: unknown[]) => unpublishAction(...args),
}))

import { TripHeader } from "../trip-header"

const baseTrip = {
  id: "trip-1",
  agency_id: "a-1",
  name: "Maragogi",
  slug: "maragogi",
  destination: "Alagoas",
  status: "draft" as const,
  departure_date: "2026-07-01",
  return_date: "2026-07-07",
  cover_image_url: null,
  total_spots: 20,
  price_per_person_cents: 100000,
  currency: "BRL",
  public_description: null,
  interest_deadline: null,
  deleted_at: null,
  created_at: "2026-06-01T00:00:00Z",
  updated_at: "2026-06-01T00:00:00Z",
  agencies: { slug: "my-agency" },
}

describe("TripHeader", () => {
  it("hides 'Ver formulário' and 'Copiar link' for draft trips; shows 'Publicar'", () => {
    publishAction.mockReset()
    render(<TripHeader trip={baseTrip} />)
    expect(screen.queryByText(/ver formulário/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/copiar link/i)).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: /publicar/i })).toBeInTheDocument()
  })

  it("publishes the trip on click and refreshes the router", async () => {
    publishAction.mockResolvedValueOnce(undefined)
    mockRouterRefresh.mockClear()
    const user = userEvent.setup()
    render(<TripHeader trip={baseTrip} />)
    await user.click(screen.getByRole("button", { name: /publicar/i }))
    await waitFor(() => expect(publishAction).toHaveBeenCalledWith("trip-1"))
    expect(mockRouterRefresh).toHaveBeenCalled()
  })

  it("shows 'Ver formulário' and 'Copiar link' for capturing trips and renders the dropdown actions", async () => {
    closeAction.mockReset()
    unpublishAction.mockReset()
    render(
      <TripHeader
        trip={{ ...baseTrip, status: "capturing", agencies: { slug: "agency-x" } }}
      />,
    )
    expect(screen.getByText(/ver formulário/i)).toBeInTheDocument()
    const copyButton = screen.getByRole("button", { name: /copiar link/i })
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
      configurable: true,
    })
    fireEvent.click(copyButton)
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /copiado/i })).toBeInTheDocument()
    )

    // The capturing dropdown trigger is present (icon-only, aria-labelled).
    const trigger = screen.getByRole("button", { name: /ações da viagem/i })
    expect(trigger).toHaveAttribute("aria-haspopup", "menu")
    fireEvent.click(trigger)
    expect(
      await screen.findByRole("menuitem", { name: /despublicar/i }),
    ).toBeInTheDocument()
  })

  it("shows 'Reabrir captação' for closed trips and calls reopenTripGroupAction", async () => {
    reopenAction.mockReset()
    reopenAction.mockResolvedValueOnce(undefined)
    const user = userEvent.setup()
    render(<TripHeader trip={{ ...baseTrip, status: "closed" }} />)
    expect(screen.getByText(/reabrir captação/i)).toBeInTheDocument()
    expect(screen.queryByText(/publicar/i)).not.toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: /reabrir captação/i }))
    await waitFor(() => expect(reopenAction).toHaveBeenCalledWith("trip-1"))
  })

  it("renders the trip name and destination", () => {
    render(<TripHeader trip={baseTrip} />)
    expect(screen.getByText("Maragogi")).toBeInTheDocument()
    expect(screen.getByText("Alagoas")).toBeInTheDocument()
  })

  it("renders a back link to /trips", () => {
    render(<TripHeader trip={baseTrip} />)
    const back = screen.getByLabelText(/voltar/i)
    expect(back).toHaveAttribute("href", "/trips")
  })
})
