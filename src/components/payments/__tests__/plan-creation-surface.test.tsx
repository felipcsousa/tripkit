// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"
import { PlanCreationSurface } from "../plan-creation-surface"

afterEach(cleanup)

vi.mock("@/components/payments/payment-plan-form", () => ({
  PaymentPlanForm: (props: {
    totalCents: number
    formId?: string
    onSubmit: (p: unknown) => void
    hideFooter?: boolean
  }) => (
    <form
      id={props.formId}
      onSubmit={(e) => {
        e.preventDefault()
        props.onSubmit({
          depositCents: 0,
          installmentCount: 1,
          firstDueDate: "2026-08-01",
          paymentMethod: "pix",
        })
      }}
    >
      <span data-testid="form-total">{props.totalCents}</span>
    </form>
  ),
}))

describe("PlanCreationSurface", () => {
  it("renders title, mono total in header, and mounts form", () => {
    render(
      <PlanCreationSurface
        open
        firstName="Maria"
        totalCents={150000}
        onOpenChange={vi.fn()}
        onSubmit={vi.fn()}
      />,
    )
    expect(
      screen.getByRole("heading", { name: /plano de cobrança · maria/i }),
    ).toBeInTheDocument()
    // Single header band: title + total together (no double hairline).
    const header = screen
      .getByRole("heading", { name: /plano de cobrança · maria/i })
      .closest("[data-slot='responsive-confirm-header']")
    expect(header).not.toBeNull()
    expect(header!.querySelector("[data-testid='plan-surface-total']")).not.toBeNull()
    expect(screen.getByTestId("plan-surface-total")).toHaveTextContent(
      /R\$\s*1\.500,00/,
    )
    expect(screen.getByTestId("form-total")).toHaveTextContent("150000")
  })

  it("forwards submit via form= and cancel via onOpenChange(false)", async () => {
    const onSubmit = vi.fn()
    const onOpenChange = vi.fn()
    const user = userEvent.setup()
    render(
      <PlanCreationSurface
        open
        firstName="Maria"
        totalCents={150000}
        onOpenChange={onOpenChange}
        onSubmit={onSubmit}
      />,
    )
    await user.click(screen.getByRole("button", { name: /^criar plano$/i }))
    expect(onSubmit).toHaveBeenCalled()
    await user.click(screen.getByRole("button", { name: /^cancelar$/i }))
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })
})
