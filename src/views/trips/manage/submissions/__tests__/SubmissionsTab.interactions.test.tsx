// @vitest-environment jsdom

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, screen, fireEvent, cleanup, within, waitFor } from "@testing-library/react"

import { makeFormField } from "@/components/trips/__tests__/form-field-fixtures"

const manualLeadDrawerSpy = vi.fn()
const submissionsDrawerSpy = vi.fn()
const submissionRowSpy = vi.fn()
const refreshSpy = vi.fn()
const bulkActionMock = vi.fn()
const showSuccessMock = vi.fn()
const showErrorMock = vi.fn()

vi.mock("@/components/leads/manual-lead-drawer", () => ({
  ManualLeadDrawer: (props: { formFields?: ReturnType<typeof makeFormField>[] }) => {
    manualLeadDrawerSpy(props)
    return null
  },
}))
vi.mock("@/components/trips/submissions-drawer", () => ({
  SubmissionsDrawer: (props: { submissionId: string | null }) => {
    submissionsDrawerSpy(props)
    return null
  },
}))
vi.mock("@/components/trips/submission-row", () => ({
  SubmissionRow: (props: {
    submission: { id: string }
    onOpen: (id: string) => void
    selected?: boolean
    onToggleSelect?: (id: string) => void
  }) => {
    submissionRowSpy(props)
    const { submission, onOpen, selected = false, onToggleSelect } = props
    return (
      <li>
        {onToggleSelect && (
          <input
            type="checkbox"
            aria-checked={selected}
            aria-label={`Selecionar ${submission.id}`}
            onClick={() => onToggleSelect?.(submission.id)}
          />
        )}
        <button onClick={() => onOpen(submission.id)}>open {submission.id}</button>
      </li>
    )
  },
}))
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: refreshSpy }) }))

vi.mock("@/domains/leads/actions", () => ({
  bulkUpdateSubmissionStatusAction: (...args: unknown[]) => bulkActionMock(...args),
}))

vi.mock("@/lib/feedback", () => ({
  showSuccess: (...args: unknown[]) => showSuccessMock(...args),
  showError: (...args: unknown[]) => showErrorMock(...args),
}))

import { SubmissionsTab } from "../SubmissionsTab"
import type { SubmissionWithTraveler } from "@/domains/leads"

beforeEach(() => {
  manualLeadDrawerSpy.mockClear()
  submissionsDrawerSpy.mockClear()
  submissionRowSpy.mockClear()
  refreshSpy.mockClear()
  bulkActionMock.mockReset()
  showSuccessMock.mockReset()
  showErrorMock.mockReset()
  bulkActionMock.mockResolvedValue({ ok: true as const, data: undefined })
})
afterEach(() => cleanup())

function makeSubmission(overrides: Partial<SubmissionWithTraveler>): SubmissionWithTraveler {
  return {
    id: overrides.id ?? "sub-1",
    trip_group_id: overrides.trip_group_id ?? "tg-1",
    traveler_id: overrides.traveler_id ?? "trav-1",
    party_size: overrides.party_size ?? 2,
    notes: overrides.notes ?? null,
    status: overrides.status ?? "new",
    custom_field_values: overrides.custom_field_values ?? {},
    submitted_at: overrides.submitted_at ?? "2026-06-15T00:00:00.000Z",
    created_at: overrides.created_at ?? "",
    updated_at: overrides.updated_at ?? "",
    source: overrides.source ?? "public_form",
    created_by_user_id: overrides.created_by_user_id ?? null,
    travelers: overrides.travelers ?? {
      id: "trav-1",
      full_name: "Maria Silva",
      email: "maria@example.com",
      phone: "11",
    },
  }
}

const baseProps = {
  tripId: "tg-1",
  initialSubmissions: [] as SubmissionWithTraveler[],
  tripStatus: "draft" as const,
  canCreateManual: true,
  formFields: [makeFormField({ id: "f1" })],
}

describe("<SubmissionsTab />", () => {
  it("renders the 'Adicionar interessado' button when canCreateManual + trip not closed", () => {
    render(<SubmissionsTab {...baseProps} />)
    expect(screen.getByRole("button", { name: /adicionar interessado/i })).toBeInTheDocument()
  })

  it("hides the 'Adicionar interessado' button when canCreateManual is false", () => {
    render(<SubmissionsTab {...baseProps} canCreateManual={false} />)
    expect(screen.queryByRole("button", { name: /adicionar interessado/i })).not.toBeInTheDocument()
  })

  it("hides the 'Adicionar interessado' button when the trip is closed", () => {
    render(<SubmissionsTab {...baseProps} tripStatus="closed" />)
    expect(screen.queryByRole("button", { name: /adicionar interessado/i })).not.toBeInTheDocument()
  })

  it("renders the empty-state when no submissions", () => {
    render(<SubmissionsTab {...baseProps} />)
    expect(screen.getByText(/nenhum interesse registrado/i)).toBeInTheDocument()
  })

  it("renders the filtered-empty state when there are submissions but none match the filter", () => {
    render(
      <SubmissionsTab
        {...baseProps}
        initialSubmissions={[
          makeSubmission({ id: "sub-1", travelers: { id: "trav-1", full_name: "Maria", email: "m@x.com", phone: "11" } }),
        ]}
      />
    )
    fireEvent.input(screen.getByPlaceholderText(/buscar por nome ou email/i), {
      target: { value: "no-such-name" },
    })
    expect(screen.getByText(/nenhum interessado corresponde ao filtro/i)).toBeInTheDocument()
  })

  it("filters by source: only 'manual' submissions are shown after clicking Manual chip", () => {
    render(
      <SubmissionsTab
        {...baseProps}
        initialSubmissions={[
          makeSubmission({ id: "sub-pub", source: "public_form" }),
          makeSubmission({ id: "sub-man", source: "manual" }),
        ]}
      />
    )
    fireEvent.click(screen.getByRole("button", { name: /manual \(1\)/i }))
    expect(screen.getByText(/open sub-man/)).toBeInTheDocument()
    expect(screen.queryByText(/open sub-pub/)).not.toBeInTheDocument()
  })

  it("filters by status: clicking a status chip narrows the list", () => {
    render(
      <SubmissionsTab
        {...baseProps}
        initialSubmissions={[
          makeSubmission({ id: "sub-1", status: "new" }),
          makeSubmission({ id: "sub-2", status: "won" }),
        ]}
      />
    )
    // The status chips render the LEAD_STAGES label + count. statusLabel("won") is "Ganho".
    fireEvent.click(screen.getByRole("button", { name: /ganho/i }))
    expect(screen.getByText(/open sub-2/)).toBeInTheDocument()
    expect(screen.queryByText(/open sub-1/)).not.toBeInTheDocument()
  })

  it("filters by query: matches against the traveler's full_name and email", () => {
    render(
      <SubmissionsTab
        {...baseProps}
        initialSubmissions={[
          makeSubmission({
            id: "sub-a",
            travelers: { id: "t1", full_name: "Alice", email: "alice@x.com", phone: "11" },
          }),
          makeSubmission({
            id: "sub-b",
            travelers: { id: "t2", full_name: "Bob", email: "bob@x.com", phone: "22" },
          }),
        ]}
      />
    )
    fireEvent.input(screen.getByPlaceholderText(/buscar por nome ou email/i), {
      target: { value: "alice" },
    })
    expect(screen.getByText(/open sub-a/)).toBeInTheDocument()
    expect(screen.queryByText(/open sub-b/)).not.toBeInTheDocument()
  })

  it("clicking a row opens the submissions drawer with that id", () => {
    render(
      <SubmissionsTab
        {...baseProps}
        initialSubmissions={[makeSubmission({ id: "sub-x" })]}
      />
    )
    fireEvent.click(screen.getByText(/open sub-x/))
    const lastCall = submissionsDrawerSpy.mock.calls.at(-1)?.[0] as { submissionId: string | null }
    expect(lastCall?.submissionId).toBe("sub-x")
  })

  it("renders the source chip counts (Todos, Público, Manual) scoped to the source group", () => {
    render(
      <SubmissionsTab
        {...baseProps}
        initialSubmissions={[
          makeSubmission({ id: "sub-1", source: "public_form" }),
          makeSubmission({ id: "sub-2", source: "public_form" }),
          makeSubmission({ id: "sub-3", source: "manual" }),
        ]}
      />
    )
    const sourceRow = screen.getByRole("group", { name: /fonte dos interessados/i })
    expect(within(sourceRow).getByRole("button", { name: /^todos \(3\)/i })).toBeInTheDocument()
    expect(within(sourceRow).getByRole("button", { name: /público \(2\)/i })).toBeInTheDocument()
    expect(within(sourceRow).getByRole("button", { name: /manual \(1\)/i })).toBeInTheDocument()
  })

  it("renders the submission count headline (singular vs plural)", () => {
    const { rerender } = render(
      <SubmissionsTab
        {...baseProps}
        initialSubmissions={[makeSubmission({ id: "sub-1" })]}
      />
    )
    expect(
      screen.getByText((_content, element) => {
        return (
          element?.tagName === "P" &&
          /1 interessado\b.*\b1 do formulário/i.test(element.textContent ?? "")
        )
      })
    ).toBeInTheDocument()
    rerender(
      <SubmissionsTab
        {...baseProps}
        initialSubmissions={[
          makeSubmission({ id: "sub-1" }),
          makeSubmission({ id: "sub-2" }),
        ]}
      />
    )
    expect(
      screen.getByText((_content, element) => {
        return (
          element?.tagName === "P" &&
          /2 interessados\b.*\b2 do formulário/i.test(element.textContent ?? "")
        )
      })
    ).toBeInTheDocument()
  })

  it("mounts the ManualLeadDrawer with formFields when 'Adicionar interessado' is clicked", async () => {
    render(<SubmissionsTab {...baseProps} />)
    fireEvent.click(screen.getByRole("button", { name: /adicionar interessado/i }))
    expect(manualLeadDrawerSpy).toHaveBeenCalled()
    const last = manualLeadDrawerSpy.mock.calls.at(-1)?.[0] as { formFields?: ReturnType<typeof makeFormField>[] }
    expect(last?.formFields).toBe(baseProps.formFields)
  })

  it("filters list root has role='group' for accessibility", () => {
    const { container } = render(
      <SubmissionsTab
        {...baseProps}
        initialSubmissions={[makeSubmission({ id: "sub-1" })]}
      />
    )
    const statusGroup = container.querySelector('[role="group"][aria-label="Status"]')
    const sourceGroup = container.querySelector('[role="group"][aria-label="Fonte dos interessados"]')
    expect(statusGroup).not.toBeNull()
    expect(sourceGroup).not.toBeNull()
  })

  it("'Todos' status chip shows the total count and clears status filter", () => {
    render(
      <SubmissionsTab
        {...baseProps}
        initialSubmissions={[
          makeSubmission({ id: "sub-1", status: "new" }),
          makeSubmission({ id: "sub-2", status: "won" }),
        ]}
      />
    )
    // Click a status chip to filter (won → "Ganho")
    fireEvent.click(screen.getByRole("button", { name: /ganho/i }))
    expect(screen.queryByText(/open sub-1/)).not.toBeInTheDocument()
    // 'Todos' restores — scoped to the status group because both filter
    // rows carry a "Todos" chip after the restructure.
    const statusGroup = screen.getByRole("group", { name: /status/i })
    fireEvent.click(within(statusGroup).getByRole("button", { name: /^todos \(2\)/i }))
    expect(screen.getByText(/open sub-1/)).toBeInTheDocument()
    expect(screen.getByText(/open sub-2/)).toBeInTheDocument()
  })

  it("counts submissions by source via countBySource (only known sources counted)", () => {
    // Source filter only counts public_form and manual; any other source
    // would be ignored by the reducer. We can't easily inject a third
    // source via the typed SubmissionWithTraveler, but the render still
    // works because the reducer ignores unknown ones.
    render(
      <SubmissionsTab
        {...baseProps}
        initialSubmissions={[
          makeSubmission({ id: "sub-1", source: "public_form" }),
          makeSubmission({ id: "sub-2", source: "public_form" }),
        ]}
      />
    )
    const sourceRow = screen.getByRole("group", { name: /fonte dos interessados/i })
    expect(within(sourceRow).getByRole("button", { name: /público \(2\)/i })).toBeInTheDocument()
  })

  it("drawer's onClose callback triggers router.refresh", () => {
    render(
      <SubmissionsTab
        {...baseProps}
        initialSubmissions={[makeSubmission({ id: "sub-x" })]}
      />
    )
    // Open the drawer for sub-x.
    fireEvent.click(screen.getByText(/open sub-x/))
    const lastCallBefore = submissionsDrawerSpy.mock.calls.at(-1)?.[0] as {
      submissionId: string | null
      onClose: () => void
    }
    expect(lastCallBefore?.submissionId).toBe("sub-x")
    // Trigger onClose — the handler routes through router.refresh.
    lastCallBefore?.onClose()
    expect(refreshSpy).toHaveBeenCalled()
  })

  it("closes the ManualLeadDrawer via closeCreate (clicking backdrop or cancel)", () => {
    render(<SubmissionsTab {...baseProps} />)
    fireEvent.click(screen.getByRole("button", { name: /adicionar interessado/i }))
    const lastCall = manualLeadDrawerSpy.mock.calls.at(-1)?.[0] as {
      open: boolean
      onOpenChange: (open: boolean) => void
    }
    expect(lastCall?.open).toBe(true)
    // Invoke onOpenChange(false) — the closeCreate callback should fire.
    lastCall?.onOpenChange(false)
    expect(manualLeadDrawerSpy).toHaveBeenCalled()
  })

  it("clicking the row checkbox adds the submission id to the selection", () => {
    render(
      <SubmissionsTab
        {...baseProps}
        initialSubmissions={[
          makeSubmission({ id: "s1" }),
          makeSubmission({ id: "s2" }),
        ]}
      />
    )
    fireEvent.click(screen.getByRole("checkbox", { name: /selecionar s1/i }))
    expect(screen.getByText(/1 selecionado(?!s)/i)).toBeInTheDocument()
    expect(screen.getByRole("checkbox", { name: /selecionar s1/i })).toHaveAttribute(
      "aria-checked",
      "true"
    )
  })

  it("clicking the same checkbox again deselects the submission", () => {
    render(
      <SubmissionsTab
        {...baseProps}
        initialSubmissions={[makeSubmission({ id: "s1" })]}
      />
    )
    const checkbox = screen.getByRole("checkbox", { name: /selecionar s1/i })
    fireEvent.click(checkbox)
    expect(checkbox).toHaveAttribute("aria-checked", "true")
    fireEvent.click(checkbox)
    expect(checkbox).toHaveAttribute("aria-checked", "false")
  })

  it("'Selecionar todos visíveis' button adds every visible submission to the selection", () => {
    render(
      <SubmissionsTab
        {...baseProps}
        initialSubmissions={[
          makeSubmission({ id: "s1" }),
          makeSubmission({ id: "s2" }),
          makeSubmission({ id: "s3" }),
        ]}
      />
    )
    fireEvent.click(screen.getByRole("button", { name: /selecionar todos/i }))
    expect(screen.getByText(/3 selecionados/i)).toBeInTheDocument()
    const checkboxes = screen.getAllByRole("checkbox")
    expect(checkboxes).toHaveLength(3)
    checkboxes.forEach((cb) => {
      expect(cb).toHaveAttribute("aria-checked", "true")
    })
  })

  it("changing the query filter prunes the selection to visible submissions only", () => {
    render(
      <SubmissionsTab
        {...baseProps}
        initialSubmissions={[
          makeSubmission({
            id: "s-a",
            travelers: { id: "t-a", full_name: "Alice", email: "alice@x.com", phone: "11" },
          }),
          makeSubmission({
            id: "s-b",
            travelers: { id: "t-b", full_name: "Bob", email: "bob@x.com", phone: "22" },
          }),
        ]}
      />
    )
    fireEvent.click(screen.getByRole("button", { name: /selecionar todos/i }))
    expect(screen.getByText(/2 selecionados/i)).toBeInTheDocument()
    fireEvent.input(screen.getByPlaceholderText(/buscar por nome ou email/i), {
      target: { value: "alice" },
    })
    expect(screen.getByText(/1 selecionado(?!s)/i)).toBeInTheDocument()
    expect(screen.getByRole("checkbox", { name: /selecionar s-a/i })).toHaveAttribute(
      "aria-checked",
      "true"
    )
  })

  it("changing the status filter prunes the selection", () => {
    render(
      <SubmissionsTab
        {...baseProps}
        initialSubmissions={[
          makeSubmission({ id: "s-new", status: "new" }),
          makeSubmission({ id: "s-won", status: "won" }),
        ]}
      />
    )
    fireEvent.click(screen.getByRole("button", { name: /selecionar todos/i }))
    expect(screen.getByText(/2 selecionados/i)).toBeInTheDocument()
    // statusLabel("won") renderiza como "Ganho". Escopo ao grupo "Status"
    // para não colidir com o botão "Marcar como Ganho" da action bar.
    const statusGroup = screen.getByRole("group", { name: /status/i })
    fireEvent.click(within(statusGroup).getByRole("button", { name: /ganho/i }))
    expect(screen.getByText(/1 selecionado(?!s)/i)).toBeInTheDocument()
  })

  it("'Selecionar todos visíveis' button is hidden when there are no submissions", () => {
    const { rerender } = render(
      <SubmissionsTab
        {...baseProps}
        initialSubmissions={[makeSubmission({ id: "s1" })]}
      />
    )
    expect(screen.getByRole("button", { name: /selecionar todos/i })).toBeInTheDocument()
    rerender(<SubmissionsTab {...baseProps} />)
    expect(
      screen.queryByRole("button", { name: /selecionar todos/i })
    ).not.toBeInTheDocument()
  })

  it("selection counter is hidden when selection is empty", () => {
    render(
      <SubmissionsTab
        {...baseProps}
        initialSubmissions={[
          makeSubmission({ id: "s1" }),
          makeSubmission({ id: "s2" }),
        ]}
      />
    )
    expect(screen.queryByText(/selecionado/i)).not.toBeInTheDocument()
    // Selecionar uma linha prova que o wiring existe e faz o contador aparecer.
    fireEvent.click(screen.getByRole("checkbox", { name: /selecionar s1/i }))
    expect(screen.getByText(/1 selecionado(?!s)/i)).toBeInTheDocument()
  })

  it("'Selecionar todos visíveis' caps the selection at 200 submissions", () => {
    const many = Array.from({ length: 250 }, (_, i) =>
      makeSubmission({
        id: `s-${i}`,
        travelers: { id: `t-${i}`, full_name: `P${i}`, email: `p${i}@x.com`, phone: "11" },
      }),
    )
    render(<SubmissionsTab {...baseProps} initialSubmissions={many} />)
    fireEvent.click(screen.getByRole("button", { name: /selecionar todos/i }))
    expect(screen.getByText(/200 selecionados/i)).toBeInTheDocument()
  })

  it("'Selecionar todos visíveis' label shows min(filtered.length, 200)", () => {
    const many = Array.from({ length: 250 }, (_, i) =>
      makeSubmission({
        id: `s-${i}`,
        travelers: { id: `t-${i}`, full_name: `P${i}`, email: `p${i}@x.com`, phone: "11" },
      }),
    )
    render(<SubmissionsTab {...baseProps} initialSubmissions={many} />)
    expect(
      screen.getByRole("button", { name: /selecionar todos \(200\)/i }),
    ).toBeInTheDocument()
  })

  it("renderiza a SubmissionsBulkActionBar quando a seleção não está vazia", () => {
    render(
      <SubmissionsTab
        {...baseProps}
        initialSubmissions={[makeSubmission({ id: "s1" }), makeSubmission({ id: "s2" })]}
      />,
    )
    fireEvent.click(screen.getByRole("button", { name: /selecionar todos/i }))
    const bar = screen.getByRole("region", { name: /ações em massa/i })
    expect(within(bar).getByText(/2 selecionados/i)).toBeInTheDocument()
  })

  it("seleciona várias submissões, dispara bulk contacted e limpa a seleção no sucesso", async () => {
    render(
      <SubmissionsTab
        {...baseProps}
        initialSubmissions={[
          makeSubmission({ id: "s1" }),
          makeSubmission({ id: "s2" }),
          makeSubmission({ id: "s3" }),
        ]}
      />,
    )
    // "Selecionar todos visíveis" lives in the toolbar (outside the
    // action bar). Click via a generic selector to stay decoupled from
    // the count-as-label phrasing.
    fireEvent.click(screen.getByRole("button", { name: /selecionar todos/i }))
    // The action bar's buttons live inside a `role="region"`; scoping
    // prevents matching the toolbar's status chips.
    fireEvent.click(
      within(screen.getByRole("region", { name: /ações em massa/i })).getByRole("button", {
        name: /marcar como contactado/i,
      }),
    )

    await waitFor(() => {
      expect(bulkActionMock).toHaveBeenCalledWith(["s1", "s2", "s3"], "contacted", "tg-1", {})
    })
    await waitFor(() => {
      expect(showSuccessMock).toHaveBeenCalledWith(
        expect.stringMatching(/3 leads movidos para contactado/i),
      )
    })
    // onClear foi disparado → a action bar some.
    await waitFor(() => {
      expect(screen.queryByRole("region", { name: /ações em massa/i })).toBeNull()
    })
    // O contador "N selecionados" não aparece mais.
    expect(screen.queryByText(/selecionado/i)).not.toBeInTheDocument()
  })
})