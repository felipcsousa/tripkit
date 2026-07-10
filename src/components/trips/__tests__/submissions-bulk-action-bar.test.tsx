// @vitest-environment jsdom

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, screen, fireEvent, waitFor, cleanup, act } from "@testing-library/react"

const { bulkActionMock, showSuccessMock, showErrorMock, refreshMock } = vi.hoisted(() => ({
  bulkActionMock: vi.fn(),
  showSuccessMock: vi.fn(),
  showErrorMock: vi.fn(),
  refreshMock: vi.fn(),
}))

type TerminalTransitionConfirmProps = {
  open: boolean
  targetStatus: "won" | "lost"
  subjectLabel: string
  busy?: boolean
  onCancel: () => void
  onConfirm: (metadata: import("@/domains/leads").TerminalTransitionMetadata) => void | Promise<void>
}

let terminalConfirmProps: TerminalTransitionConfirmProps | null = null
const terminalConfirmMock = vi.fn((props: TerminalTransitionConfirmProps) => {
  terminalConfirmProps = props
  return props.open ? <div data-testid="terminal-transition-confirm" /> : null
})

vi.mock("@/domains/leads/actions", () => ({
  bulkUpdateSubmissionStatusAction: (...args: unknown[]) => bulkActionMock(...args),
}))

vi.mock("@/components/leads/terminal-transition-confirm", () => ({
  TerminalTransitionConfirm: (props: TerminalTransitionConfirmProps) => terminalConfirmMock(props),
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
  terminalConfirmMock.mockReset()
  terminalConfirmProps = null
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

  it("clicar em 'Marcar como Ganho' abre o TerminalTransitionConfirm e confirma com metadata tipada", async () => {
    renderBar({ selectedCount: 1, submissionIds: ["s1"] })
    fireEvent.click(screen.getByRole("button", { name: /marcar como ganho/i }))
    await waitFor(() => {
      expect(screen.getByTestId("terminal-transition-confirm")).toBeInTheDocument()
      expect(terminalConfirmProps).toMatchObject({
        open: true,
        targetStatus: "won",
        subjectLabel: "1 lead selecionado",
      })
    })
    await act(async () => {
      await terminalConfirmProps!.onConfirm({ closed_value_cents: 150000 })
    })
    await waitFor(() => {
      expect(bulkActionMock).toHaveBeenCalledWith(["s1"], "won", "tg-1", {
        closed_value_cents: 150000,
      })
    })
  })

  it("clicar em 'Marcar como Perdido' abre o TerminalTransitionConfirm e mantém a seleção em erro", async () => {
    bulkActionMock.mockResolvedValueOnce({ ok: false as const, error: "Falha ao atualizar." })
    const { onClear } = renderBar({ selectedCount: 2, submissionIds: ["s1", "s2"] })
    fireEvent.click(screen.getByRole("button", { name: /marcar como perdido/i }))
    await waitFor(() => {
      expect(screen.getByTestId("terminal-transition-confirm")).toBeInTheDocument()
      expect(terminalConfirmProps).toMatchObject({
        open: true,
        targetStatus: "lost",
        subjectLabel: "2 leads selecionados",
      })
    })
    await act(async () => {
      await terminalConfirmProps!.onConfirm({ loss_reason: "price" })
    })
    await waitFor(() => expect(showErrorMock).toHaveBeenCalledWith("Falha ao atualizar."))
    expect(onClear).not.toHaveBeenCalled()
  })

  it("confirmar Lost via TerminalTransitionConfirm dispara a action para selectedCount > 1", async () => {
    renderBar({ selectedCount: 3, submissionIds: ["s1", "s2", "s3"] })
    fireEvent.click(screen.getByRole("button", { name: /marcar como perdido/i }))
    await waitFor(() => {
      expect(terminalConfirmProps).toMatchObject({
        open: true,
        targetStatus: "lost",
        subjectLabel: "3 leads selecionados",
      })
    })
    await act(async () => {
      await terminalConfirmProps!.onConfirm({ loss_reason: "price" })
    })
    await waitFor(() => {
      expect(bulkActionMock).toHaveBeenCalledWith(["s1", "s2", "s3"], "lost", "tg-1", {
        loss_reason: "price",
      })
    })
  })

  describe("Passport Yellow Rule on bulk bar", () => {
    // DESIGN.md §6: "Don't put yellow on anything other than a primary CTA."
    // The bulk bar is not about creation; it's about batch state
    // transitions. No button in the bar should wear bg-primary.
    it("Contactado no bulk bar não usa amarelo", () => {
      renderBar({ selectedCount: 3 })
      const btn = screen.getByRole("button", { name: /marcar como contactado/i })
      expect(btn.className).not.toContain("bg-primary")
    })

    it("Em negociação no bulk bar não usa amarelo", () => {
      renderBar({ selectedCount: 3 })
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

    it("Ganho no bulk bar usa dark (react CTA), nunca success", () => {
      // Success Rule (docs/design.md): green is for async toasts only.
      // Marcar como Ganho is a react CTA → variant="dark".
      renderBar({ selectedCount: 3 })
      const btn = screen.getByRole("button", { name: /marcar como ganho/i })
      expect(btn.className).toContain("bg-foreground")
      expect(btn.className).not.toContain("bg-success")
    })

    it("Perdido no bulk bar usa destructive (vermelho)", () => {
      renderBar({ selectedCount: 3 })
      const btn = screen.getByRole("button", { name: /marcar como perdido/i })
      expect(btn.className).toContain("bg-destructive")
    })
  })

  it("botão 'Limpar' chama onClear", () => {
    const { onClear } = renderBar({ selectedCount: 3 })
    fireEvent.click(screen.getByRole("button", { name: /limpar/i }))
    expect(onClear).toHaveBeenCalledTimes(1)
  })

  describe("segmented buttons touch target (AGENTS.md Mobile UX)", () => {
    // AGENTS.md "Mobile UX" → "Touch targets": minimum 44x44 on
    // mobile. The bulk bar's segmented `Marcar como Contactado` and
    // `Marcar como Negociando` buttons live inside the pipeline
    // segmented control and paint with the ink/foreground tokens —
    // they MUST still carry `h-11 min-w-11` so the touch target
    // doesn't silently shrink.
    it("Contactado no segmented control usa h-11 min-w-11 (mobile 44x44)", () => {
      renderBar({ selectedCount: 3 })
      const btn = screen.getByRole("button", { name: /marcar como contactado/i })
      expect(btn.className).toMatch(/\bh-11\b/)
      expect(btn.className).toMatch(/\bmin-w-11\b/)
    })

    it("Em negociação no segmented control usa h-11 min-w-11 (mobile 44x44)", () => {
      renderBar({ selectedCount: 3 })
      const btn = screen.getByRole("button", { name: /em negociação/i })
      expect(btn.className).toMatch(/\bh-11\b/)
      expect(btn.className).toMatch(/\bmin-w-11\b/)
    })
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
    await waitFor(() => expect(terminalConfirmProps).not.toBeNull())
    await act(async () => {
      await terminalConfirmProps!.onConfirm({ closed_value_cents: 150000 })
    })
    await waitFor(() => expect(showSuccessMock).toHaveBeenCalled())
    expect(screen.queryByTestId("terminal-transition-confirm")).toBeNull()
  })

  it("desabilita o bar inteiro enquanto a ação terminal está pendente", async () => {
    bulkActionMock.mockImplementation(() => new Promise(() => {}))
    renderBar({ selectedCount: 1, submissionIds: ["s1"] })
    fireEvent.click(screen.getByRole("button", { name: /marcar como ganho/i }))
    await waitFor(() => expect(terminalConfirmProps).not.toBeNull())
    await act(async () => {
      void terminalConfirmProps!.onConfirm({ closed_value_cents: 150000 })
    })
    await waitFor(() => {
      const allButtons = screen.getAllByRole("button")
      expect(allButtons.length).toBeGreaterThan(1)
      allButtons.forEach((b) => expect(b).toBeDisabled())
    })
  })

  it("onCancel do TerminalTransitionConfirm fecha o confirm (setTerminalTarget null)", async () => {
    renderBar({ selectedCount: 1, submissionIds: ["s1"] })
    fireEvent.click(screen.getByRole("button", { name: /marcar como ganho/i }))
    await waitFor(() => expect(terminalConfirmProps).not.toBeNull())
    expect(screen.getByTestId("terminal-transition-confirm")).toBeInTheDocument()
    act(() => {
      terminalConfirmProps!.onCancel()
    })
    await waitFor(() => {
      expect(screen.queryByTestId("terminal-transition-confirm")).toBeNull()
    })
  })
})
