// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, waitFor, cleanup } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { SubmissionsDrawer } from "@/components/trips/submissions-drawer"
import { updateSubmissionStatusAction } from "@/domains/leads/actions"

vi.mock("@/domains/leads/actions", () => ({
  updateSubmissionStatusAction: vi.fn(),
}))

const showErrorMock = vi.fn()
const showSuccessMock = vi.fn()
vi.mock("@/lib/feedback", () => ({
  showError: (...args: unknown[]) => showErrorMock(...args),
  showSuccess: (...args: unknown[]) => showSuccessMock(...args),
}))

vi.mock("@/domains/leads", async () => {
  const actual = await vi.importActual<typeof import("@/domains/leads")>("@/domains/leads")
  return actual
})

const mockUpdate = vi.mocked(updateSubmissionStatusAction)

const fetchedSubmission = {
  id: "sub-1",
  trip_group_id: "trip-uuid-1234567890abcdef",
  status: "contacted" as const,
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
  mockUpdate.mockReset()
  showErrorMock.mockReset()
  showSuccessMock.mockReset()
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

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "Maria Silva", level: 1 })
      ).toBeInTheDocument()
    })

    const body = document.body.textContent ?? ""
    expect(body).not.toMatch(/trip:\s+\S/)
  })
})

describe("SubmissionsDrawer — UUID bug fix", () => {
  const uuidSubmission = {
    id: "s-uuid",
    trip_group_id: "t-uuid",
    traveler_id: "tr-uuid",
    status: "new" as const,
    party_size: 2,
    notes: null,
    custom_field_values: { "f-uuid-1": "valor livre" },
    submitted_at: "2026-06-15T19:14:00Z",
    created_at: "2026-06-15T19:14:00Z",
    updated_at: "2026-06-15T19:14:00Z",
    travelers: { id: "tr-uuid", full_name: "Felipe", email: "f@x.com", phone: "(34) 99795-5422" },
  }

  it("renders custom field with the field label, not a UUID", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({
        submission: uuidSubmission,
        others: [],
        history: [],
        formFields: [
          { id: "f-uuid-1", label: "Restrição alimentar", type: "short_text", options: null },
        ],
      }),
    } as Response)

    render(
      <SubmissionsDrawer
        tripId="t-uuid"
        submissionId="s-uuid"
        onClose={vi.fn()}
      />
    )

    await waitFor(() => {
      expect(screen.getByText("Restrição alimentar")).toBeInTheDocument()
    })
    expect(screen.queryByText(/f-uuid-…/i)).not.toBeInTheDocument()
  })
})

describe("SubmissionsDrawer — history and others", () => {
  const base = {
    id: "s-2",
    trip_group_id: "t-2",
    traveler_id: "tr-2",
    status: "won" as const,
    party_size: 3,
    notes: "anotação",
    custom_field_values: {},
    submitted_at: "2026-06-15T19:14:00Z",
    created_at: "2026-06-15T19:14:00Z",
    updated_at: "2026-06-15T19:14:00Z",
    travelers: { id: "tr-2", full_name: "João", email: "j@x.com", phone: "11988887777" },
  }

  it("renders history rows and loss/contact chips when metadata is present", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({
        submission: base,
        others: [],
        history: [
          {
            id: "h1",
            from_status: "negotiating",
            to_status: "won",
            changed_at: "2026-06-16T10:00:00Z",
            changed_by_user_id: null,
            metadata: { closed_value_cents: 100000, booking_confirmed: true, contact_method: "whatsapp" },
          },
          {
            id: "h2",
            from_status: "contacted",
            to_status: "negotiating",
            changed_at: "2026-06-15T11:00:00Z",
            changed_by_user_id: null,
            metadata: { loss_reason: "price", quoted_value_cents: 50000 },
          },
        ],
      }),
    } as Response)

    render(<SubmissionsDrawer tripId="t-2" submissionId="s-2" onClose={vi.fn()} />)

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "João", level: 1 })).toBeInTheDocument()
    })
    expect(screen.getByText(/Histórico/i)).toBeInTheDocument()
    expect(screen.getByText(/R\$ 1000/)).toBeInTheDocument()
    expect(screen.getByText(/reserva confirmada/i)).toBeInTheDocument()
    expect(screen.getByText(/R\$ 500/)).toBeInTheDocument()
    expect(screen.getByText(/Perdido · Preço/i)).toBeInTheDocument()
  })

  it("renders the 'Outras viagens' section when the same traveler appears in other trips", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({
        submission: base,
        others: [
          {
            id: "s-3",
            trip_group_id: "t-3",
            status: "lost",
            submitted_at: "2026-06-10T10:00:00Z",
            trip_groups: { name: "Outro pacote", slug: "outro", agency_id: "a-1" },
          },
        ],
        history: [],
      }),
    } as Response)

    render(<SubmissionsDrawer tripId="t-2" submissionId="s-2" onClose={vi.fn()} />)

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "João", level: 1 })).toBeInTheDocument()
    })
    expect(screen.getByText("Outro pacote")).toBeInTheDocument()
    const otherLink = screen.getByRole("link", { name: /outro pacote/i })
    expect(otherLink).toHaveAttribute("href", "/trips/t-3/submissions")
  })

  it("renders choice field with option labels for single_choice type", async () => {
    const sub = { ...base, custom_field_values: { "f-choice": "yes" } }
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({
        submission: sub,
        others: [],
        history: [],
        formFields: [
          { id: "f-choice", label: "Algo?", type: "single_choice", options: [{ value: "yes", label: "Sim, claro" }, { value: "no", label: "Não" }] },
        ],
      }),
    } as Response)

    render(<SubmissionsDrawer tripId="t-2" submissionId="s-2" onClose={vi.fn()} />)

    await waitFor(() => {
      expect(screen.getByText("Sim, claro")).toBeInTheDocument()
    })
  })

  it("renders choice field with joined option labels for multi_choice type", async () => {
    const sub = { ...base, custom_field_values: { "f-multi": ["yes", "no"] } }
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({
        submission: sub,
        others: [],
        history: [],
        formFields: [
          { id: "f-multi", label: "Vai?", type: "multi_choice", options: [{ value: "yes", label: "Sim" }, { value: "no", label: "Não" }] },
        ],
      }),
    } as Response)

    render(<SubmissionsDrawer tripId="t-2" submissionId="s-2" onClose={vi.fn()} />)

    await waitFor(() => {
      expect(screen.getByText(/Sim, Não/)).toBeInTheDocument()
    })
  })

  it("does not render the 'Histórico' section when history is empty", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({ submission: base, others: [], history: [] }),
    } as Response)

    render(<SubmissionsDrawer tripId="t-2" submissionId="s-2" onClose={vi.fn()} />)

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "João", level: 1 })).toBeInTheDocument()
    })
    expect(screen.queryByText(/^Histórico$/i)).not.toBeInTheDocument()
  })
})

describe("SubmissionsDrawer — status update robustness", () => {
  it("applies a 44px mobile touch target to status buttons", async () => {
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

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "Maria Silva", level: 1 })
      ).toBeInTheDocument()
    })

    const novoButton = screen.getByRole("button", { name: /novo/i })
    expect(novoButton).toHaveClass("min-h-11")
    expect(novoButton).toHaveClass("min-w-11")
    expect(novoButton).toHaveClass("md:min-h-9")
  })

  it("disables every status button while a status update is in flight", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => fetchedResponse,
    } as Response)

    let resolveAction: (value: unknown) => void
    const actionPromise = new Promise<unknown>((r) => {
      resolveAction = r
    })
    mockUpdate.mockReturnValueOnce(actionPromise as unknown as ReturnType<typeof updateSubmissionStatusAction>)

    const user = userEvent.setup()
    render(
      <SubmissionsDrawer
        tripId="trip-uuid-1234567890abcdef"
        submissionId="sub-1"
        onClose={vi.fn()}
      />
    )

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "Maria Silva", level: 1 })
      ).toBeInTheDocument()
    })

    await user.click(screen.getByRole("button", { name: /novo/i }))

    await waitFor(() => {
      const all = screen.getAllByRole("button", {
          name: /novo|contactado|negociação|ganho|perdido/i,
      })
      all.forEach((b) => expect(b).toBeDisabled())
    })

    resolveAction!({ ok: true, data: undefined })

    await waitFor(() => {
      const all = screen.getAllByRole("button", {
          name: /novo|contactado|negociação|ganho|perdido/i,
      })
      const disabledCount = all.filter((b) => b.hasAttribute("disabled")).length
      expect(disabledCount).toBe(1)
    })
  })

  it("surfaces a localized error via showError and does not collapse the form when the action returns { ok: false }", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => fetchedResponse,
    } as Response)

    mockUpdate.mockResolvedValueOnce({
      ok: false,
      error: "Não foi possível atualizar o status.",
    })

    const user = userEvent.setup()
    render(
      <SubmissionsDrawer
        tripId="trip-uuid-1234567890abcdef"
        submissionId="sub-1"
        onClose={vi.fn()}
      />
    )

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "Maria Silva", level: 1 })
      ).toBeInTheDocument()
    })

    await user.click(screen.getByRole("button", { name: /novo/i }))

    await waitFor(() => {
      expect(showErrorMock).toHaveBeenCalledWith("Não foi possível atualizar o status.")
    })
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /novo/i })).not.toBeDisabled()
    })
    expect(mockUpdate).toHaveBeenCalledTimes(1)
  })
})
