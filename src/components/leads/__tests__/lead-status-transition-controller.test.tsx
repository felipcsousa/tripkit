// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import type { ComponentProps } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { updateSubmissionStatusAction } from "@/domains/leads/actions"
import { showError, showSuccess } from "@/lib/feedback"
import { LeadStatusTransitionController } from "../lead-status-transition-controller"

vi.mock("@/domains/leads/actions", () => ({
  updateSubmissionStatusAction: vi.fn(),
}))

vi.mock("@/lib/feedback", () => ({
  showError: vi.fn(),
  showSuccess: vi.fn(),
}))

const mockUpdate = vi.mocked(updateSubmissionStatusAction)
const mockShowSuccess = vi.mocked(showSuccess)
const mockShowError = vi.mocked(showError)

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

beforeEach(() => {
  mockUpdate.mockResolvedValue({ ok: true, data: undefined })
})

function formDataFromCall(callIndex = 0): FormData {
  const args = mockUpdate.mock.calls[callIndex]
  expect(args).toBeDefined()
  return args![1] as FormData
}

function renderController(
  overrides: Partial<ComponentProps<typeof LeadStatusTransitionController>> = {},
) {
  return render(
    <LeadStatusTransitionController
      submissionId="sub-1"
      travelerFirstName="Maria"
      currentStatus="contacted"
      activePlanState="none"
      triggerClassName="trigger"
      triggerAriaLabel="Mudar status"
      triggerContent="Mudar status"
      {...overrides}
    />,
  )
}

async function openMachineAndPick(
  user: ReturnType<typeof userEvent.setup>,
  stageLabel: RegExp | string,
) {
  await user.click(screen.getByRole("button", { name: /mudar status/i }))
  // Dedicated surface — stage list, not a dropdown menu
  expect(
    await screen.findByRole("heading", { name: /mudar status de maria/i }),
  ).toBeInTheDocument()
  await user.click(await screen.findByRole("button", { name: stageLabel }))
}

describe("LeadStatusTransitionController — option C dedicated surface", () => {
  it("opens a stage picker surface (not a nested dropdown) from the trigger", async () => {
    const user = userEvent.setup()
    renderController()

    await user.click(screen.getByRole("button", { name: /mudar status/i }))

    expect(
      await screen.findByRole("heading", { name: /mudar status de maria/i }),
    ).toBeInTheDocument()
    expect(screen.getByText(/agora: contactado/i)).toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: /mover para em negociação/i }),
    ).toBeInTheDocument()
    expect(screen.queryByRole("menuitem")).not.toBeInTheDocument()
  })

  it("intermediate (contacted → negotiating) updates once with empty metadata", async () => {
    const user = userEvent.setup()
    renderController({ currentStatus: "contacted" })

    await openMachineAndPick(user, /mover para em negociação/i)

    await waitFor(() => {
      expect(mockUpdate).toHaveBeenCalledTimes(1)
    })
    const fd = formDataFromCall()
    expect(fd.get("toStatus")).toBe("negotiating")
    expect(fd.get("metadata")).toBe("{}")
    expect(fd.get("confirmArchive")).toBeNull()
    expect(mockShowSuccess).toHaveBeenCalledWith(
      "Maria movido para Em negociação",
    )
  })

  it("won without plan advances to confirm on the machine then submits closed_value_cents", async () => {
    const user = userEvent.setup()
    renderController({ currentStatus: "contacted", activePlanState: "none" })

    await openMachineAndPick(user, /mover para ganho/i)

    expect(
      await screen.findByRole("heading", { name: /marcar maria como ganho/i }),
    ).toBeInTheDocument()
    // Picker is replaced — not stacked
    expect(
      screen.queryByRole("heading", { name: /mudar status de maria/i }),
    ).not.toBeInTheDocument()

    await user.type(screen.getByLabelText(/valor fechado/i), "1500")
    await user.click(screen.getByRole("button", { name: /marcar como ganho/i }))

    await waitFor(() => {
      expect(mockUpdate).toHaveBeenCalledTimes(1)
    })
    expect(JSON.parse(String(formDataFromCall().get("metadata")))).toEqual({
      closed_value_cents: 150000,
    })
  })

  it("won WITH plan → pick negotiating shows archive step with confirmArchive", async () => {
    const user = userEvent.setup()
    renderController({
      currentStatus: "won",
      activePlanState: "active",
    })

    await openMachineAndPick(user, /mover para em negociação/i)

    expect(await screen.findByText(/plano será arquivado/i)).toBeInTheDocument()
    expect(screen.queryByLabelText(/motivo da perda/i)).not.toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: /^confirmar$/i }))

    await waitFor(() => {
      expect(mockUpdate).toHaveBeenCalledTimes(1)
    })
    expect(formDataFromCall().get("confirmArchive")).toBe("1")
    expect(formDataFromCall().get("toStatus")).toBe("negotiating")
  })

  it("won WITH plan → pick lost requires loss_reason on confirm step", async () => {
    const user = userEvent.setup()
    renderController({
      currentStatus: "won",
      activePlanState: "active",
    })

    await openMachineAndPick(user, /mover para perdido/i)

    expect(await screen.findByText(/plano será arquivado/i)).toBeInTheDocument()
    await user.click(screen.getByRole("radio", { name: /preço/i }))
    await user.click(screen.getByRole("button", { name: /marcar como perdido/i }))

    await waitFor(() => {
      expect(mockUpdate).toHaveBeenCalledTimes(1)
    })
    const fd = formDataFromCall()
    expect(fd.get("toStatus")).toBe("lost")
    expect(JSON.parse(String(fd.get("metadata")))).toEqual({
      loss_reason: "price",
    })
    expect(fd.get("confirmArchive")).toBe("1")
  })

  it("unknown plan state does not open archive confirm for intermediate leave-won", async () => {
    const user = userEvent.setup()
    renderController({
      currentStatus: "won",
      activePlanState: "unknown",
    })

    await openMachineAndPick(user, /mover para em negociação/i)

    await waitFor(() => {
      expect(mockUpdate).toHaveBeenCalledTimes(1)
    })
    expect(screen.queryByText(/plano será arquivado/i)).not.toBeInTheDocument()
    expect(formDataFromCall().get("confirmArchive")).toBeNull()
  })

  it("toast uses statusLabel not raw key", async () => {
    const user = userEvent.setup()
    renderController({ currentStatus: "contacted" })

    await openMachineAndPick(user, /mover para ganho/i)
    await user.type(screen.getByLabelText(/valor fechado/i), "100")
    await user.click(screen.getByRole("button", { name: /marcar como ganho/i }))

    await waitFor(() => {
      expect(mockShowSuccess).toHaveBeenCalled()
    })
    const message = mockShowSuccess.mock.calls[0]![0] as string
    expect(message).toContain("Ganho")
    expect(message).not.toMatch(/\bwon\b/)
  })

  it("server archive failure surfaces error without success toast", async () => {
    const user = userEvent.setup()
    mockUpdate.mockResolvedValue({
      ok: false,
      error: "Não foi possível arquivar o plano de pagamento.",
    })
    renderController({
      currentStatus: "won",
      activePlanState: "active",
    })

    await openMachineAndPick(user, /mover para em negociação/i)
    await user.click(await screen.findByRole("button", { name: /^confirmar$/i }))

    await waitFor(() => {
      expect(mockShowError).toHaveBeenCalledWith(
        "Não foi possível arquivar o plano de pagamento.",
      )
    })
    expect(mockShowSuccess).not.toHaveBeenCalled()
  })

  it("cancel on picker closes the machine without submitting", async () => {
    const user = userEvent.setup()
    renderController()

    await user.click(screen.getByRole("button", { name: /mudar status/i }))
    await user.click(await screen.findByRole("button", { name: /^cancelar$/i }))

    expect(
      screen.queryByRole("heading", { name: /mudar status de maria/i }),
    ).not.toBeInTheDocument()
    expect(mockUpdate).not.toHaveBeenCalled()
  })

  it("busy: while update pending, cancel does not dismiss terminal confirm", async () => {
    const user = userEvent.setup()
    let resolveUpdate!: (value: { ok: true; data: undefined }) => void
    mockUpdate.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveUpdate = resolve
        }),
    )
    renderController({ currentStatus: "contacted", activePlanState: "none" })

    await openMachineAndPick(user, /mover para ganho/i)
    expect(
      await screen.findByRole("heading", { name: /marcar maria como ganho/i }),
    ).toBeInTheDocument()

    await user.type(screen.getByLabelText(/valor fechado/i), "1500")
    await user.click(screen.getByRole("button", { name: /marcar como ganho/i }))

    await waitFor(() => {
      expect(mockUpdate).toHaveBeenCalledTimes(1)
    })

    const cancel = screen.getByRole("button", { name: /^cancelar$/i })
    expect(cancel).toBeDisabled()
    await user.click(cancel)

    expect(
      screen.getByRole("heading", { name: /marcar maria como ganho/i }),
    ).toBeInTheDocument()
    expect(mockShowSuccess).not.toHaveBeenCalled()

    resolveUpdate({ ok: true, data: undefined })
    await waitFor(() => {
      expect(mockShowSuccess).toHaveBeenCalled()
    })
  })

  it("won with offerPostWonPlan opens post_won without status toast; Criar plano calls onRequestCreatePlan", async () => {
    const user = userEvent.setup()
    const onRequestCreatePlan = vi.fn()
    const onComplete = vi.fn()
    renderController({
      currentStatus: "contacted",
      offerPostWonPlan: true,
      canCreatePlan: true,
      onRequestCreatePlan,
      onComplete,
    })

    await openMachineAndPick(user, /mover para ganho/i)
    await user.type(screen.getByLabelText(/valor fechado/i), "1500")
    await user.click(screen.getByRole("button", { name: /marcar como ganho/i }))

    expect(
      await screen.findByRole("heading", { name: /maria marcado como ganho/i }),
    ).toBeInTheDocument()
    expect(mockShowSuccess).not.toHaveBeenCalled()
    expect(onComplete).not.toHaveBeenCalled()

    await user.click(screen.getByRole("button", { name: /criar plano/i }))

    expect(onRequestCreatePlan).toHaveBeenCalledWith({ closedCents: 150000 })
    expect(mockShowSuccess).not.toHaveBeenCalled()
    expect(onComplete).not.toHaveBeenCalled()
    expect(
      screen.queryByRole("heading", { name: /maria marcado como ganho/i }),
    ).not.toBeInTheDocument()
  })

  it("post_won Depois shows status toast and onComplete", async () => {
    const user = userEvent.setup()
    const onComplete = vi.fn()
    renderController({
      currentStatus: "contacted",
      offerPostWonPlan: true,
      canCreatePlan: true,
      onComplete,
    })

    await openMachineAndPick(user, /mover para ganho/i)
    await user.type(screen.getByLabelText(/valor fechado/i), "1500")
    await user.click(screen.getByRole("button", { name: /marcar como ganho/i }))

    expect(
      await screen.findByRole("heading", { name: /maria marcado como ganho/i }),
    ).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: /^depois$/i }))

    await waitFor(() => {
      expect(mockShowSuccess).toHaveBeenCalledWith("Maria movido para Ganho")
    })
    expect(onComplete).toHaveBeenCalledTimes(1)
    expect(
      screen.queryByRole("heading", { name: /maria marcado como ganho/i }),
    ).not.toBeInTheDocument()
  })

  it("won without offerPostWonPlan keeps toast+complete (list row default)", async () => {
    const user = userEvent.setup()
    const onComplete = vi.fn()
    renderController({
      currentStatus: "contacted",
      onComplete,
    })

    await openMachineAndPick(user, /mover para ganho/i)
    await user.type(screen.getByLabelText(/valor fechado/i), "100")
    await user.click(screen.getByRole("button", { name: /marcar como ganho/i }))

    await waitFor(() => {
      expect(mockShowSuccess).toHaveBeenCalledWith("Maria movido para Ganho")
    })
    expect(onComplete).toHaveBeenCalledTimes(1)
    expect(
      screen.queryByRole("heading", { name: /maria marcado como ganho/i }),
    ).not.toBeInTheDocument()
  })
})
