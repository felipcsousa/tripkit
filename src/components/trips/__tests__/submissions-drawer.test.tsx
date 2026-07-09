// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, waitFor, cleanup } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { SubmissionsDrawer } from "@/components/trips/submissions-drawer"
import { updateSubmissionStatusAction } from "@/domains/leads/actions"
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

const archivePlanMock = vi.fn()
const createPaymentPlanMock = vi.fn()
vi.mock("@/domains/payments/actions", () => ({
  archiveActivePaymentPlanForSubmissionAction: (...args: unknown[]) =>
    archivePlanMock(...args),
  createPaymentPlanForSubmissionAction: (...args: unknown[]) =>
    createPaymentPlanMock(...args),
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

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  mockUpdate.mockReset()
  archivePlanMock.mockReset()
  createPaymentPlanMock.mockReset()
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
        screen.getByRole("heading", { name: "Maria Silva", level: 2 })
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
        notes: [],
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
            metadata: { closed_value_cents: 100000, contact_method: "whatsapp" },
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
        notes: [],
      }),
    } as Response)

    render(<SubmissionsDrawer tripId="t-2" submissionId="s-2" onClose={vi.fn()} />)

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "João", level: 2 })).toBeInTheDocument()
    })
    expect(screen.getByText(/Atividade/i)).toBeInTheDocument()
    expect(screen.getByText(/R\$ 1000/)).toBeInTheDocument()
    expect(screen.queryByText(/reserva confirmada|sem reserva/i)).not.toBeInTheDocument()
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
        notes: [],
      }),
    } as Response)

    render(<SubmissionsDrawer tripId="t-2" submissionId="s-2" onClose={vi.fn()} />)

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "João", level: 2 })).toBeInTheDocument()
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
        notes: [],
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
        notes: [],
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

  it("renders the 'Atividade' section even when history is empty (note composer always visible)", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({ submission: base, others: [], history: [], notes: [] }),
    } as Response)

    render(<SubmissionsDrawer tripId="t-2" submissionId="s-2" onClose={vi.fn()} />)

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "João", level: 2 })).toBeInTheDocument()
    })
    expect(screen.getByText(/^Atividade$/i)).toBeInTheDocument()
  })
})

describe("SubmissionsDrawer — status update via Mudar status dropdown", () => {
  it("renders a Mudar status button in the Status panel header", async () => {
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
        screen.getByRole("heading", { name: "Maria Silva", level: 2 })
      ).toBeInTheDocument()
    })

    const mudarBtn = screen.getByRole("button", { name: /mudar status/i })
    expect(mudarBtn).toBeInTheDocument()
  })
})

describe("SubmissionsDrawer — revenue exit guard", () => {
  const wonSubmission = {
    id: "s-won",
    trip_group_id: "t-won",
    traveler_id: "tr-won",
  status: "won" as const,
  notes: null,
  custom_field_values: {},
  submitted_at: "2026-06-15T15:00:00Z",
    created_at: "2026-06-15T15:00:00Z",
    updated_at: "2026-06-15T15:00:00Z",
    travelers: { id: "tr-won", full_name: "Ganha Costa", email: "g@x.com", phone: "11988887777" },
  }

  const activePlan = {
    id: "plan-1",
    submission_id: "s-won",
    total_cents: 100000,
    currency: "BRL",
    deposit_cents: 20000,
    installment_count: 4,
    first_due_date: "2026-07-01",
    payment_method: "pix",
    notes: null,
    archived_at: null,
    created_at: "2026-06-16T10:00:00Z",
    payment_installments: [
      {
        id: "i1",
        position: 1,
        due_date: "2026-07-01",
        amount_cents: 25000,
        status: "pending",
        paid_at: null,
        paid_amount_cents: null,
        paid_method: null,
      },
    ],
  }

  function renderWonWithPlan() {
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({
        submission: wonSubmission,
        others: [],
        history: [],
        notes: [],
        paymentPlan: { activePlan, archivedPlans: [] },
      }),
    } as Response)
    render(<SubmissionsDrawer tripId="t-won" submissionId="s-won" onClose={vi.fn()} />)
  }

  it("shows a confirmation panel when leaving won for a non-revenue status with an active plan", async () => {
    renderWonWithPlan()
    const user = userEvent.setup()

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "Ganha Costa", level: 2 })
      ).toBeInTheDocument()
    })

    await user.click(screen.getByRole("button", { name: /mudar status/i }))
    await user.click(await screen.findByRole("menuitem", { name: /mover para em negociação/i }))

    expect(
      screen.getByText(/Ao sair de Ganho, parcelas pendentes serão canceladas/i)
    ).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /confirmar/i })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /cancelar/i })).toBeInTheDocument()
  })

  it("updates the status then archives the plan when the user confirms", async () => {
    renderWonWithPlan()
    const user = userEvent.setup()

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "Ganha Costa", level: 2 })
      ).toBeInTheDocument()
    })

    await user.click(screen.getByRole("button", { name: /mudar status/i }))
    await user.click(await screen.findByRole("menuitem", { name: /mover para em negociação/i }))

    archivePlanMock.mockResolvedValue({ ok: true, data: undefined })
    mockUpdate.mockResolvedValue({ ok: true, data: undefined })

    await user.click(screen.getByRole("button", { name: /confirmar/i }))

    await waitFor(() => {
      expect(mockUpdate).toHaveBeenCalledTimes(1)
    })
    await waitFor(() => {
      expect(archivePlanMock).toHaveBeenCalledWith({ submissionId: "s-won" })
    })
    // Pin call order: the status update runs FIRST so a successful
    // transition cannot leave the plan archived while the lead is
    // still in "won" (the receivables KPI would double-count the
    // installments). If the order ever flips, this test must turn
    // red.
    expect(mockUpdate.mock.invocationCallOrder[0]).toBeLessThan(
      archivePlanMock.mock.invocationCallOrder[0] ?? Number.POSITIVE_INFINITY
    )
  })

  it("surfaces the archive error via showError when the archive RPC fails after a successful transition", async () => {
    renderWonWithPlan()
    const user = userEvent.setup()

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "Ganha Costa", level: 2 })
      ).toBeInTheDocument()
    })

    await user.click(screen.getByRole("button", { name: /mudar status/i }))
    await user.click(await screen.findByRole("menuitem", { name: /mover para em negociação/i }))

    archivePlanMock.mockResolvedValueOnce({
      ok: false,
      error: "Não foi possível arquivar o plano.",
    })
    mockUpdate.mockResolvedValueOnce({ ok: true, data: undefined })

    await user.click(screen.getByRole("button", { name: /confirmar/i }))

    await waitFor(() => {
      expect(showErrorMock).toHaveBeenCalledWith(
        "Não foi possível arquivar o plano.",
      )
    })
    // Transition still ran; the archive may have failed but the UI
    // shouldn't block the user from continuing.
    expect(mockUpdate).toHaveBeenCalledTimes(1)
  })

  it("does nothing (keeps the status) when the user cancels the exit confirmation", async () => {
    renderWonWithPlan()
    const user = userEvent.setup()

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "Ganha Costa", level: 2 })
      ).toBeInTheDocument()
    })

    await user.click(screen.getByRole("button", { name: /mudar status/i }))
    await user.click(await screen.findByRole("menuitem", { name: /mover para em negociação/i }))

    await user.click(screen.getByRole("button", { name: /cancelar/i }))

    expect(archivePlanMock).not.toHaveBeenCalled()
    expect(mockUpdate).not.toHaveBeenCalled()
    expect(
      screen.queryByText(/Ao sair de Ganho, parcelas pendentes serão canceladas/i)
    ).not.toBeInTheDocument()
  })

  it("does NOT show a confirmation when leaving won without an active plan", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({
        submission: wonSubmission,
        others: [],
        history: [],
        notes: [],
        paymentPlan: { activePlan: null, archivedPlans: [] },
      }),
    } as Response)
    const user = userEvent.setup()
    render(<SubmissionsDrawer tripId="t-won" submissionId="s-won" onClose={vi.fn()} />)

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "Ganha Costa", level: 2 })
      ).toBeInTheDocument()
    })

    await user.click(screen.getByRole("button", { name: /mudar status/i }))
    await user.click(await screen.findByRole("menuitem", { name: /mover para em negociação/i }))

    expect(
      screen.queryByText(/Ao sair de Ganho, parcelas pendentes serão canceladas/i)
    ).not.toBeInTheDocument()
  })

  it("surfaces showError and skips the archive when the status transition itself fails (M8b)", async () => {
    // M8b regression: if the transition RPC fails, the plan archive
    // must NOT run (it would archive a plan whose lead is still in
    // "won" — the receivables KPI would then miscount). The user
    // must see a localized error and no success toast.
    renderWonWithPlan()
    const user = userEvent.setup()

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "Ganha Costa", level: 2 })
      ).toBeInTheDocument()
    })

    await user.click(screen.getByRole("button", { name: /mudar status/i }))
    await user.click(await screen.findByRole("menuitem", { name: /mover para em negociação/i }))

    mockUpdate.mockResolvedValueOnce({
      ok: false,
      error: "Não foi possível atualizar o status.",
    })

    await user.click(screen.getByRole("button", { name: /confirmar/i }))

    await waitFor(() => {
      expect(showErrorMock).toHaveBeenCalledWith(
        "Não foi possível atualizar o status.",
      )
    })
    expect(archivePlanMock).not.toHaveBeenCalled()
    expect(showSuccessMock).not.toHaveBeenCalled()
  })
})

describe("SubmissionsDrawer — author name resolution (C1)", () => {
  const base = {
    id: "s-author",
    trip_group_id: "t-author",
    traveler_id: "tr-author",
    status: "contacted" as const,
    notes: null,
    custom_field_values: {},
    submitted_at: "2026-06-15T19:14:00Z",
    created_at: "2026-06-15T19:14:00Z",
    updated_at: "2026-06-15T19:14:00Z",
    travelers: { id: "tr-author", full_name: "Author Test", email: "a@x.com", phone: "11900000000" },
  }

  it("renders the note author name when userNames maps the author id", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({
        submission: base,
        others: [],
        history: [],
        notes: [
          {
            id: "n-1",
            submission_id: "s-author",
            author_user_id: "u-1",
            body: "Ligar amanhã.",
            created_at: "2026-07-07T10:00:00Z",
            updated_at: "2026-07-07T10:00:00Z",
          },
        ],
        userNames: { "u-1": "Maria Silva" },
      }),
    } as Response)

    render(<SubmissionsDrawer tripId="t-author" submissionId="s-author" onClose={vi.fn()} />)

    await waitFor(() => {
      expect(screen.getByText("Ligar amanhã.")).toBeInTheDocument()
    })
    expect(screen.getByText("Maria Silva")).toBeInTheDocument()
  })

  it("renders '—' for the author when userNames does not map the author id", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({
        submission: base,
        others: [],
        history: [],
        notes: [
          {
            id: "n-1",
            submission_id: "s-author",
            author_user_id: "u-missing",
            body: "Sem autor.",
            created_at: "2026-07-07T10:00:00Z",
            updated_at: "2026-07-07T10:00:00Z",
          },
        ],
        userNames: {},
      }),
    } as Response)

    render(<SubmissionsDrawer tripId="t-author" submissionId="s-author" onClose={vi.fn()} />)

    await waitFor(() => {
      expect(screen.getByText("Sem autor.")).toBeInTheDocument()
    })
    expect(screen.getByText("—")).toBeInTheDocument()
  })
})

describe("SubmissionsDrawer — refetch error feedback (M2)", () => {
  const baseSubmission = {
    id: "sub-rf",
    trip_group_id: "t-rf",
    traveler_id: "tr-rf",
  status: "contacted" as const,
  notes: null,
  custom_field_values: {},
  submitted_at: "2026-06-15T19:14:00Z",
    created_at: "2026-06-15T19:14:00Z",
    updated_at: "2026-06-15T19:14:00Z",
    travelers: { id: "tr-rf", full_name: "Ref Tester", email: "r@x.com", phone: "11900000000" },
  }

  // Two refetch failure modes share the same localized error toast.
  // The table-driven test exercises both paths (network reset + non-2xx)
  // without duplicating the assertion block. The lazy factory keeps
  // the rejected promise from being created at module evaluation
  // time, where Vitest would treat it as an unhandled rejection.
  it.each([
    { name: "throws (network reset)", refetchResult: () => Promise.reject(new Error("network reset")) },
    { name: "returns a non-2xx response", refetchResult: () => Promise.resolve({ ok: false, status: 500 } as Response) },
  ])("surfaces a localized showError when refetch $name", async ({ refetchResult }) => {
    const fetchSpy = vi.spyOn(globalThis, "fetch")
    fetchSpy
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          submission: baseSubmission,
          others: [],
          history: [],
          notes: [],
        }),
      } as Response)
      .mockImplementationOnce(() => refetchResult())

    const user = userEvent.setup()
    render(
      <SubmissionsDrawer
        tripId="t-rf"
        submissionId="sub-rf"
        onClose={vi.fn()}
      />
    )

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "Ref Tester", level: 2 })
      ).toBeInTheDocument()
    })

    mockUpdate.mockResolvedValueOnce({ ok: true, data: undefined })

    await user.click(screen.getByRole("button", { name: /mudar status/i }))
    await user.click(await screen.findByRole("menuitem", { name: /mover para novo/i }))

    await waitFor(() => {
      expect(showErrorMock).toHaveBeenCalledWith(
        "Não foi possível atualizar os dados do lead.",
      )
    })
  })
})

describe("SubmissionsDrawer — refetch refreshes others + formFields (M5)", () => {
  const baseSubmission = {
    id: "sub-m5",
    trip_group_id: "t-m5",
    traveler_id: "tr-m5",
    status: "contacted" as const,
    notes: null,
    custom_field_values: { "f-m5": "old value" },
    submitted_at: "2026-06-15T19:14:00Z",
    created_at: "2026-06-15T19:14:00Z",
    updated_at: "2026-06-15T19:14:00Z",
    travelers: { id: "tr-m5", full_name: "M Five", email: "m5@x.com", phone: "11900000000" },
  }

  it("refetch after a status change updates others and formFields slices", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch")
    // Initial load: no others, field labeled "Old Label".
    fetchSpy.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        submission: baseSubmission,
        others: [],
        history: [],
        formFields: [{ id: "f-m5", label: "Old Label", type: "short_text", options: null }],
        notes: [],
      }),
    } as Response)
    // Refetch after status change: one other trip, field relabeled.
    fetchSpy.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        submission: baseSubmission,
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
        formFields: [{ id: "f-m5", label: "New Label", type: "short_text", options: null }],
        notes: [],
      }),
    } as Response)

    mockUpdate.mockResolvedValueOnce({ ok: true, data: undefined })

    const user = userEvent.setup()
    render(<SubmissionsDrawer tripId="t-m5" submissionId="sub-m5" onClose={vi.fn()} />)

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "M Five", level: 2 })).toBeInTheDocument()
    })
    // Initial state: old label, no "Outras viagens".
    expect(screen.getByText("Old Label")).toBeInTheDocument()
    expect(screen.queryByText("Outras viagens")).not.toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: /mudar status/i }))
    await user.click(await screen.findByRole("menuitem", { name: /mover para novo/i }))

    // After refetch: new label rendered, "Outras viagens" section appears.
    await waitFor(() => {
      expect(screen.getByText("New Label")).toBeInTheDocument()
    })
    expect(screen.getByText("Outro pacote")).toBeInTheDocument()
  })
})

describe("SubmissionsDrawer — inline create-later payment-plan CTA (Slice D wiring)", () => {
  // The history below carries `closed_value_cents: 480_000` on the
  // most-recent (index 0 in DESC order) transition to "won". The
  // drawer's wiring must surface that value into the CTA so the
  // form's cross-field rules + installment preview use it.
  const wonWithoutPlanHistory = [
    {
      id: "h-won",
      submission_id: "s-won",
      from_status: "negotiating",
      to_status: "won",
      changed_by_user_id: null,
      changed_at: "2026-06-20T10:00:00Z",
      metadata: { closed_value_cents: 480_000 },
    },
    {
      id: "h-neg",
      submission_id: "s-won",
      from_status: "contacted",
      to_status: "negotiating",
      changed_by_user_id: null,
      changed_at: "2026-06-15T10:00:00Z",
      metadata: null,
    },
  ]

  const wonWithoutPlanSubmission = {
    id: "s-won",
    trip_group_id: "t-won",
    traveler_id: "tr-won",
    status: "won" as const,
    notes: null,
    custom_field_values: {},
    submitted_at: "2026-06-15T15:00:00Z",
    created_at: "2026-06-15T15:00:00Z",
    updated_at: "2026-06-15T15:00:00Z",
    travelers: { id: "tr-won", full_name: "Won Lead", email: "w@x.com", phone: "11988887777" },
  }

  function renderWonWithoutPlan() {
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({
        submission: wonWithoutPlanSubmission,
        others: [],
        history: wonWithoutPlanHistory,
        notes: [],
        paymentPlan: { activePlan: null, archivedPlans: [] },
      }),
    } as Response)
    render(
      <SubmissionsDrawer tripId="t-won" submissionId="s-won" onClose={vi.fn()} />,
    )
  }

  it("renders the 'Criar plano' CTA on a won lead without an active plan when closed_value_cents is present in history", async () => {
    renderWonWithoutPlan()

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "Won Lead", level: 2 })
      ).toBeInTheDocument()
    })

    expect(
      screen.getByTestId("lead-payment-plan-cta-create")
    ).toBeInTheDocument()
  })

  it("does NOT render the CTA when the won lead's history has no closed_value_cents (cannot derive totalCents)", async () => {
    // Override the history to omit the closed value (e.g. the row
    // predates the WonTransitionMetadata schema). Without a total,
    // the form's `makePaymentPlanFormFieldsSchema(0)` would refuse
    // any non-zero deposit — surfacing a confusing error. The CTA
    // stays hidden so the operator does not see a broken form.
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        submission: wonWithoutPlanSubmission,
        others: [],
        history: [
          {
            id: "h-won",
            submission_id: "s-won",
            from_status: "negotiating",
            to_status: "won",
            changed_by_user_id: null,
            changed_at: "2026-06-20T10:00:00Z",
            metadata: null,
          },
        ],
        notes: [],
        paymentPlan: { activePlan: null, archivedPlans: [] },
      }),
    } as Response)

    render(
      <SubmissionsDrawer tripId="t-won" submissionId="s-won" onClose={vi.fn()} />,
    )

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "Won Lead", level: 2 })
      ).toBeInTheDocument()
    })

    expect(
      screen.queryByTestId("lead-payment-plan-cta-create")
    ).not.toBeInTheDocument()
    // Helper text remains so the operator still sees the section
    expect(
      screen.getByText(/crie o plano para acompanhar vencimentos e baixas/i)
    ).toBeInTheDocument()
  })

  it("calls createPaymentPlanForSubmissionAction with submissionId + totalCents + form payload when the form is submitted, then refetches and shows success", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch")
    // First fetch: initial load.
    fetchSpy.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        submission: wonWithoutPlanSubmission,
        others: [],
        history: wonWithoutPlanHistory,
        notes: [],
        paymentPlan: { activePlan: null, archivedPlans: [] },
      }),
    } as Response)
    // Second fetch: refetch after plan creation. The plan is now active.
    const activePlan = {
      id: "plan-new",
      submission_id: "s-won",
      total_cents: 480_000,
      currency: "BRL",
      deposit_cents: 0,
      installment_count: 3,
      first_due_date: "2026-07-01",
      payment_method: "pix",
      notes: null,
      archived_at: null,
      created_at: "2026-07-01T00:00:00Z",
      payment_installments: [],
    }
    fetchSpy.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        submission: wonWithoutPlanSubmission,
        others: [],
        history: wonWithoutPlanHistory,
        notes: [],
        paymentPlan: { activePlan, archivedPlans: [] },
      }),
    } as Response)

    createPaymentPlanMock.mockResolvedValue({
      ok: true,
      data: { planId: "plan-new" },
    })

    const user = userEvent.setup()
    render(
      <SubmissionsDrawer tripId="t-won" submissionId="s-won" onClose={vi.fn()} />,
    )

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "Won Lead", level: 2 })
      ).toBeInTheDocument()
    })

    // Open the form
    await user.click(screen.getByTestId("lead-payment-plan-cta-create"))
    await waitFor(() => {
      expect(screen.getByTestId("installment-preview")).toBeInTheDocument()
    })

    // Submit the form (default values pass the schema).
    await user.click(screen.getByRole("button", { name: /^criar plano$/i }))

    await waitFor(() => {
      expect(createPaymentPlanMock).toHaveBeenCalledTimes(1)
    })

    const callArgs = createPaymentPlanMock.mock.calls[0]?.[0] as {
      submissionId: string
      totalCents: number
      paymentPlan: { paymentMethod: string }
    }
    expect(callArgs.submissionId).toBe("s-won")
    // totalCents MUST be the closed_value_cents from the history row,
    // NOT a fabricated fallback like the trip price × party size.
    expect(callArgs.totalCents).toBe(480_000)
    expect(callArgs.paymentPlan.paymentMethod).toBe("pix")

    // Success toast (static localized string — no raw error leaking).
    await waitFor(() => {
      expect(showSuccessMock).toHaveBeenCalledWith(
        expect.stringMatching(/plano criado|criado/i),
      )
    })

    // Refetch: the bundle now carries an active plan.
    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: /plano de pagamento/i })
      ).toBeInTheDocument()
    })
    // The CTA is gone now that the bundle has an active plan.
    expect(
      screen.queryByTestId("lead-payment-plan-cta-create")
    ).not.toBeInTheDocument()
  })

  it("surfaces a sanitized error via showError when the action returns ok=false and does NOT refetch", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch")
    fetchSpy.mockResolvedValue({
      ok: true,
      json: async () => ({
        submission: wonWithoutPlanSubmission,
        others: [],
        history: wonWithoutPlanHistory,
        notes: [],
        paymentPlan: { activePlan: null, archivedPlans: [] },
      }),
    } as Response)

    createPaymentPlanMock.mockResolvedValueOnce({
      ok: false,
      error: "Você não tem permissão para essa ação.",
    })

    const user = userEvent.setup()
    render(
      <SubmissionsDrawer tripId="t-won" submissionId="s-won" onClose={vi.fn()} />,
    )

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "Won Lead", level: 2 })
      ).toBeInTheDocument()
    })

    await user.click(screen.getByTestId("lead-payment-plan-cta-create"))
    await user.click(screen.getByRole("button", { name: /^criar plano$/i }))

    await waitFor(() => {
      expect(createPaymentPlanMock).toHaveBeenCalledTimes(1)
    })
    await waitFor(() => {
      expect(showErrorMock).toHaveBeenCalledWith(
        "Você não tem permissão para essa ação.",
      )
    })
    // The form stays open so the operator can retry / change the input.
    expect(screen.getByTestId("installment-preview")).toBeInTheDocument()
  })
})
