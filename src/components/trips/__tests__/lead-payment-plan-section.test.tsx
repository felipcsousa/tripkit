// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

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

afterEach(cleanup)

beforeEach(() => payInstallmentMock.mockReset())

function isInOpenDisclosure(node: HTMLElement): boolean {
  const details = node.closest("details")
  return !details || details.hasAttribute("open")
}

function makePlan(
  overrides: Partial<PaymentPlanWithInstallments> = {},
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
      <LeadPaymentPlanSection status="new" paymentPlanBundle={null} />,
    )
    expect(container).toBeEmptyDOMElement()
  })

  it("shows balance and progress instead of three summary chips", () => {
    render(
      <LeadPaymentPlanSection
        status="won"
        paymentPlanBundle={{ activePlan: makePlan(), archivedPlans: [] }}
      />,
    )
    expect(screen.getByText("Saldo a receber")).toBeInTheDocument()
    expect(screen.getByText(/1 de 3 parcelas recebidas/i)).toBeInTheDocument()
    expect(screen.queryByText("Contratado")).not.toBeInTheDocument()
    expect(screen.queryByText("Recebido")).not.toBeInTheDocument()
  })

  it("exposes only the highest-priority installment before the schedule is opened", () => {
    render(
      <LeadPaymentPlanSection
        status="won"
        paymentPlanBundle={{
          activePlan: makePlan({
            payment_installments: [
              {
                id: "overdue",
                position: 1,
                due_date: "2026-07-01",
                amount_cents: 150_000,
                status: "pending",
                paid_at: null,
                paid_amount_cents: null,
                paid_method: null,
              },
              {
                id: "future",
                position: 2,
                due_date: "2026-08-01",
                amount_cents: 200_000,
                status: "pending",
                paid_at: null,
                paid_amount_cents: null,
                paid_method: null,
              },
            ],
          }),
          archivedPlans: [],
        }}
      />,
    )
    expect(screen.getByText(/próxima cobrança/i)).toBeInTheDocument()
    expect(screen.getAllByText("R$ 1.500,00").some(isInOpenDisclosure)).toBe(true)
    expect(screen.getAllByText("R$ 2.000,00").every((node) => !isInOpenDisclosure(node))).toBe(true)
    expect(screen.getByText("Em atraso")).toBeInTheDocument()
  })

  it("reveals pending schedule rows and keeps paid history collapsed", async () => {
    const user = userEvent.setup()
    render(
      <LeadPaymentPlanSection
        status="won"
        paymentPlanBundle={{ activePlan: makePlan(), archivedPlans: [] }}
      />,
    )
    const schedule = screen.getByText(/ver cronograma/i)
    expect(schedule.closest("details")).not.toHaveAttribute("open")
    await user.click(schedule)
    expect(schedule.closest("details")).toHaveAttribute("open")
    expect(screen.getByText(/histórico \(1\)/i)).toBeInTheDocument()
    expect(screen.getAllByText("R$ 2.000,00").every((node) => !isInOpenDisclosure(node))).toBe(true)

    await user.click(screen.getByText(/histórico \(1\)/i))
    expect(screen.getAllByText("R$ 2.000,00").some(isInOpenDisclosure)).toBe(true)
  })

  it("opens shared confirmation instead of recording on the drawer CTA", async () => {
    const user = userEvent.setup()
    payInstallmentMock.mockResolvedValue({ ok: true, data: { installmentId: "i-2" } })
    render(
      <LeadPaymentPlanSection
        status="won"
        paymentPlanBundle={{ activePlan: makePlan(), archivedPlans: [] }}
        travelerName="Ana Silva"
        tripName="Lençóis Maranhenses"
      />,
    )
    await user.click(screen.getByRole("button", { name: /registrar pagamento/i }))
    expect(payInstallmentMock).not.toHaveBeenCalled()
    expect(screen.getByRole("button", { name: /confirmar pagamento/i })).toBeInTheDocument()
  })

  it("renders the status label for paid, pending, and canceled installments", async () => {
    const user = userEvent.setup()
    render(
      <LeadPaymentPlanSection
        status="won"
        paymentPlanBundle={{
          activePlan: makePlan({
            payment_installments: [
              {
                id: "paid",
                position: 1,
                due_date: "2026-07-02",
                amount_cents: 100_000,
                status: "paid",
                paid_at: "2026-07-02T10:00:00Z",
                paid_amount_cents: 100_000,
                paid_method: "pix",
              },
              {
                id: "pending",
                position: 2,
                due_date: "2026-08-02",
                amount_cents: 100_000,
                status: "pending",
                paid_at: null,
                paid_amount_cents: null,
                paid_method: null,
              },
              {
                id: "canceled",
                position: 3,
                due_date: "2026-09-02",
                amount_cents: 100_000,
                status: "canceled",
                paid_at: null,
                paid_amount_cents: null,
                paid_method: null,
              },
            ],
          }),
          archivedPlans: [],
        }}
      />,
    )
    await user.click(screen.getByText(/ver cronograma/i))
    await user.click(screen.getByText(/histórico \(2\)/i))
    expect(screen.getByText("Pago")).toBeInTheDocument()
    expect(screen.getByText("Pendente")).toBeInTheDocument()
    expect(screen.getByText("Cancelado")).toBeInTheDocument()
  })

  it("shows a settled plan without a payment CTA and keeps its history available", async () => {
    const user = userEvent.setup()
    render(
      <LeadPaymentPlanSection
        status="won"
        paymentPlanBundle={{
          activePlan: makePlan({
            payment_installments: [
              {
                id: "paid",
                position: 1,
                due_date: "2026-07-02",
                amount_cents: 500_000,
                status: "paid",
                paid_at: "2026-07-02T10:00:00Z",
                paid_amount_cents: 500_000,
                paid_method: "pix",
              },
            ],
          }),
          archivedPlans: [],
        }}
      />,
    )
    expect(screen.getByText("Plano quitado")).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: /registrar pagamento/i })).not.toBeInTheDocument()
    await user.click(screen.getByText(/ver cronograma/i))
    expect(screen.getByText(/histórico \(1\)/i)).toBeInTheDocument()
  })
})

describe("LeadPaymentPlanSection — no-plan CTA", () => {
  it("includes the traveler in the create-plan accessible name", () => {
    render(
      <LeadPaymentPlanSection
        status="won"
        paymentPlanBundle={{ activePlan: null, archivedPlans: [] }}
        canCreatePlan
        travelerName="Ana Silva"
        totalCents={500_000}
        onRequestCreatePlan={vi.fn()}
      />,
    )
    expect(
      screen.getByRole("button", { name: /criar plano para ana silva/i }),
    ).toBeInTheDocument()
  })

  it("falls back to 'Criar plano' when travelerName is empty", () => {
    render(
      <LeadPaymentPlanSection
        status="won"
        paymentPlanBundle={{ activePlan: null, archivedPlans: [] }}
        canCreatePlan
        travelerName=""
        totalCents={500_000}
        onRequestCreatePlan={vi.fn()}
      />,
    )
    const cta = screen.getByTestId("lead-payment-plan-cta-create")
    expect(cta).toHaveAttribute("aria-label", "Criar plano")
    expect(cta).not.toHaveAttribute("aria-label", "Criar plano para ")
  })
})
