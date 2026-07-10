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

async function openMenuAndPick(
  user: ReturnType<typeof userEvent.setup>,
  menuitemName: RegExp | string,
) {
  await user.click(screen.getByRole("button", { name: /mudar status/i }))
  await user.click(await screen.findByRole("menuitem", { name: menuitemName }))
}

describe("LeadStatusTransitionController", () => {
  it("intermediate (contacted → negotiating) updates once with empty metadata", async () => {
    const user = userEvent.setup()
    renderController({ currentStatus: "contacted" })

    await openMenuAndPick(user, /mover para em negociação/i)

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

  it("won without plan opens confirm, collects value, then updates with closed_value_cents", async () => {
    const user = userEvent.setup()
    renderController({ currentStatus: "contacted", activePlanState: "none" })

    await openMenuAndPick(user, /mover para ganho/i)

    expect(
      await screen.findByRole("heading", { name: /marcar maria como ganho/i }),
    ).toBeInTheDocument()
    expect(screen.queryByText(/plano será arquivado/i)).not.toBeInTheDocument()

    await user.type(screen.getByLabelText(/valor fechado/i), "1500")
    await user.click(screen.getByRole("button", { name: /marcar como ganho/i }))

    await waitFor(() => {
      expect(mockUpdate).toHaveBeenCalledTimes(1)
    })
    const fd = formDataFromCall()
    expect(fd.get("toStatus")).toBe("won")
    expect(JSON.parse(String(fd.get("metadata")))).toEqual({
      closed_value_cents: 150000,
    })
    expect(fd.get("confirmArchive")).toBeNull()
  })

  it("won WITH plan → pick negotiating shows archive warning; single action with confirmArchive", async () => {
    const user = userEvent.setup()
    renderController({
      currentStatus: "won",
      activePlanState: "active",
    })

    await openMenuAndPick(user, /mover para em negociação/i)

    expect(await screen.findByText(/plano será arquivado/i)).toBeInTheDocument()
    expect(screen.queryByLabelText(/motivo da perda/i)).not.toBeInTheDocument()
    expect(screen.queryByLabelText(/valor fechado/i)).not.toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: /^confirmar$/i }))

    await waitFor(() => {
      expect(mockUpdate).toHaveBeenCalledTimes(1)
    })
    const fd = formDataFromCall()
    expect(fd.get("toStatus")).toBe("negotiating")
    expect(fd.get("metadata")).toBe("{}")
    expect(fd.get("confirmArchive")).toBe("1")
    expect(mockShowSuccess).toHaveBeenCalledWith(
      "Maria movido para Em negociação",
    )
  })

  it("won WITH plan → pick lost requires loss_reason and confirmArchive on single action", async () => {
    const user = userEvent.setup()
    renderController({
      currentStatus: "won",
      activePlanState: "active",
    })

    await openMenuAndPick(user, /mover para perdido/i)

    expect(await screen.findByText(/plano será arquivado/i)).toBeInTheDocument()
    const select = screen.getByRole("combobox", { name: /motivo da perda/i })
    await user.selectOptions(select, "price")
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

  it("unknown plan state does not pre-open archive confirm for intermediate leave-won", async () => {
    const user = userEvent.setup()
    renderController({
      currentStatus: "won",
      activePlanState: "unknown",
    })

    await openMenuAndPick(user, /mover para em negociação/i)

    await waitFor(() => {
      expect(mockUpdate).toHaveBeenCalledTimes(1)
    })
    expect(screen.queryByText(/plano será arquivado/i)).not.toBeInTheDocument()
    expect(formDataFromCall().get("confirmArchive")).toBeNull()
  })

  it("toast uses statusLabel (Ganho) not raw key", async () => {
    const user = userEvent.setup()
    renderController({ currentStatus: "contacted" })

    await openMenuAndPick(user, /mover para ganho/i)
    await user.type(screen.getByLabelText(/valor fechado/i), "100")
    await user.click(screen.getByRole("button", { name: /marcar como ganho/i }))

    await waitFor(() => {
      expect(mockShowSuccess).toHaveBeenCalled()
    })
    const message = mockShowSuccess.mock.calls[0]![0] as string
    expect(message).toContain("Ganho")
    expect(message).not.toMatch(/\bwon\b/)
  })

  it("busy: while update pending, cancel does not dismiss confirm", async () => {
    const user = userEvent.setup()
    let resolveUpdate!: (value: { ok: true; data: undefined }) => void
    mockUpdate.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveUpdate = resolve
        }),
    )

    renderController({ currentStatus: "contacted" })

    await openMenuAndPick(user, /mover para ganho/i)
    await user.type(screen.getByLabelText(/valor fechado/i), "100")
    await user.click(screen.getByRole("button", { name: /marcar como ganho/i }))

    const cancel = screen.getByRole("button", { name: /cancelar/i })
    expect(cancel).toBeDisabled()

    expect(
      screen.getByRole("heading", { name: /marcar maria como ganho/i }),
    ).toBeInTheDocument()

    await user.click(cancel)
    expect(
      screen.getByRole("heading", { name: /marcar maria como ganho/i }),
    ).toBeInTheDocument()

    resolveUpdate({ ok: true, data: undefined })
    await waitFor(() => {
      expect(mockShowSuccess).toHaveBeenCalled()
    })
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

    await openMenuAndPick(user, /mover para em negociação/i)
    await user.click(await screen.findByRole("button", { name: /^confirmar$/i }))

    await waitFor(() => {
      expect(mockShowError).toHaveBeenCalledWith(
        "Não foi possível arquivar o plano de pagamento.",
      )
    })
    expect(mockShowSuccess).not.toHaveBeenCalled()
  })
})
