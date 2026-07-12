// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"
import {
  ReceivablesHero,
  buildReceivablesHeroLabel,
} from "../receivables-hero"
import {
  buildReceivablesHeroContext,
  sumPendingCents,
} from "../receivables-hero-copy"
import type { ReceivableView } from "@/domains/payments/types"

afterEach(cleanup)

describe("buildReceivablesHeroContext", () => {
  it("returns period-agnostic empty copy when nothing pending and nothing overdue", () => {
    expect(buildReceivablesHeroContext(0, 0, 0)).toBe(
      "Nenhuma parcela prevista.",
    )
  })

  it("uses singular 'previsto' for one pending with no overdue", () => {
    expect(buildReceivablesHeroContext(1, 0, 0)).toBe(
      "1 previsto · nenhuma em atraso",
    )
  })

  it("uses plural 'previstos' with overdue amount", () => {
    expect(buildReceivablesHeroContext(3, 2, 25000)).toBe(
      `3 previstos · 2 em atraso (R$\xa0250,00)`,
    )
  })

  it("uses 'Nenhum previsto' when zero pending but overdue exists", () => {
    expect(buildReceivablesHeroContext(0, 2, 9900)).toBe(
      `Nenhum previsto · 2 em atraso (R$\xa099,00)`,
    )
  })

  it("omits overdue amount when no overdue rows", () => {
    expect(buildReceivablesHeroContext(5, 0, 0)).toBe(
      "5 previstos · nenhuma em atraso",
    )
  })
})

describe("buildReceivablesHeroLabel", () => {
  it("returns month-scoped label with month name", () => {
    expect(buildReceivablesHeroLabel("month", "julho")).toBe(
      "A receber este mês · julho",
    )
  })

  it("returns next30-scoped label without month name", () => {
    expect(buildReceivablesHeroLabel("next30", "julho")).toBe(
      "A receber nos próximos 30 dias",
    )
  })

  it("returns all-scoped label without month name", () => {
    expect(buildReceivablesHeroLabel("all", "julho")).toBe(
      "A receber (cronograma)",
    )
  })
})

describe("sumPendingCents", () => {
  function mk(
    amountCents: number,
    status: ReceivableView["effective_status"],
  ): ReceivableView {
    return {
      id: `i-${amountCents}`,
      payment_plan_id: "plan-1",
      position: 1,
      amount_cents: amountCents,
      paid_amount_cents: null,
      paid_at: null,
      paid_method: null,
      due_date: "2026-07-15",
      effective_status: status,
      status: "pending",
      notes: null,
      receipt_url: null,
      payment_plans: null,
    } as unknown as ReceivableView
  }

  it("sums only pending rows", () => {
    const rows = [
      mk(50_000, "pending"),
      mk(30_000, "pending"),
      mk(20_000, "overdue"),
      mk(10_000, "paid"),
    ]
    expect(sumPendingCents(rows)).toBe(80_000)
  })

  it("returns 0 when no pending rows", () => {
    const rows = [mk(20_000, "overdue"), mk(10_000, "paid")]
    expect(sumPendingCents(rows)).toBe(0)
  })
})

describe("<ReceivablesHero /> renders the period-appropriate label", () => {
  it("displays the month label", () => {
    render(
      <ReceivablesHero
        label={buildReceivablesHeroLabel("month", "julho")}
        value="R$ 500"
        context={<span>context</span>}
        supportingStats={[]}
      />,
    )
    expect(screen.getByText(/A receber este mês · julho/i)).toBeInTheDocument()
  })

  it("displays the next30 label", () => {
    render(
      <ReceivablesHero
        label={buildReceivablesHeroLabel("next30", "julho")}
        value="R$ 800"
        context={<span>context</span>}
        supportingStats={[]}
      />,
    )
    expect(
      screen.getByText(/A receber nos próximos 30 dias/i),
    ).toBeInTheDocument()
  })
})
