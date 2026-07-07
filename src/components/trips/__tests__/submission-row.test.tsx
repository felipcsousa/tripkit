// @vitest-environment jsdom

import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, cleanup, waitFor, fireEvent } from "@testing-library/react"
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

  it("renders custom field count as an editorial mono detail (· N respostas)", () => {
    render(
      <SubmissionRow
        submission={{ ...baseSubmission, custom_field_values: { a: 1, b: 2 } }}
        tripId="trip-1"
        onOpen={() => {}}
      />,
    )
    const detail = screen.getByText(/2 respostas/)
    expect(detail).toBeInTheDocument()
    expect(detail.className).toMatch(/font-mono/)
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

  it("dropdown omite o status atual (não inclui 'Mover para X' para o stage corrente)", async () => {
    const user = userEvent.setup()
    render(
      <SubmissionRow
        submission={{ ...baseSubmission, status: "new" }}
        tripId="trip-1"
        onOpen={() => {}}
      />,
    )
    await user.click(screen.getByRole("button", { name: /mais ações/i }))
    // current is 'new' → no "Mover para Novo" item
    expect(screen.queryByRole("menuitem", { name: /mover para novo/i })).not.toBeInTheDocument()
    // other stages still present
    expect(await screen.findByRole("menuitem", { name: /mover para contactado/i })).toBeInTheDocument()
    expect(await screen.findByRole("menuitem", { name: /mover para ganho/i })).toBeInTheDocument()
    expect(await screen.findByRole("menuitem", { name: /mover para perdido/i })).toBeInTheDocument()
  })

  it("dropdown terminal 'Mover para Perdido' abre dialog de confirmação com select de motivo", async () => {
    const user = userEvent.setup()
    render(
      <SubmissionRow
        submission={{ ...baseSubmission, status: "contacted" }}
        tripId="trip-1"
        onOpen={() => {}}
      />,
    )
    await user.click(screen.getByRole("button", { name: /mais ações/i }))
    await user.click(await screen.findByRole("menuitem", { name: /mover para perdido/i }))
    expect(screen.getByRole("alertdialog")).toBeInTheDocument()
    expect(screen.getByRole("combobox", { name: /motivo da perda/i })).toBeInTheDocument()
    expect(updateAction).not.toHaveBeenCalled()
  })

  it("dropdown terminal 'Mover para Ganho' abre dialog de confirmação com input BRL", async () => {
    const user = userEvent.setup()
    render(
      <SubmissionRow
        submission={{ ...baseSubmission, status: "negotiating" }}
        tripId="trip-1"
        onOpen={() => {}}
      />,
    )
    await user.click(screen.getByRole("button", { name: /mais ações/i }))
    await user.click(await screen.findByRole("menuitem", { name: /mover para ganho/i }))
    expect(screen.getByRole("alertdialog")).toBeInTheDocument()
    expect(screen.getByPlaceholderText(/ex: 1\.500,00/i)).toBeInTheDocument()
    expect(updateAction).not.toHaveBeenCalled()
  })

  it("dropdown 'Mover para Contactado' (não-terminal) dispara a action diretamente", async () => {
    updateAction.mockResolvedValueOnce({ ok: true, data: undefined })
    const user = userEvent.setup()
    render(
      <SubmissionRow
        submission={{ ...baseSubmission, status: "new" }}
        tripId="trip-1"
        onOpen={() => {}}
      />,
    )
    await user.click(screen.getByRole("button", { name: /mais ações/i }))
    await user.click(await screen.findByRole("menuitem", { name: /mover para contactado/i }))
    // Non-terminal: fires immediately, no dialog
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument()
    await waitFor(() => expect(updateAction).toHaveBeenCalledWith("sub-1", expect.any(FormData)))
  })

  it("dropdown confirma Perdido no dialog e dispara a action com loss_reason", async () => {
    updateAction.mockResolvedValueOnce({ ok: true, data: undefined })
    const user = userEvent.setup()
    render(
      <SubmissionRow
        submission={{ ...baseSubmission, status: "contacted" }}
        tripId="trip-1"
        onOpen={() => {}}
      />,
    )
    await user.click(screen.getByRole("button", { name: /mais ações/i }))
    await user.click(await screen.findByRole("menuitem", { name: /mover para perdido/i }))
    fireEvent.change(screen.getByRole("combobox", { name: /motivo da perda/i }), {
      target: { value: "price" },
    })
    fireEvent.click(screen.getByRole("button", { name: /^marcar como perdido$/i }))
    await waitFor(() => {
      const fd = updateAction.mock.calls[0][1] as FormData
      expect(fd.get("toStatus")).toBe("lost")
      const metadata = JSON.parse(fd.get("metadata") as string)
      expect(metadata.loss_reason).toBe("price")
    })
  })

  it("dropdown confirma Ganho no dialog com valor BRL e dispara closed_value_cents", async () => {
    updateAction.mockResolvedValueOnce({ ok: true, data: undefined })
    const user = userEvent.setup()
    render(
      <SubmissionRow
        submission={{ ...baseSubmission, status: "negotiating" }}
        tripId="trip-1"
        onOpen={() => {}}
      />,
    )
    await user.click(screen.getByRole("button", { name: /mais ações/i }))
    await user.click(await screen.findByRole("menuitem", { name: /mover para ganho/i }))
    fireEvent.input(screen.getByPlaceholderText(/ex: 1\.500,00/i), { target: { value: "1500" } })
    fireEvent.click(screen.getByRole("button", { name: /^marcar como ganho$/i }))
    await waitFor(() => {
      const fd = updateAction.mock.calls[0][1] as FormData
      expect(fd.get("toStatus")).toBe("won")
      const metadata = JSON.parse(fd.get("metadata") as string)
      expect(metadata.closed_value_cents).toBe(150000)
    })
  })

  it("dropdown cancelar dialog NÃO dispara a action", async () => {
    const user = userEvent.setup()
    render(
      <SubmissionRow
        submission={{ ...baseSubmission, status: "contacted" }}
        tripId="trip-1"
        onOpen={() => {}}
      />,
    )
    await user.click(screen.getByRole("button", { name: /mais ações/i }))
    await user.click(await screen.findByRole("menuitem", { name: /mover para perdido/i }))
    fireEvent.click(screen.getByRole("button", { name: /cancelar/i }))
    expect(updateAction).not.toHaveBeenCalled()
  })

  it("applies a soft terracota tint WITHOUT a side-stripe for lost leads", () => {
    // DESIGN.md §6 + parent Impeccable skill: border-l-* > 1px as accent on
    // list items is banned. The Perdido badge already carries the semantic;
    // the row keeps a muted terracota wash but must NOT add a left stripe.
    const { container } = render(
      <SubmissionRow
        submission={{ ...baseSubmission, status: "lost" }}
        tripId="trip-1"
        onOpen={() => {}}
      />,
    )
    const row = container.querySelector('[data-status="lost"]') as HTMLElement
    expect(row).not.toBeNull()
    expect(row.className).not.toMatch(/border-l-2/)
    expect(row.className).not.toMatch(/border-accent-terracota-line/)
    expect(row.className).toMatch(/bg-accent-terracota-soft/)
  })

  it("applies no decorative left-border or conditional padding shift for new leads", () => {
    // The previous conditional `pl-3.5` misaligned new rows relative to
    // non-new/non-lost rows. Removed; status badge carries the semantic.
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
    expect(row.className).not.toMatch(/\bpl-3\.5\b/)
  })

  it("recedes won leads with muted foreground instead of opacity", () => {
    const { container } = render(
      <SubmissionRow
        submission={{ ...baseSubmission, status: "won" }}
        tripId="trip-1"
        onOpen={() => {}}
      />,
    )
    const row = container.querySelector('[data-status="won"]') as HTMLElement
    expect(row.className).toMatch(/text-muted-foreground/)
    expect(row.className).not.toMatch(/opacity-70/)
  })

  it("renders phone and email in mono per the design system Mono rule", () => {
    // DESIGN.md §3: "Mono rule is strict: if it's a number, it's mono.
    // …currency, count, percentage, date, ID, phone." Both phone and email
    // are copy-paste targets and stable identifiers → mono.
    const { container } = render(
      <SubmissionRow submission={baseSubmission} tripId="trip-1" onOpen={() => {}} />,
    )
    const phone = screen.getByText("11999998888")
    const email = screen.getByText("maria@example.com")
    expect(phone.className).toMatch(/font-mono/)
    expect(email.className).toMatch(/font-mono/)
    void container
  })

  it("renders the custom-field count in mono per the design system", () => {
    render(
      <SubmissionRow
        submission={{ ...baseSubmission, custom_field_values: { a: 1 } }}
        tripId="trip-1"
        onOpen={() => {}}
      />,
    )
    const pill = screen.getByText(/1 resposta/)
    expect(pill.className).toMatch(/font-mono/)
  })
})
