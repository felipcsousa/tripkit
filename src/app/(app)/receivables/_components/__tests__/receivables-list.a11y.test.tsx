// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react"
import type { AnchorHTMLAttributes, ReactNode } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"
import type { ReceivableView } from "@/domains/payments/types"
import { ReceivablesList } from "../receivables-list"
import { ReceivablesToolbar } from "../receivables-toolbar"
import { WonWithoutPlanPanel } from "../won-without-plan-panel"

vi.mock("next/link", () => ({
  default: ({ children, href, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { children?: ReactNode }) => (
    <a href={href} {...rest}>{children}</a>
  ),
}))

vi.mock("../mark-as-paid-trigger", () => ({
  MarkAsPaidTrigger: () => <div data-testid="mark-as-paid-stub" />,
}))

afterEach(cleanup)

function receivable(): ReceivableView {
  return {
    id: "i-1",
    payment_plan_id: "plan-1",
    position: 1,
    amount_cents: 100_000,
    paid_amount_cents: null,
    paid_at: null,
    paid_method: null,
    due_date: "2026-07-10",
    effective_status: "pending",
    status: "pending",
    notes: null,
    receipt_url: null,
    payment_plans: {
      id: "plan-1",
      submission_id: "submission-1",
      total_cents: 100_000,
      currency: "BRL",
      payment_method: "pix",
      trip_groups: { id: "trip-1", name: "Jalapão" },
      travelers: { id: "traveler-1", full_name: "Ana Silva" },
    },
  }
}

describe("Receivables collection scope accessibility", () => {
  it("names the default queue and selected-period scope", () => {
    render(
      <ReceivablesList
        collection={[receivable()]}
        pendingWonLeads={[]}
        collectionLabel="Parcelas em atraso e vencimentos de julho."
      />,
    )
    expect(screen.getByRole("heading", { name: /cobrar agora/i })).toBeInTheDocument()
    expect(screen.getByText(/atraso e vencimentos de julho/i)).toBeInTheDocument()
  })

  it("labels the status and search controls as a filter group", () => {
    render(
      <ReceivablesToolbar
        query=""
        onQueryChange={() => {}}
        statusFilter="collection"
        onStatusFilterChange={() => {}}
        counts={{ collection: 1, pending: 1, overdue: 0, paid: 0 }}
      />,
    )
    expect(screen.getByRole("group", { name: "Filtros de recebíveis" })).toBeInTheDocument()
  })

  it("gives every no-plan CTA the traveler context", () => {
    render(
      <WonWithoutPlanPanel
        pendingLeads={[
          {
            id: "submission-1",
            trip_group_id: "trip-1",
            submitted_at: "2026-07-10T12:00:00.000Z",
            travelers: { full_name: "Ana Silva" },
            trip_groups: { name: "Jalapão" },
          },
        ]}
      />,
    )
    expect(
      screen.getByRole("button", { name: /criar plano para ana silva/i }),
    ).toBeInTheDocument()
  })
})
