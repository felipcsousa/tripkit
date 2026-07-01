// @vitest-environment jsdom

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react"

const { bulkActionMock, showSuccessMock, showErrorMock, refreshMock } = vi.hoisted(() => ({
  bulkActionMock: vi.fn(),
  showSuccessMock: vi.fn(),
  showErrorMock: vi.fn(),
  refreshMock: vi.fn(),
}))

vi.mock("@/domains/leads/actions", () => ({
  bulkUpdateSubmissionStatusAction: (...args: unknown[]) => bulkActionMock(...args),
}))

vi.mock("@/lib/feedback", () => ({
  showSuccess: (...args: unknown[]) => showSuccessMock(...args),
  showError: (...args: unknown[]) => showErrorMock(...args),
}))

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: refreshMock }),
}))

import { SubmissionsBulkActionBar } from "../submissions-bulk-action-bar"
import type { ActionResult } from "@/domains/_shared/action-result"
import { LOSS_REASON_VALUES, lossReasonLabel } from "@/domains/leads"

function okResult(): ActionResult {
  return { ok: true as const, data: undefined }
}

function renderBar(overrides: Partial<React.ComponentProps<typeof SubmissionsBulkActionBar>> = {}) {
  const onClear = vi.fn()
  const props = {
    selectedCount: overrides.selectedCount ?? 3,
    hiddenByFilter: overrides.hiddenByFilter ?? 0,
    tripId: overrides.tripId ?? "tg-1",
    submissionIds: overrides.submissionIds ?? ["s1", "s2", "s3"],
    onClear,
  }
  const utils = render(<SubmissionsBulkActionBar {...props} />)
  return { ...utils, onClear }
}

beforeEach(() => {
  bulkActionMock.mockReset()
  showSuccessMock.mockReset()
  showErrorMock.mockReset()
  refreshMock.mockReset()
  bulkActionMock.mockResolvedValue(okResult())
})
afterEach(() => cleanup())

describe("<SubmissionsBulkActionBar />", () => {
  it("retorna null quando selectedCount é 0", () => {
    const { container } = renderBar({ selectedCount: 0, submissionIds: [] })
    expect(container.querySelector('[role="region"]')).toBeNull()
    expect(container.textContent).toBe("")
  })

  it("renderiza contador, 4 botões de status e 'Limpar' quando há seleção", () => {
    renderBar({ selectedCount: 3 })
    expect(screen.getByRole("region", { name: /ações em massa/i })).toBeInTheDocument()
    expect(screen.getByText(/3 selecionados/i)).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /marcar como contactado/i })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /marcar como em negociação/i })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /marcar como ganho/i })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /marcar como perdido/i })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /limpar/i })).toBeInTheDocument()
  })

  it("clicar em 'Marcar como Contactado' chama a action com metadata vazia", async () => {
    renderBar({ selectedCount: 2, submissionIds: ["s1", "s2"] })
    fireEvent.click(screen.getByRole("button", { name: /marcar como contactado/i }))
    await waitFor(() => {
      expect(bulkActionMock).toHaveBeenCalledWith(["s1", "s2"], "contacted", "tg-1", {})
    })
  })

  it("clicar em 'Marcar como Em negociação' chama a action com status negotiating", async () => {
    renderBar({ selectedCount: 2, submissionIds: ["s1", "s2"] })
    fireEvent.click(screen.getByRole("button", { name: /marcar como em negociação/i }))
    await waitFor(() => {
      expect(bulkActionMock).toHaveBeenCalledWith(["s1", "s2"], "negotiating", "tg-1", {})
    })
  })

  it("em sucesso: mostra feedback de sucesso, limpa seleção e atualiza o router", async () => {
    const { onClear } = renderBar({ selectedCount: 2, submissionIds: ["s1", "s2"] })
    fireEvent.click(screen.getByRole("button", { name: /marcar como contactado/i }))
    await waitFor(() =>
      expect(showSuccessMock).toHaveBeenCalledWith(
        expect.stringMatching(/2 leads movidos para contactado/i),
      ),
    )
    await waitFor(() => expect(onClear).toHaveBeenCalled())
    await waitFor(() => expect(refreshMock).toHaveBeenCalled())
  })

  it("surfa '(+N ocultos pelo filtro)' quando hiddenByFilter > 0", () => {
    renderBar({ selectedCount: 2, hiddenByFilter: 3, submissionIds: ["s1", "s2"] })
    // Hint text sits inside a nested span; assert via the parent
    // region's textContent (which concatenates across descendants).
    const region = screen.getByRole("region", { name: /ações em massa/i })
    expect(region.textContent ?? "").toMatch(/\+3 ocultos pelo filtro/)
  })

  it("não surfa hint quando hiddenByFilter é 0", () => {
    renderBar({ selectedCount: 3, hiddenByFilter: 0, submissionIds: ["s1", "s2", "s3"] })
    expect(screen.queryByText(/ocultos pelo filtro/i)).not.toBeInTheDocument()
  })

  it("em erro: mostra feedback de erro e mantém a seleção", async () => {
    bulkActionMock.mockResolvedValueOnce({ ok: false as const, error: "Falha ao atualizar." })
    const { onClear } = renderBar({ selectedCount: 2, submissionIds: ["s1", "s2"] })
    fireEvent.click(screen.getByRole("button", { name: /marcar como contactado/i }))
    await waitFor(() => expect(showErrorMock).toHaveBeenCalledWith("Falha ao atualizar."))
    expect(onClear).not.toHaveBeenCalled()
  })

  it("clicar em 'Marcar como Ganho' abre sub-form com input de valor fechado", () => {
    renderBar({ selectedCount: 2, submissionIds: ["s1", "s2"] })
    fireEvent.click(screen.getByRole("button", { name: /marcar como ganho/i }))
    expect(screen.getByPlaceholderText(/valor fechado/i)).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /confirmar/i })).toBeInTheDocument()
  })

  it("confirmar Won chama a action com closed_value_cents no metadata", async () => {
    renderBar({ selectedCount: 2, submissionIds: ["s1", "s2"] })
    fireEvent.click(screen.getByRole("button", { name: /marcar como ganho/i }))
    fireEvent.input(screen.getByPlaceholderText(/valor fechado/i), {
      target: { value: "150000" },
    })
    fireEvent.click(screen.getByRole("button", { name: /confirmar/i }))
    await waitFor(() => {
      expect(bulkActionMock).toHaveBeenCalledWith(["s1", "s2"], "won", "tg-1", {
        closed_value_cents: 150000,
      })
    })
  })

  it("Won acima do MAX_CLOSED_CENTS: Confirmar fica disabled (mirror do HTML max)", () => {
    renderBar({ selectedCount: 2, submissionIds: ["s1", "s2"] })
    fireEvent.click(screen.getByRole("button", { name: /marcar como ganho/i }))
    // Pasting a value above the HTML max via devtools would skip the
    // browser clamp; the validity check (`<= MAX_CLOSED_CENTS`) keeps
    // the action from firing with garbage anyway.
    fireEvent.input(screen.getByPlaceholderText(/valor fechado/i), {
      target: { value: "999999999999" },
    })
    const confirmar = screen.getByRole("button", { name: /confirmar/i })
    expect(confirmar).toBeDisabled()
  })

  it("clicar em 'Marcar como Perdido' abre sub-form com select de motivo da perda", () => {
    renderBar({ selectedCount: 2, submissionIds: ["s1", "s2"] })
    fireEvent.click(screen.getByRole("button", { name: /marcar como perdido/i }))
    expect(screen.getByRole("combobox", { name: /motivo da perda/i })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /confirmar/i })).toBeInTheDocument()
  })

  it("confirmar Lost chama a action com loss_reason no metadata", async () => {
    renderBar({ selectedCount: 2, submissionIds: ["s1", "s2"] })
    fireEvent.click(screen.getByRole("button", { name: /marcar como perdido/i }))
    fireEvent.change(screen.getByRole("combobox", { name: /motivo da perda/i }), {
      target: { value: "price" },
    })
    fireEvent.click(screen.getByRole("button", { name: /confirmar/i }))
    await waitFor(() => {
      expect(bulkActionMock).toHaveBeenCalledWith(["s1", "s2"], "lost", "tg-1", {
        loss_reason: "price",
      })
    })
  })

  it("botão 'Limpar' chama onClear", () => {
    const { onClear } = renderBar({ selectedCount: 3 })
    fireEvent.click(screen.getByRole("button", { name: /limpar/i }))
    expect(onClear).toHaveBeenCalledTimes(1)
  })

  it("durante pending: TODOS os botões ficam disabled (não só o clicado)", async () => {
    bulkActionMock.mockImplementation(() => new Promise(() => {}))
    renderBar({ selectedCount: 2, submissionIds: ["s1", "s2"] })
    const clickedBtn = screen.getByRole("button", { name: /marcar como contactado/i })
    fireEvent.click(clickedBtn)
    await waitFor(() => {
      // Every button in the bar (4 status + Clear) is disabled while a
      // request is in flight — prevents double-submission and signals
      // loading state to all users including assistive tech.
      const allButtons = screen.getAllByRole("button")
      expect(allButtons.length).toBeGreaterThan(1)
      allButtons.forEach((b) => expect(b).toBeDisabled())
      // The clicked button also carries aria-busy explicitly.
      expect(clickedBtn).toHaveAttribute("aria-busy", "true")
    })
  })

  it("reseta o estado do sub-form após sucesso no Won (não persiste valor stale)", async () => {
    renderBar({ selectedCount: 2, submissionIds: ["s1", "s2"] })
    fireEvent.click(screen.getByRole("button", { name: /marcar como ganho/i }))
    fireEvent.input(screen.getByPlaceholderText(/valor fechado/i), {
      target: { value: "150000" },
    })
    fireEvent.click(screen.getByRole("button", { name: /confirmar/i }))
    await waitFor(() => expect(showSuccessMock).toHaveBeenCalled())
    // após sucesso o sub-form fecha (expandedStatus resetado)
    await waitFor(() =>
      expect(screen.queryByPlaceholderText(/valor fechado/i)).toBeNull(),
    )
    // reabre o sub-form de Won: o input deve estar vazio (sem valor stale)
    fireEvent.click(screen.getByRole("button", { name: /marcar como ganho/i }))
    const reopened = screen.getByPlaceholderText(/valor fechado/i)
    expect((reopened as HTMLInputElement).value).toBe("")
  })

  it("desabilita 'Confirmar' do Won quando closed_value_cents não é inteiro positivo", () => {
    renderBar({ selectedCount: 2, submissionIds: ["s1", "s2"] })
    fireEvent.click(screen.getByRole("button", { name: /marcar como ganho/i }))
    const input = screen.getByPlaceholderText(/valor fechado/i)
    const confirmar = screen.getByRole("button", { name: /confirmar/i })

    fireEvent.input(input, { target: { value: "1500.5" } })
    expect(confirmar).toBeDisabled()

    fireEvent.input(input, { target: { value: "1500" } })
    expect(confirmar).not.toBeDisabled()
  })

  it("desabilita 'Confirmar' do Lost quando nenhum motivo está selecionado", () => {
    renderBar({ selectedCount: 2, submissionIds: ["s1", "s2"] })
    fireEvent.click(screen.getByRole("button", { name: /marcar como perdido/i }))
    const select = screen.getByRole("combobox", { name: /motivo da perda/i })
    const confirmar = screen.getByRole("button", { name: /confirmar/i })

    expect(confirmar).toBeDisabled()

    fireEvent.change(select, { target: { value: "price" } })
    expect(confirmar).not.toBeDisabled()
  })

  it("exibe rótulos legíveis para os motivos de perda no dropdown", () => {
    renderBar({ selectedCount: 2, submissionIds: ["s1", "s2"] })
    fireEvent.click(screen.getByRole("button", { name: /marcar como perdido/i }))
    // Iterate over every LOSS_REASON so the test catches drift in the
    // enum AND the labels: a reason without a label would render as the
    // raw enum value, not the PT-BR string.
    for (const reason of LOSS_REASON_VALUES) {
      expect(
        screen.getByRole("option", { name: lossReasonLabel(reason) }),
      ).toBeInTheDocument()
    }
  })

  it("alterna aria-expanded no botão Won ao abrir/fechar o sub-form", () => {
    renderBar({ selectedCount: 2, submissionIds: ["s1", "s2"] })
    const wonBtn = screen.getByRole("button", { name: /marcar como ganho/i })
    expect(wonBtn).toHaveAttribute("aria-expanded", "false")

    fireEvent.click(wonBtn)
    expect(wonBtn).toHaveAttribute("aria-expanded", "true")
  })
})
