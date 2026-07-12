// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from "vitest"
import { render, screen, fireEvent, cleanup } from "@testing-library/react"
import type { ReceivableView } from "@/domains/payments/types"
import type { WonWithoutPlanLead } from "../types"
import { ReceivablesList } from "../receivables-list"

vi.mock("next/link", () => ({
  default: ({
    children,
    href,
    ...rest
  }: {
    children: React.ReactNode
    href: string
  } & React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))

// MarkAsPaidTrigger uses useRouter(); stub so list tests do not need App Router.
vi.mock("../mark-as-paid-trigger", () => ({
  MarkAsPaidTrigger: () => <div data-testid="mark-as-paid-stub" />,
}))

afterEach(cleanup)

function mkLead(overrides: Partial<WonWithoutPlanLead> = {}): WonWithoutPlanLead {
  return {
    id: "sub-1",
    trip_group_id: "trip-1",
    submitted_at: "2026-06-20T12:00:00.000Z",
    travelers: { full_name: "Ana Costa" },
    trip_groups: { name: "Chapada" },
    ...overrides,
  }
}

function mk(overrides: Partial<ReceivableView> = {}): ReceivableView {
  return {
    id: overrides.id ?? "i-1",
    payment_plan_id: "plan-1",
    position: 1,
    amount_cents: 50000,
    paid_amount_cents: null,
    paid_at: null,
    paid_method: null,
    due_date: "2026-07-15",
    effective_status: "pending",
    status: "pending",
    notes: null,
    receipt_url: null,
    payment_plans: {
      id: "plan-1",
      submission_id: "sub-1",
      total_cents: 50000,
      currency: "BRL",
      payment_method: "pix",
      trip_groups: { id: "trip-1", name: "Jalapão" },
      travelers: { id: "t-1", full_name: "Maria Silva" },
      ...overrides.payment_plans,
    },
    ...overrides,
  } as unknown as ReceivableView
}

describe("<ReceivablesList /> search", () => {
  it("renders a free-text search input", () => {
    render(<ReceivablesList collection={[mk()]} pendingWonLeads={[]} />)
    expect(screen.getByPlaceholderText(/buscar por cliente ou viagem/i)).toBeInTheDocument()
  })

  it("narrows rows by traveler name", () => {
    render(
      <ReceivablesList
        pendingWonLeads={[]}
        collection={[
          mk({ id: "i-1", payment_plans: { travelers: { id: "t-1", full_name: "Maria Silva" } } as ReceivableView["payment_plans"] }),
          mk({ id: "i-2", payment_plans: { travelers: { id: "t-2", full_name: "João" } } as ReceivableView["payment_plans"] }),
        ]}
      />
    )
    // both rows present initially (checkable via the mobile count text)
    expect(screen.getByText(/2 de 2/)).toBeInTheDocument()
    fireEvent.input(screen.getByPlaceholderText(/buscar por cliente ou viagem/i), {
      target: { value: "maria" },
    })
    expect(screen.getByText(/1 de 2/)).toBeInTheDocument()
  })

  it("narrows rows by trip name", () => {
    render(
      <ReceivablesList
        pendingWonLeads={[]}
        collection={[
          mk({ id: "i-1", payment_plans: { trip_groups: { id: "trip-1", name: "Jalapão" }, travelers: { id: "t-1", full_name: "X" } } as ReceivableView["payment_plans"] }),
          mk({ id: "i-2", payment_plans: { trip_groups: { id: "trip-2", name: "Maragogi" }, travelers: { id: "t-2", full_name: "Y" } } as ReceivableView["payment_plans"] }),
        ]}
      />
    )
    fireEvent.input(screen.getByPlaceholderText(/buscar por cliente ou viagem/i), {
      target: { value: "maragogi" },
    })
    expect(screen.getByText(/1 de 2/)).toBeInTheDocument()
  })

  it("BUG-003: clearing the search restores all rows", () => {
    render(
      <ReceivablesList
        pendingWonLeads={[]}
        collection={[
          mk({
            id: "i-1",
            payment_plans: {
              travelers: { id: "t-1", full_name: "Maria Silva" },
            } as ReceivableView["payment_plans"],
          }),
          mk({
            id: "i-2",
            payment_plans: {
              travelers: { id: "t-2", full_name: "João" },
            } as ReceivableView["payment_plans"],
          }),
        ]}
      />,
    )
    const input = screen.getByPlaceholderText(/buscar por cliente ou viagem/i)
    fireEvent.input(input, { target: { value: "xyz" } })
    expect(screen.getByText(/0 de 2/)).toBeInTheDocument()
    expect(
      screen.getByText(/Nenhum recebível para os filtros selecionados/i),
    ).toBeInTheDocument()

    fireEvent.input(input, { target: { value: "" } })
    expect(screen.getByText(/2 de 2/)).toBeInTheDocument()
    expect(
      screen.queryByText(/Nenhum recebível para os filtros selecionados/i),
    ).not.toBeInTheDocument()
  })

  it("BUG-003: empty state offers clear action that restores rows", () => {
    render(
      <ReceivablesList
        pendingWonLeads={[]}
        collection={[
          mk({
            id: "i-1",
            payment_plans: {
              travelers: { id: "t-1", full_name: "Maria Silva" },
            } as ReceivableView["payment_plans"],
          }),
          mk({
            id: "i-2",
            payment_plans: {
              travelers: { id: "t-2", full_name: "João" },
            } as ReceivableView["payment_plans"],
          }),
        ]}
      />,
    )
    fireEvent.input(screen.getByPlaceholderText(/buscar por cliente ou viagem/i), {
      target: { value: "xyz" },
    })
    fireEvent.click(screen.getByRole("button", { name: /limpar busca e filtros/i }))
    expect(screen.getByText(/2 de 2/)).toBeInTheDocument()
  })
})

describe("<ReceivablesList /> empty collection + panel (E1)", () => {
  it("still renders won-without-plan panel when receivables is empty", () => {
    render(
      <ReceivablesList
        collection={[]}
        pendingWonLeads={[mkLead({ travelers: { full_name: "Ana Costa" } })]}
      />,
    )
    expect(screen.getByText(/Ana Costa/)).toBeInTheDocument()
    expect(screen.getByText(/falta criar plano/i)).toBeInTheDocument()
  })

  it("shows queue-empty-with-panel copy when only won-without-plan work remains", () => {
    render(
      <ReceivablesList collection={[]} pendingWonLeads={[mkLead()]} />,
    )
    expect(
      screen.getByText("Nenhuma parcela a cobrar agora."),
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        /Há clientes confirmados sem cronograma — use Criar plano no alerta acima/,
      ),
    ).toBeInTheDocument()
    // Toolbar is for the collection queue — skip when collection is empty.
    expect(
      screen.queryByPlaceholderText(/buscar por cliente ou viagem/i),
    ).not.toBeInTheDocument()
  })

  it("renders nothing actionable when both collection and panel are empty", () => {
    const { container } = render(
      <ReceivablesList collection={[]} pendingWonLeads={[]} />,
    )
    expect(screen.queryByText(/falta criar plano/i)).not.toBeInTheDocument()
    expect(
      screen.queryByText("Nenhuma parcela a cobrar agora."),
    ).not.toBeInTheDocument()
    // Outer shell remains, but no panel/toolbar/empty copy.
    expect(container.querySelector(".space-y-3")).toBeTruthy()
  })
})

describe("<ReceivablesList /> A1-cobrança chips", () => {
  it("default A cobrar excludes paid-this-month rows", () => {
    render(
      <ReceivablesList
        collection={[
          mk({
            id: "pending-1",
            payment_plans: {
              travelers: { id: "t-1", full_name: "Maria Pendente" },
            } as ReceivableView["payment_plans"],
          }),
        ]}
        paidThisMonth={[
          mk({
            id: "paid-1",
            effective_status: "paid",
            status: "paid",
            paid_at: "2026-07-05T12:00:00.000Z",
            payment_plans: {
              travelers: { id: "t-2", full_name: "Pago Silva" },
            } as ReceivableView["payment_plans"],
          }),
        ]}
        pendingWonLeads={[]}
      />,
    )
    // Cards + table both render traveler names in the DOM.
    expect(screen.getAllByText("Maria Pendente").length).toBeGreaterThan(0)
    expect(screen.queryByText("Pago Silva")).not.toBeInTheDocument()
  })

  it("chip Pagos shows only paid-this-month", () => {
    render(
      <ReceivablesList
        collection={[
          mk({
            id: "pending-1",
            payment_plans: {
              travelers: { id: "t-1", full_name: "Maria Pendente" },
            } as ReceivableView["payment_plans"],
          }),
        ]}
        paidThisMonth={[
          mk({
            id: "paid-1",
            effective_status: "paid",
            status: "paid",
            paid_at: "2026-07-05T12:00:00.000Z",
            payment_plans: {
              travelers: { id: "t-2", full_name: "Pago Silva" },
            } as ReceivableView["payment_plans"],
          }),
        ]}
        pendingWonLeads={[]}
      />,
    )
    fireEvent.click(screen.getAllByRole("button", { name: /pagos/i })[0]!)
    expect(screen.getAllByText("Pago Silva").length).toBeGreaterThan(0)
    expect(screen.queryByText("Maria Pendente")).not.toBeInTheDocument()
  })

  it("chips Pendentes / Vencidos filter within collection", () => {
    render(
      <ReceivablesList
        collection={[
          mk({
            id: "pending-1",
            effective_status: "pending",
            payment_plans: {
              travelers: { id: "t-1", full_name: "Nome Pendente" },
            } as ReceivableView["payment_plans"],
          }),
          mk({
            id: "overdue-1",
            effective_status: "overdue",
            due_date: "2026-06-01",
            payment_plans: {
              travelers: { id: "t-2", full_name: "Nome Vencido" },
            } as ReceivableView["payment_plans"],
          }),
        ]}
        paidThisMonth={[]}
        pendingWonLeads={[]}
      />,
    )
    fireEvent.click(screen.getAllByRole("button", { name: /pendentes/i })[0]!)
    expect(screen.getAllByText("Nome Pendente").length).toBeGreaterThan(0)
    expect(screen.queryByText("Nome Vencido")).not.toBeInTheDocument()

    fireEvent.click(screen.getAllByRole("button", { name: /vencidos/i })[0]!)
    expect(screen.getAllByText("Nome Vencido").length).toBeGreaterThan(0)
    expect(screen.queryByText("Nome Pendente")).not.toBeInTheDocument()
  })

  it("renders A cobrar chip label (not Todos)", () => {
    render(<ReceivablesList collection={[mk()]} pendingWonLeads={[]} />)
    expect(screen.getAllByRole("button", { name: /a cobrar/i }).length).toBeGreaterThan(0)
    expect(screen.queryByRole("button", { name: /^todos/i })).not.toBeInTheDocument()
  })
})

describe("<ReceivablesList /> toolbar touch targets (AGENTS.md Mobile UX)", () => {
  // AGENTS.md "Mobile UX" → "Touch targets": minimum 44x44 px on
  // mobile (Tailwind `min-h-11`), resetting to `md:min-h-9` on
  // desktop. ReceivablesToolbar is the consumer component, embedded
  // inside ReceivablesList. There is no dedicated receivables-toolbar
  // test (the plan notes: "Skip this file if no `.test.tsx` exists
  // for the toolbar yet, in which case the assertion lives on the
  // consumer component test instead"). The toolbar pill is the
  // grouped-filter affordance; locking its touch classes here is the
  // regression guard for the consumer.

  it("renders each status pill with min-h-11 (mobile 44x44)", () => {
    render(<ReceivablesList collection={[mk()]} pendingWonLeads={[]} />)
    // The status pills render with `aria-pressed`. Walking through
    // every status pill keeps the assertion independent of label drift.
    const pills = screen.getAllByRole("button", {
      name: /a cobrar|pendentes|vencidos|pagos/i,
    })
    expect(pills.length).toBeGreaterThanOrEqual(4)
    pills.forEach((pill) => {
      expect(pill.className).toMatch(/\bmin-h-11\b/)
    })
  })

  it("renders each status pill with md:min-h-9 (desktop reset)", () => {
    render(<ReceivablesList collection={[mk()]} pendingWonLeads={[]} />)
    const pills = screen.getAllByRole("button", {
      name: /a cobrar|pendentes|vencidos|pagos/i,
    })
    pills.forEach((pill) => {
      expect(pill.className).toMatch(/\bmd:min-h-9\b/)
    })
  })
})

describe("<ReceivablesList /> typography hierarchy (AGENTS.md §3 Title role)", () => {
  it("renders the Cobrar agora heading with Title role classes (text-sm font-semibold)", () => {
    render(<ReceivablesList collection={[mk()]} pendingWonLeads={[]} />)
    const heading = screen.getByRole("heading", { name: /cobrar agora/i })
    expect(heading).toBeInTheDocument()
    expect(heading.className).toMatch(/\btext-sm\b/)
    expect(heading.className).toMatch(/\bfont-semibold\b/)
  })
})
