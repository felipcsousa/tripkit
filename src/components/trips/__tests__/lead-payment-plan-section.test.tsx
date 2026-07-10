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

  it("renders Ganho sem plano InsightCallout with descriptive text when won without active plan", () => {
    render(
      <LeadPaymentPlanSection
        status="won"
        paymentPlanBundle={{ activePlan: null, archivedPlans: [] }}
      />
    )
    // InsightCallout renders label + headline as plain divs (not a Panel
    // heading role). Assert the terracota callout surface and copy.
    expect(screen.getByText("Atenção")).toBeInTheDocument()
    expect(screen.getByText(/ganho sem plano/i)).toBeInTheDocument()
    expect(
      screen.getByText(/crie o plano para acompanhar vencimentos e baixas/i)
    ).toBeInTheDocument()
    const aside = screen.getByText("Atenção").closest("aside")
    expect(aside).not.toBeNull()
    expect(aside!.className).toContain("bg-accent-terracota-soft")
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

describe("LeadPaymentPlanSection — create-later CTA", () => {
  it("renders a 'Criar plano' CTA when won, no active plan, and canCreatePlan is true", () => {
    render(
      <LeadPaymentPlanSection
        status="won"
        paymentPlanBundle={{ activePlan: null, archivedPlans: [] }}
        canCreatePlan
        totalCents={500_000}
        onCreatePlan={vi.fn()}
      />
    )
    const cta = screen.getByTestId("lead-payment-plan-cta-create")
    expect(cta).toBeInTheDocument()
    expect(cta).toHaveTextContent(/criar plano/i)
    // helper text is still present alongside the CTA (no copy removed)
    expect(
      screen.getByText(/crie o plano para acompanhar vencimentos e baixas/i)
    ).toBeInTheDocument()
  })

  it("swaps the panel body for the PaymentPlanForm when the CTA is clicked", async () => {
    const user = userEvent.setup()
    render(
      <LeadPaymentPlanSection
        status="won"
        paymentPlanBundle={{ activePlan: null, archivedPlans: [] }}
        canCreatePlan
        totalCents={500_000}
        onCreatePlan={vi.fn()}
      />
    )
    await user.click(screen.getByTestId("lead-payment-plan-cta-create"))
    // The shared form mounts (installment preview is a stable form marker)
    expect(screen.getByTestId("installment-preview")).toBeInTheDocument()
    // The CTA is gone once the form is shown
    expect(
      screen.queryByTestId("lead-payment-plan-cta-create")
    ).not.toBeInTheDocument()
  })

  it("calls onCreatePlan with the form payload on submit", async () => {
    const onCreatePlan = vi.fn()
    const user = userEvent.setup()
    render(
      <LeadPaymentPlanSection
        status="won"
        paymentPlanBundle={{ activePlan: null, archivedPlans: [] }}
        canCreatePlan
        totalCents={500_000}
        onCreatePlan={onCreatePlan}
      />
    )
    await user.click(screen.getByTestId("lead-payment-plan-cta-create"))
    // Submit the form with its default field values.
    await user.click(screen.getByRole("button", { name: /^criar plano$/i }))
    await waitFor(() => expect(onCreatePlan).toHaveBeenCalledTimes(1))
    const payload = onCreatePlan.mock.calls[0]![0]
    expect(payload).toMatchObject({
      depositCents: expect.any(Number),
      installmentCount: expect.any(Number),
      firstDueDate: expect.any(String),
      paymentMethod: expect.any(String),
    })
  })

  it("returns to the default helper body when the form is cancelled", async () => {
    const user = userEvent.setup()
    render(
      <LeadPaymentPlanSection
        status="won"
        paymentPlanBundle={{ activePlan: null, archivedPlans: [] }}
        canCreatePlan
        totalCents={500_000}
        onCreatePlan={vi.fn()}
      />
    )
    await user.click(screen.getByTestId("lead-payment-plan-cta-create"))
    expect(screen.getByTestId("installment-preview")).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: /cancelar/i }))
    expect(
      screen.queryByTestId("installment-preview")
    ).not.toBeInTheDocument()
    expect(
      screen.getByText(/crie o plano para acompanhar vencimentos e baixas/i)
    ).toBeInTheDocument()
    expect(
      screen.getByTestId("lead-payment-plan-cta-create")
    ).toBeInTheDocument()
  })

  it("hides the CTA when canCreatePlan is false", () => {
    render(
      <LeadPaymentPlanSection
        status="won"
        paymentPlanBundle={{ activePlan: null, archivedPlans: [] }}
        canCreatePlan={false}
        totalCents={500_000}
        onCreatePlan={vi.fn()}
      />
    )
    expect(
      screen.queryByTestId("lead-payment-plan-cta-create")
    ).not.toBeInTheDocument()
    // The default helper body still renders.
    expect(
      screen.getByText(/crie o plano para acompanhar vencimentos e baixas/i)
    ).toBeInTheDocument()
  })

  it("hides the CTA by default (no canCreatePlan prop) to preserve existing callers", () => {
    render(
      <LeadPaymentPlanSection
        status="won"
        paymentPlanBundle={{ activePlan: null, archivedPlans: [] }}
      />
    )
    expect(
      screen.queryByTestId("lead-payment-plan-cta-create")
    ).not.toBeInTheDocument()
  })
})

describe("LeadPaymentPlanSection — mono rule (docs/design.md §3)", () => {
  it("wraps every summary-chip value (Contratado, Recebido, Saldo) in font-mono tabular-nums", () => {
    render(
      <LeadPaymentPlanSection
        status="won"
        paymentPlanBundle={{ activePlan: makePlan(), archivedPlans: [] }}
      />,
    )
    // Each chip value is the bold paragraph under a muted label.
    // "R$ 2.000,00" is also rendered by the paid installment row, so
    // we use getAllByText and assert every match is mono-wrapped.
    const allMatches = [
      ...screen.getAllByText("R$ 5.000,00"),
      ...screen.getAllByText("R$ 2.000,00"),
      ...screen.getAllByText("R$ 3.000,00"),
    ]
    expect(allMatches.length).toBeGreaterThanOrEqual(3)
    for (const value of allMatches) {
      const wrapper = value.closest("p")
      expect(wrapper).not.toBeNull()
      expect(wrapper!.className).toContain("font-mono")
      expect(wrapper!.className).toContain("tabular-nums")
    }
  })

  it("wraps the installment amount in a font-mono tabular-nums element", () => {
    render(
      <LeadPaymentPlanSection
        status="won"
        paymentPlanBundle={{ activePlan: makePlan(), archivedPlans: [] }}
      />,
    )
    // "R$ 2.000,00" appears in both the Recebido chip and the paid
    // installment row. Assert ALL matches are mono-wrapped — that's
    // the contract the design rule cares about, regardless of how
    // many rows happen to display the same number.
    const matches = screen.getAllByText("R$ 2.000,00")
    expect(matches.length).toBeGreaterThan(0)
    for (const amount of matches) {
      const wrapper = amount.closest("p")
      expect(wrapper).not.toBeNull()
      expect(wrapper!.className).toContain("font-mono")
      expect(wrapper!.className).toContain("tabular-nums")
    }
  })

  it("wraps the installment due date in a font-mono tabular-nums element", () => {
    render(
      <LeadPaymentPlanSection
        status="won"
        paymentPlanBundle={{ activePlan: makePlan(), archivedPlans: [] }}
      />,
    )
    // All visible due dates should be mono-wrapped
    const matches = screen.getAllByText("02 jul")
    expect(matches.length).toBeGreaterThan(0)
    for (const dueDate of matches) {
      const wrapper = dueDate.closest("p")
      expect(wrapper).not.toBeNull()
      expect(wrapper!.className).toContain("font-mono")
      expect(wrapper!.className).toContain("tabular-nums")
    }
  })

  it("wraps the installment position number in a font-mono tabular-nums element", () => {
    render(
      <LeadPaymentPlanSection
        status="won"
        paymentPlanBundle={{ activePlan: makePlan(), archivedPlans: [] }}
      />,
    )
    const position = screen.getByText("01")
    expect(position.className).toContain("font-mono")
    expect(position.className).toContain("tabular-nums")
  })

  it("wraps the archived plan total in a font-mono tabular-nums element", () => {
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
      />,
    )
    const total = screen.getByText(/3\.000,00/)
    const wrapper = total.closest("[class*='font-mono']")
    expect(wrapper).not.toBeNull()
    expect(wrapper!.className).toContain("tabular-nums")
  })
})
