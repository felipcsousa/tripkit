// @vitest-environment jsdom
import { render, screen, cleanup, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, it, expect, vi, afterEach } from "vitest"

const payInstallmentMock = vi.fn()

vi.mock("@/domains/payments/actions", () => ({
  payInstallment: (...args: unknown[]) => payInstallmentMock(...args),
}))

vi.mock("@/lib/feedback", () => ({
  showError: vi.fn(),
  showSuccess: vi.fn(),
}))

import { LeadPaymentPlanSection } from "../lead-payment-plan-section"
import type { PaymentPlanWithInstallments } from "@/domains/payments"

afterEach(() => cleanup())

function makePlan(
  overrides: Partial<PaymentPlanWithInstallments> = {}
): PaymentPlanWithInstallments {
  return {
    id: "pp-1",
    submission_id: "s-1",
    total_cents: 500_000,
    currency: "BRL",
    deposit_cents: 0,
    installment_count: 3,
    first_due_date: "2026-07-02",
    payment_method: "pix",
    notes: null,
    archived_at: null,
    created_at: "2026-07-01T00:00:00Z",
    payment_installments: [
      {
        id: "i-1",
        position: 1,
        due_date: "2026-07-02",
        amount_cents: 200_000,
        status: "paid",
        paid_at: "2026-07-02T10:00:00Z",
        paid_amount_cents: 200_000,
        paid_method: "pix",
      },
      {
        id: "i-2",
        position: 2,
        due_date: "2026-08-02",
        amount_cents: 150_000,
        status: "pending",
        paid_at: null,
        paid_amount_cents: null,
        paid_method: null,
      },
      {
        id: "i-3",
        position: 3,
        due_date: "2026-09-02",
        amount_cents: 150_000,
        status: "pending",
        paid_at: null,
        paid_amount_cents: null,
        paid_method: null,
      },
    ],
    ...overrides,
  }
}

describe("LeadPaymentPlanSection", () => {
  it("renders nothing for a non-revenue status", () => {
    const { container } = render(
      <LeadPaymentPlanSection status="new" paymentPlanBundle={null} />
    )
    expect(container).toBeEmptyDOMElement()
  })

  it("renders the Plano de pagamento panel with contracted, received, and balance labels", () => {
    render(
      <LeadPaymentPlanSection
        status="won"
        paymentPlanBundle={{ activePlan: makePlan(), archivedPlans: [] }}
      />
    )
    expect(
      screen.getByRole("heading", { name: /plano de pagamento/i })
    ).toBeInTheDocument()
    expect(screen.getByText("Contratado")).toBeInTheDocument()
    expect(screen.getByText("Recebido")).toBeInTheDocument()
    expect(screen.getByText("Saldo")).toBeInTheDocument()
  })

  it("renders installment rows with status badges and enabled Registrar buttons for pending ones (M11 live)", () => {
    render(
      <LeadPaymentPlanSection
        status="won"
        paymentPlanBundle={{ activePlan: makePlan(), archivedPlans: [] }}
      />
    )
    expect(screen.getByText("Pago")).toBeInTheDocument()
    expect(screen.getAllByText("Pendente")).toHaveLength(2)
    const registrarButtons = screen.getAllByRole("button", { name: /registrar/i })
    expect(registrarButtons).toHaveLength(2)
    // M11: the Registrar button is now live (calls payInstallment)
    // instead of a dead `disabled` affordance. Each pending row has
    // its own clickable button.
    registrarButtons.forEach((b) => expect(b).not.toBeDisabled())
  })

  it("calls payInstallment with the row id and the parent plan's payment_method when Registrar is clicked", async () => {
    payInstallmentMock.mockResolvedValue({ ok: true, data: { installmentId: "i-2" } })
    const user = userEvent.setup()
    render(
      <LeadPaymentPlanSection
        status="won"
        paymentPlanBundle={{ activePlan: makePlan(), archivedPlans: [] }}
        onRefresh={vi.fn()}
      />
    )
    const buttons = screen.getAllByRole("button", { name: /registrar/i })
    await user.click(buttons[0]!)
    await waitFor(() => expect(payInstallmentMock).toHaveBeenCalled())
    expect(payInstallmentMock).toHaveBeenCalledWith({
      installmentId: "i-2",
      paidMethod: "pix",
    })
  })

  it("invokes the parent's onRefresh callback after a successful registration", async () => {
    payInstallmentMock.mockResolvedValue({ ok: true, data: { installmentId: "i-2" } })
    const onRefresh = vi.fn()
    const user = userEvent.setup()
    render(
      <LeadPaymentPlanSection
        status="won"
        paymentPlanBundle={{ activePlan: makePlan(), archivedPlans: [] }}
        onRefresh={onRefresh}
      />
    )
    const buttons = screen.getAllByRole("button", { name: /registrar/i })
    await user.click(buttons[0]!)
    await waitFor(() => expect(onRefresh).toHaveBeenCalled())
  })

  it("does NOT invoke onRefresh when the server returns an action error", async () => {
    payInstallmentMock.mockResolvedValue({ ok: false, error: "boom" })
    const onRefresh = vi.fn()
    const user = userEvent.setup()
    render(
      <LeadPaymentPlanSection
        status="won"
        paymentPlanBundle={{ activePlan: makePlan(), archivedPlans: [] }}
        onRefresh={onRefresh}
      />
    )
    const buttons = screen.getAllByRole("button", { name: /registrar/i })
    await user.click(buttons[0]!)
    // Give the promise microtask a chance to settle, then assert
    // onRefresh was NOT called (the row stays pending so the user
    // can retry or take a different action).
    await waitFor(() => expect(payInstallmentMock).toHaveBeenCalled())
    // Tiny wait window so the .then() chain runs
    await new Promise((r) => setTimeout(r, 0))
    expect(onRefresh).not.toHaveBeenCalled()
  })

  it("surfaces a localized error via showError and does NOT refresh when payInstallment throws", async () => {
    // Network reset / RPC panic / unexpected runtime fault: the
    // action layer's `isActionError` path returns `{ ok: false, error }`
    // but the action itself can also THROW. The component's try/catch
    // must surface a generic localized toast and skip onRefresh.
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {})
    payInstallmentMock.mockRejectedValueOnce(new Error("network reset"))
    const onRefresh = vi.fn()
    const user = userEvent.setup()
    render(
      <LeadPaymentPlanSection
        status="won"
        paymentPlanBundle={{ activePlan: makePlan(), archivedPlans: [] }}
        onRefresh={onRefresh}
      />
    )
    const buttons = screen.getAllByRole("button", { name: /registrar/i })
    await user.click(buttons[0]!)
    await waitFor(() => expect(payInstallmentMock).toHaveBeenCalled())
    await new Promise((r) => setTimeout(r, 0))
    expect(onRefresh).not.toHaveBeenCalled()
    const feedback = await import("@/lib/feedback")
    expect(feedback.showError).toHaveBeenCalledWith(
      "Não foi possível registrar o pagamento.",
    )
    consoleSpy.mockRestore()
  })

  it("renders Ganho sem plano panel with descriptive text when won without active plan", () => {
    render(
      <LeadPaymentPlanSection
        status="won"
        paymentPlanBundle={{ activePlan: null, archivedPlans: [] }}
      />
    )
    expect(
      screen.getByRole("heading", { name: /ganho sem plano/i })
    ).toBeInTheDocument()
    expect(
      screen.getByText(/crie o plano para acompanhar vencimentos e baixas/i)
    ).toBeInTheDocument()
  })

  it("renders archived plans section with count, date, and total", () => {
    const archived = makePlan({
      id: "pp-old",
      total_cents: 300_000,
      archived_at: "2026-06-01T00:00:00Z",
      payment_installments: [],
    })
    render(
      <LeadPaymentPlanSection
        status="won"
        paymentPlanBundle={{ activePlan: null, archivedPlans: [archived] }}
      />
    )
    expect(screen.getByText(/planos arquivados\s*\(1\)/i)).toBeInTheDocument()
    expect(screen.getByText(/3\.000,00/)).toBeInTheDocument()
    expect(screen.getByText(/jun/i)).toBeInTheDocument()
  })
})
