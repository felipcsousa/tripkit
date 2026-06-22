// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, cleanup, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"

const createManualLeadActionMock = vi.fn()

vi.mock("@/domains/leads/actions", () => ({
  createManualLeadAction: (...args: unknown[]) => createManualLeadActionMock(...args),
}))

vi.mock("@/hooks/use-media-query", () => ({
  useMediaQuery: vi.fn().mockReturnValue([false, true]),
}))

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

import { ManualLeadDrawer } from "../manual-lead-drawer"

describe("ManualLeadDrawer", () => {
  it("renders nothing when closed", () => {
    const { container } = render(
      <ManualLeadDrawer open={false} onOpenChange={vi.fn()} tripGroupId="tg-1" />
    )
    expect(container).toBeEmptyDOMElement()
  })

  it("renders step 1 with contact fields when open", () => {
    render(<ManualLeadDrawer open={true} onOpenChange={vi.fn()} tripGroupId="tg-1" />)
    expect(screen.getByLabelText(/nome completo/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/telefone/i)).toBeInTheDocument()
  })

  it("shows traveler match warning when action returns needs_confirmation", async () => {
    createManualLeadActionMock.mockResolvedValue({
      needs_confirmation: true,
      candidate: {
        id: "trav-1", full_name: "Maria Silva", email: "maria@x.com", phone: "11988881234", submission_count: 3, matched_by: "email",
      },
      all_matches: 1,
    })

    render(<ManualLeadDrawer open={true} onOpenChange={vi.fn()} tripGroupId="tg-1" />)
    await userEvent.type(screen.getByLabelText(/nome completo/i), "Maria Silva")
    await userEvent.type(screen.getByLabelText(/email/i), "maria@x.com")
    await userEvent.type(screen.getByLabelText(/telefone/i), "11988881234")
    await userEvent.click(screen.getByRole("button", { name: /criar lead/i }))

    expect(await screen.findByText(/encontramos um traveler/i)).toBeInTheDocument()
  })

  it("calls onOpenChange(false) after successful create", async () => {
    createManualLeadActionMock.mockResolvedValue({ ok: true })
    const onOpenChange = vi.fn()
    render(<ManualLeadDrawer open={true} onOpenChange={onOpenChange} tripGroupId="tg-1" />)
    await userEvent.type(screen.getByLabelText(/nome completo/i), "Maria Silva")
    await userEvent.type(screen.getByLabelText(/email/i), "maria@x.com")
    await userEvent.type(screen.getByLabelText(/telefone/i), "11988881234")
    await userEvent.click(screen.getByRole("button", { name: /criar lead/i }))

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
  })

  it("shows error message when action returns error result", async () => {
    createManualLeadActionMock.mockResolvedValue({ error: "Viagem não encontrada." })
    render(<ManualLeadDrawer open={true} onOpenChange={vi.fn()} tripGroupId="tg-1" />)
    await userEvent.type(screen.getByLabelText(/nome completo/i), "Maria Silva")
    await userEvent.type(screen.getByLabelText(/email/i), "maria@x.com")
    await userEvent.type(screen.getByLabelText(/telefone/i), "11988881234")
    await userEvent.click(screen.getByRole("button", { name: /criar lead/i }))

    expect(await screen.findByText(/viagem não encontrada/i)).toBeInTheDocument()
  })

  it("disables submit until name+email+phone are filled", () => {
    render(<ManualLeadDrawer open={true} onOpenChange={vi.fn()} tripGroupId="tg-1" />)
    expect(screen.getByRole("button", { name: /criar lead/i })).toBeDisabled()
  })

  it("increments party size when + clicked", async () => {
    render(<ManualLeadDrawer open={true} onOpenChange={vi.fn()} tripGroupId="tg-1" />)
    await userEvent.click(screen.getByRole("button", { name: /aumentar/i }))
    expect(screen.getByText("2")).toBeInTheDocument()
  })
})