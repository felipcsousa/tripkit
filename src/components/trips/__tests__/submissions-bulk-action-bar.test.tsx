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
    expect(screen.getByPlaceholderText(/ex: 1\.500,00/i)).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /confirmar/i })).toBeInTheDocument()
  })

  it("Won: input '1500' (BRL reais) é convertido para 150000 cents após confirmar no dialog", async () => {
    renderBar({ selectedCount: 1, submissionIds: ["s1"] })
    fireEvent.click(screen.getByRole("button", { name: /marcar como ganho/i }))
    fireEvent.input(screen.getByPlaceholderText(/ex: 1\.500,00/i), {
      target: { value: "1500" },
    })
    fireEvent.click(screen.getByRole("button", { name: /confirmar/i }))
    // Terminal transitions ALWAYS confirm — even with selectedCount === 1
    expect(screen.getByRole("alertdialog")).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: /^marcar como ganho$/i }))
    await waitFor(() => {
      expect(bulkActionMock).toHaveBeenCalledWith(["s1"], "won", "tg-1", {
        closed_value_cents: 150000,
      })
    })
  })

  it("Won: input '1.500,00' (pt-BR format) é convertido para 150000 cents após confirmar no dialog", async () => {
    renderBar({ selectedCount: 1, submissionIds: ["s1"] })
    fireEvent.click(screen.getByRole("button", { name: /marcar como ganho/i }))
    fireEvent.input(screen.getByPlaceholderText(/ex: 1\.500,00/i), {
      target: { value: "1.500,00" },
    })
    fireEvent.click(screen.getByRole("button", { name: /confirmar/i }))
    fireEvent.click(screen.getByRole("button", { name: /^marcar como ganho$/i }))
    await waitFor(() => {
      expect(bulkActionMock).toHaveBeenCalledWith(["s1"], "won", "tg-1", {
        closed_value_cents: 150000,
      })
    })
  })

  it("Won: mostra preview ao vivo do valor em BRL enquanto digita", () => {
    renderBar({ selectedCount: 1, submissionIds: ["s1"] })
    fireEvent.click(screen.getByRole("button", { name: /marcar como ganho/i }))
    fireEvent.input(screen.getByPlaceholderText(/ex: 1\.500,00/i), {
      target: { value: "1500" },
    })
    expect(screen.getByText(/R\$ 1\.500,00/)).toBeInTheDocument()
  })

  it("Won: mostra helper visível 'Valor fechado (R$)', não apenas placeholder", () => {
    renderBar({ selectedCount: 1, submissionIds: ["s1"] })
    fireEvent.click(screen.getByRole("button", { name: /marcar como ganho/i }))
    expect(screen.getByText(/valor fechado/i)).toBeInTheDocument()
  })

  it("Won acima do MAX_CLOSED_CENTS (R$ 1.000.000,00): Confirmar fica disabled", () => {
    renderBar({ selectedCount: 1, submissionIds: ["s1"] })
    fireEvent.click(screen.getByRole("button", { name: /marcar como ganho/i }))
    fireEvent.input(screen.getByPlaceholderText(/ex: 1\.500,00/i), {
      target: { value: "1000001" },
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

  it("confirmar Lost (selectedCount=1) abre dialog de confirmação e dispara a action após confirmar", async () => {
    renderBar({ selectedCount: 1, submissionIds: ["s1"] })
    fireEvent.click(screen.getByRole("button", { name: /marcar como perdido/i }))
    fireEvent.change(screen.getByRole("combobox", { name: /motivo da perda/i }), {
      target: { value: "price" },
    })
    fireEvent.click(screen.getByRole("button", { name: /confirmar/i }))
    // Terminal transitions ALWAYS confirm — even with selectedCount === 1
    expect(screen.getByRole("alertdialog")).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: /^marcar como perdido$/i }))
    await waitFor(() => {
      expect(bulkActionMock).toHaveBeenCalledWith(["s1"], "lost", "tg-1", {
        loss_reason: "price",
      })
    })
  })

  describe("confirmation dialog for terminal transitions (always)", () => {
    it("mostra dialog de confirmação antes de aplicar Won em lote (selectedCount > 1)", () => {
      renderBar({ selectedCount: 2, submissionIds: ["s1", "s2"] })
      fireEvent.click(screen.getByRole("button", { name: /marcar como ganho/i }))
      fireEvent.input(screen.getByPlaceholderText(/ex: 1\.500,00/i), {
        target: { value: "1500" },
      })
      fireEvent.click(screen.getByRole("button", { name: /confirmar/i }))
      expect(screen.getByRole("alertdialog")).toBeInTheDocument()
      expect(screen.getByText(/não pode ser desfeita/i)).toBeInTheDocument()
    })

    it("confirmar no dialog dispara a action de Won para selectedCount > 1", async () => {
      renderBar({ selectedCount: 2, submissionIds: ["s1", "s2"] })
      fireEvent.click(screen.getByRole("button", { name: /marcar como ganho/i }))
      fireEvent.input(screen.getByPlaceholderText(/ex: 1\.500,00/i), {
        target: { value: "1500" },
      })
      fireEvent.click(screen.getByRole("button", { name: /confirmar/i }))
      fireEvent.click(screen.getByRole("button", { name: /^marcar como ganho$/i }))
      await waitFor(() => {
        expect(bulkActionMock).toHaveBeenCalledWith(["s1", "s2"], "won", "tg-1", {
          closed_value_cents: 150000,
        })
      })
    })

    it("confirmar no dialog dispara a action de Lost para selectedCount > 1", async () => {
      renderBar({ selectedCount: 3, submissionIds: ["s1", "s2", "s3"] })
      fireEvent.click(screen.getByRole("button", { name: /marcar como perdido/i }))
      fireEvent.change(screen.getByRole("combobox", { name: /motivo da perda/i }), {
        target: { value: "price" },
      })
      fireEvent.click(screen.getByRole("button", { name: /confirmar/i }))
      fireEvent.click(screen.getByRole("button", { name: /^marcar como perdido$/i }))
      await waitFor(() => {
        expect(bulkActionMock).toHaveBeenCalledWith(["s1", "s2", "s3"], "lost", "tg-1", {
          loss_reason: "price",
        })
      })
    })

    it("cancelar o dialog NÃO dispara a action", () => {
      renderBar({ selectedCount: 2, submissionIds: ["s1", "s2"] })
      fireEvent.click(screen.getByRole("button", { name: /marcar como perdido/i }))
      fireEvent.change(screen.getByRole("combobox", { name: /motivo da perda/i }), {
        target: { value: "price" },
      })
      fireEvent.click(screen.getByRole("button", { name: /confirmar/i }))
      fireEvent.click(screen.getByRole("button", { name: /cancelar/i }))
      expect(bulkActionMock).not.toHaveBeenCalled()
    })

    it("Won dialog CTA uses success variant (green), not yellow", () => {
      // DESIGN.md §6 Passport Yellow Rule: yellow is reserved for the
      // single primary CTA on a screen. The confirmation dialog CTA is
      // a state transition, not a creation action → green success.
      renderBar({ selectedCount: 1, submissionIds: ["s1"] })
      fireEvent.click(screen.getByRole("button", { name: /marcar como ganho/i }))
      fireEvent.input(screen.getByPlaceholderText(/ex: 1\.500,00/i), { target: { value: "1500" } })
      fireEvent.click(screen.getByRole("button", { name: /confirmar/i }))
      const dialogCta = screen.getByRole("button", { name: /^marcar como ganho$/i })
      expect(dialogCta.className).toContain("bg-success")
      expect(dialogCta.className).not.toContain("bg-primary")
    })

    it("Lost dialog CTA uses destructive variant", () => {
      renderBar({ selectedCount: 1, submissionIds: ["s1"] })
      fireEvent.click(screen.getByRole("button", { name: /marcar como perdido/i }))
      fireEvent.change(screen.getByRole("combobox", { name: /motivo da perda/i }), { target: { value: "price" } })
      fireEvent.click(screen.getByRole("button", { name: /confirmar/i }))
      const dialogCta = screen.getByRole("button", { name: /^marcar como perdido$/i })
      expect(dialogCta.className).toContain("bg-destructive")
    })
  })

  describe("Passport Yellow Rule on bulk bar", () => {
    // DESIGN.md §6: "Don't put yellow on anything other than a primary CTA."
    // The bulk bar is not about creation; it's about batch state
    // transitions. No button in the bar should wear bg-primary.
    it("Contactado no bulk bar não usa amarelo", () => {
      const { container } = renderBar({ selectedCount: 3 })
      const btn = screen.getByRole("button", { name: /marcar como contactado/i })
      expect(btn.className).not.toContain("bg-primary")
    })

    it("Em negociação no bulk bar não usa amarelo", () => {
      const { container } = renderBar({ selectedCount: 3 })
      const btn = screen.getByRole("button", { name: /em negociação/i })
      expect(btn.className).not.toContain("bg-primary")
    })

    it("Contactado e Em negociação vivem dentro de um segmented control", () => {
      // The two direct pipeline transitions share a single container to
      // reduce visual noise and free horizontal space.
      const { container } = renderBar({ selectedCount: 3 })
      const segmented = container.querySelector('[data-segmented="pipeline"]')
      expect(segmented).not.toBeNull()
      const segmentedButtons = segmented!.querySelectorAll('button')
      expect(segmentedButtons).toHaveLength(2)
      expect(segmentedButtons[0]).toHaveTextContent(/contactado/i)
      expect(segmentedButtons[1]).toHaveTextContent(/negociação/i)
    })

    it("Ganho no bulk bar usa success (verde)", () => {
      const { container } = renderBar({ selectedCount: 3 })
      const btn = screen.getByRole("button", { name: /marcar como ganho/i })
      expect(btn.className).toContain("bg-success")
    })

    it("Perdido no bulk bar usa destructive (vermelho)", () => {
      const { container } = renderBar({ selectedCount: 3 })
      const btn = screen.getByRole("button", { name: /marcar como perdido/i })
      expect(btn.className).toContain("bg-destructive")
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
    renderBar({ selectedCount: 1, submissionIds: ["s1"] })
    fireEvent.click(screen.getByRole("button", { name: /marcar como ganho/i }))
    fireEvent.input(screen.getByPlaceholderText(/ex: 1\.500,00/i), {
      target: { value: "1500" },
    })
    fireEvent.click(screen.getByRole("button", { name: /confirmar/i }))
    // ALWAYS confirm: dialog opens, then confirm there
    fireEvent.click(screen.getByRole("button", { name: /^marcar como ganho$/i }))
    await waitFor(() => expect(showSuccessMock).toHaveBeenCalled())
    // após sucesso o sub-form fecha (expandedStatus resetado)
    await waitFor(() =>
      expect(screen.queryByPlaceholderText(/ex: 1\.500,00/i)).toBeNull(),
    )
    // reabre o sub-form de Won: o input deve estar vazio (sem valor stale)
    fireEvent.click(screen.getByRole("button", { name: /marcar como ganho/i }))
    const reopened = screen.getByPlaceholderText(/ex: 1\.500,00/i)
    expect((reopened as HTMLInputElement).value).toBe("")
  })

  it("desabilita 'Confirmar' do Won quando o valor é zero ou vazio", () => {
    renderBar({ selectedCount: 1, submissionIds: ["s1"] })
    fireEvent.click(screen.getByRole("button", { name: /marcar como ganho/i }))
    const input = screen.getByPlaceholderText(/ex: 1\.500,00/i)
    const confirmar = screen.getByRole("button", { name: /confirmar/i })

    // Empty → disabled
    expect(confirmar).toBeDisabled()

    // Zero → disabled
    fireEvent.input(input, { target: { value: "0" } })
    expect(confirmar).toBeDisabled()

    // Positive → enabled
    fireEvent.input(input, { target: { value: "1500" } })
    expect(confirmar).not.toBeDisabled()
  })

  describe("inline error feedback via aria-describedby", () => {
    it("Won: mostra erro inline quando o valor é inválido e o input é focado/tocado", () => {
      renderBar({ selectedCount: 1, submissionIds: ["s1"] })
      fireEvent.click(screen.getByRole("button", { name: /marcar como ganho/i }))
      const input = screen.getByPlaceholderText(/ex: 1\.500,00/i)
      // Touch the field then leave it empty → inline error appears
      fireEvent.focus(input)
      fireEvent.blur(input)
      expect(screen.getByText(/informe um valor/i)).toBeInTheDocument()
      // The input is wired to the error via aria-describedby
      expect(input).toHaveAttribute("aria-describedby")
    })

    it("Lost: mostra erro inline quando nenhum motivo está selecionado", () => {
      renderBar({ selectedCount: 1, submissionIds: ["s1"] })
      fireEvent.click(screen.getByRole("button", { name: /marcar como perdido/i }))
      const select = screen.getByRole("combobox", { name: /motivo da perda/i })
      fireEvent.focus(select)
      fireEvent.blur(select)
      expect(screen.getByText(/selecione um motivo/i)).toBeInTheDocument()
      expect(select).toHaveAttribute("aria-describedby")
    })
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
