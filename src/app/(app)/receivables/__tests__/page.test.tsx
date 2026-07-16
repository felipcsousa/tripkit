// @vitest-environment jsdom

import { describe, it, expect, vi, beforeEach, type Mock } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"
import type { ReceivableView } from "@/domains/payments/types"

const mocks = vi.hoisted(() => ({
  getCurrentAgencyId: vi.fn() as Mock<() => Promise<string | null>>,
  selectInstallmentsForAgency: vi.fn() as Mock<
    (
      agencyId: string,
      filters: Record<string, unknown>
    ) => Promise<unknown>
  >,
  selectOverdueTotalsForAgency: vi.fn() as Mock<
    (agencyId: string) => Promise<{ count: number; amountCents: number }>
  >,
  selectPaidInstallmentsForAgencyInMonth: vi.fn() as Mock<
    (
      agencyId: string,
      range: Record<string, unknown>
    ) => Promise<unknown>
  >,
  selectWonSubmissionsWithoutActivePlan: vi.fn() as Mock<
    (
      agencyId: string,
      options?: Record<string, unknown>
    ) => Promise<unknown>
  >,
  getTravelerDisplayName: vi.fn() as Mock<
    (agencyId: string, travelerId: string) => Promise<string | null>
  >,
  ReceivablesHero: vi.fn(
    () => <div data-testid="receivables-hero-stub" />
  ) as Mock<(props: unknown) => React.ReactElement>,
  ReceivablesList: vi.fn(
    (props: {
      collection: ReceivableView[]
      paidThisMonth: ReceivableView[]
      pendingWonLeads: unknown[]
    }) => (
      <div
        data-testid="receivables-list-stub"
        data-collection-count={props.collection.length}
        data-paid-count={props.paidThisMonth.length}
        data-won-count={props.pendingWonLeads.length}
      />
    ),
  ) as Mock<
    (props: {
      collection: ReceivableView[]
      paidThisMonth: ReceivableView[]
      pendingWonLeads: unknown[]
    }) => React.ReactElement
  >,
  ReceivablesEmpty: vi.fn(
    ({ kind }: { kind: string }) => (
      <div data-testid="receivables-empty-stub" data-kind={kind} />
    ),
  ) as Mock<(props: { kind: string }) => React.ReactElement>,
}))

vi.mock("server-only", () => ({}))

vi.mock("@/domains/_shared/current-agency", () => ({
  getCurrentAgencyId: () => mocks.getCurrentAgencyId(),
}))

vi.mock("@/domains/payments/repositories/payment-installments", () => ({
  selectInstallmentsForAgency: (
    agencyId: string,
    filters: Record<string, unknown>
  ) => mocks.selectInstallmentsForAgency(agencyId, filters),
  selectOverdueTotalsForAgency: (agencyId: string) =>
    mocks.selectOverdueTotalsForAgency(agencyId),
  selectPaidInstallmentsForAgencyInMonth: (
    agencyId: string,
    range: Record<string, unknown>
  ) => mocks.selectPaidInstallmentsForAgencyInMonth(agencyId, range),
  selectUnpaidInstallmentsForTraveler: vi.fn(),
}))

vi.mock("@/domains/payments/repositories/payment-plans", () => ({
  selectWonSubmissionsWithoutActivePlan: (
    agencyId: string,
    options?: Record<string, unknown>
  ) => mocks.selectWonSubmissionsWithoutActivePlan(agencyId, options),
}))

vi.mock("@/domains/travelers/server", () => ({
  getTravelerDisplayName: (agencyId: string, travelerId: string) =>
    mocks.getTravelerDisplayName(agencyId, travelerId),
}))

vi.mock(
  "@/app/(app)/receivables/_components/receivables-hero",
  () => ({
    ReceivablesHero: (props: unknown) => mocks.ReceivablesHero(props),
    buildReceivablesHeroLabel: (period: string, month: string) =>
      period === "month" ? `A receber este mês · ${month}` : period,
  }),
)

vi.mock("@/app/(app)/receivables/_components/receivables-hero-copy", () => ({
  buildReceivablesHeroContext: () => "context",
  buildReceivablesOverdueSub: () => "sub",
  sumPendingCents: () => 0,
}))

vi.mock("@/app/(app)/receivables/_components/receivables-list", () => ({
  ReceivablesList: (props: unknown) =>
    mocks.ReceivablesList(props as Parameters<typeof mocks.ReceivablesList>[0]),
}))

vi.mock("@/app/(app)/receivables/_components/receivables-empty", () => ({
  ReceivablesEmpty: (props: unknown) =>
    mocks.ReceivablesEmpty(props as Parameters<typeof mocks.ReceivablesEmpty>[0]),
}))

vi.mock("@/app/(app)/receivables/_components/receivables-work-state", () => ({
  hasReceivablesWork: ({
    collectionCount,
    pendingWonCount,
  }: {
    collectionCount: number
    pendingWonCount: number
  }) => collectionCount > 0 || pendingWonCount > 0,
}))

vi.mock("next/link", () => ({
  default: ({
    children,
    href,
  }: {
    children: React.ReactNode
    href: string
  }) => (
    <a data-href={href} href={href}>
      {children}
    </a>
  ),
}))

import ReceivablesPage from "../page"

const AGENCY_ID = "agency-1"
const TRAVELER_ID = "11111111-1111-4111-8111-111111111111"

function mkOverdueFixture(): ReceivableView {
  return {
    id: "i-overdue-trav",
    payment_plan_id: "plan-overdue-trav",
    position: 1,
    amount_cents: 10000,
    paid_amount_cents: null,
    paid_at: null,
    paid_method: null,
    due_date: "2026-06-01",
    effective_status: "overdue",
    status: "pending",
    notes: null,
    receipt_url: null,
    payment_plans: {
      id: "plan-overdue-trav",
      submission_id: "sub-trav",
      total_cents: 10000,
      currency: "BRL",
      payment_method: "pix",
      trip_groups: { id: "t-1", name: "Jalapão" },
      travelers: { id: TRAVELER_ID, full_name: "Maria da Silva" },
    },
  } as unknown as ReceivableView
}

beforeEach(() => {
  mocks.getCurrentAgencyId.mockReset()
  mocks.selectInstallmentsForAgency.mockReset()
  mocks.selectOverdueTotalsForAgency.mockReset()
  mocks.selectPaidInstallmentsForAgencyInMonth.mockReset()
  mocks.selectWonSubmissionsWithoutActivePlan.mockReset()
  mocks.getTravelerDisplayName.mockReset()
  mocks.ReceivablesHero.mockClear()
  mocks.ReceivablesList.mockClear()
  mocks.ReceivablesEmpty.mockClear()

  // Sensible defaults (tests override the ones they care about).
  mocks.getCurrentAgencyId.mockResolvedValue(AGENCY_ID)
  mocks.selectInstallmentsForAgency.mockResolvedValue([])
  mocks.selectOverdueTotalsForAgency.mockResolvedValue({
    count: 0,
    amountCents: 0,
  })
  mocks.selectPaidInstallmentsForAgencyInMonth.mockResolvedValue([])
  mocks.selectWonSubmissionsWithoutActivePlan.mockResolvedValue([])
  mocks.getTravelerDisplayName.mockResolvedValue(null)
})

describe("ReceivablesPage — searchParams wiring", () => {
  it("defaults to no traveler filter when ?traveler is missing", async () => {
    await ReceivablesPage({
      searchParams: Promise.resolve({}),
    })

    // No query should mention a payment_plans.traveler_id filter.
    for (const call of mocks.selectInstallmentsForAgency.mock.calls) {
      const f = call[1] as Record<string, unknown>
      expect(f.travelerId).toBeUndefined()
    }
    const paidArgs = mocks.selectPaidInstallmentsForAgencyInMonth.mock
      .calls[0]?.[1] as Record<string, unknown>
    expect(paidArgs.travelerId).toBeUndefined()
  })

  it("treats invalid ?traveler (non-UUID) as absent — no filter applied", async () => {
    await ReceivablesPage({
      searchParams: Promise.resolve({ traveler: "not-a-uuid" }),
    })

    for (const call of mocks.selectInstallmentsForAgency.mock.calls) {
      const f = call[1] as Record<string, unknown>
      expect(f.travelerId).toBeUndefined()
    }
  })

  it("treats array-shaped ?traveler=<a>&traveler=<b> as first segment only", async () => {
    await ReceivablesPage({
      searchParams: Promise.resolve({
        traveler: [TRAVELER_ID, "22222222-2222-4222-8222-222222222222"],
      }),
    })

    for (const call of mocks.selectInstallmentsForAgency.mock.calls) {
      const f = call[1] as Record<string, unknown>
      expect(f.travelerId).toBe(TRAVELER_ID)
    }
  })
})

describe("ReceivablesPage — active traveler filter", () => {
  beforeEach(() => {
    mocks.getTravelerDisplayName.mockResolvedValue("Maria da Silva")
  })

  it("forwards travelerId to overdue, pending, paid, won-no-plan queries", async () => {
    await ReceivablesPage({
      searchParams: Promise.resolve({ traveler: TRAVELER_ID }),
    })

    // Two selectInstallmentsForAgency calls (overdue + pending).
    expect(mocks.selectInstallmentsForAgency).toHaveBeenCalledTimes(2)
    for (const call of mocks.selectInstallmentsForAgency.mock.calls) {
      const f = call[1] as Record<string, unknown>
      expect(f.travelerId).toBe(TRAVELER_ID)
    }

    const paidRange = mocks.selectPaidInstallmentsForAgencyInMonth.mock
      .calls[0]?.[1] as Record<string, unknown>
    expect(paidRange.travelerId).toBe(TRAVELER_ID)
  })

  it("still queries overdue for the traveler but uses the uncapped result for the hero (not the agency-wide RPC)", async () => {
    // The hero KPIs need to be honest under a traveler filter — the
    // global overdue_installment_totals RPC does not support traveler
    // scope, so the page derives overdue totals from the filtered
    // overdue rows. We assert: RPC is NOT called when traveler is
    // active; the overdue selectInstallmentsForAgency call has no
    // limit (uncapped).
    await ReceivablesPage({
      searchParams: Promise.resolve({ traveler: TRAVELER_ID }),
    })

    expect(mocks.selectOverdueTotalsForAgency).not.toHaveBeenCalled()

    const overdueCall = mocks.selectInstallmentsForAgency.mock.calls.find(
      ([, f]) => (f as Record<string, unknown>).status === "overdue",
    )
    expect(overdueCall).toBeDefined()
    expect(
      (overdueCall?.[1] as Record<string, unknown>).limit,
    ).toBeUndefined()
  })

  it("does NOT call selectWonSubmissionsWithoutActivePlan when a traveler filter is active (scope owns won-without-plan)", async () => {
    mocks.selectInstallmentsForAgency.mockResolvedValue([mkOverdueFixture()])

    const element = await ReceivablesPage({
      searchParams: Promise.resolve({ traveler: TRAVELER_ID }),
    })
    renderToStaticMarkup(element as React.ReactElement)

    expect(mocks.selectWonSubmissionsWithoutActivePlan).not.toHaveBeenCalled()

    const listArgs = mocks.ReceivablesList.mock.calls.at(-1)?.[0] as {
      pendingWonLeads: unknown[]
    }
    expect(listArgs.pendingWonLeads).toEqual([])
  })

  it("global (unfiltered) path still loads the won-without-plan panel from the repository", async () => {
    mocks.selectWonSubmissionsWithoutActivePlan.mockResolvedValue([
      {
        id: "sub-trav",
        trip_group_id: "t-1",
        traveler_id: TRAVELER_ID,
        status: "won" as const,
        submitted_at: "2026-06-20T12:00:00.000Z",
        travelers: { id: TRAVELER_ID, full_name: "Maria da Silva" },
        trip_groups: { name: "Jalapão" },
      },
      {
        id: "sub-other",
        trip_group_id: "t-2",
        traveler_id: "22222222-2222-4222-8222-222222222222",
        status: "won" as const,
        submitted_at: "2026-06-22T12:00:00.000Z",
        travelers: {
          id: "22222222-2222-4222-8222-222222222222",
          full_name: "João Costa",
        },
        trip_groups: { name: "Maragogi" },
      },
    ])

    const element = await ReceivablesPage({
      searchParams: Promise.resolve({}),
    })
    renderToStaticMarkup(element as React.ReactElement)

    expect(mocks.selectWonSubmissionsWithoutActivePlan).toHaveBeenCalledTimes(1)

    const listArgs = mocks.ReceivablesList.mock.calls.at(-1)?.[0] as {
      pendingWonLeads: Array<{ id: string }>
    }
    expect(listArgs.pendingWonLeads.map((lead) => lead.id)).toEqual([
      "sub-trav",
      "sub-other",
    ])
  })

  it("renders TravelerFilterChip with the loaded traveler name", async () => {
    // Default-period URL (no `?period=`) still routes the clear
    // href to `/receivables?period=month` so we never drop the
    // operator's scope on the way out (see "Limpar always carries
    // the active period" below for the full rationale).
    const html = renderToStaticMarkup(
      (await ReceivablesPage({
        searchParams: Promise.resolve({ traveler: TRAVELER_ID }),
      })) as React.ReactElement,
    )
    expect(html).toContain("Filtrando por")
    expect(html).toContain("Maria da Silva")
    expect(html).toContain('data-href="/receivables?period=month"')
  })

  it("Limpar preserves the current period preset", async () => {
    const html = renderToStaticMarkup(
      (await ReceivablesPage({
        searchParams: Promise.resolve({
          traveler: TRAVELER_ID,
          period: "next30",
        }),
      })) as React.ReactElement,
    )
    expect(html).toContain('data-href="/receivables?period=next30"')
  })

  it("Limpar preserves period=month when the URL explicitly carries it (regression: dogfood 2026-07-16 check 4)", async () => {
    // The clear chip must preserve every explicit period — including
    // `month`. The naive "strip param when value is the default"
    // drops it whenever the operator clicked the `Mês atual` chip,
    // which is the most common path. Clearing the traveler scope
    // shouldn't also clear the date scope they just set.
    const html = renderToStaticMarkup(
      (await ReceivablesPage({
        searchParams: Promise.resolve({
          traveler: TRAVELER_ID,
          period: "month",
        }),
      })) as React.ReactElement,
    )
    expect(html).toContain('data-href="/receivables?period=month"')
    expect(html).not.toContain('data-href="/receivables"')
  })

  it("Limpar always carries the active period so an operator never loses scope", async () => {
    // Safer contract: always include `?period=<value>` on the clear
    // href. `month` is the URL default, but emitting it explicitly
    // costs nothing and prevents the "I clicked Limpar and lost my
    // date filter" support ticket. Validated for every preset.
    for (const period of ["next30", "month", "all"] as const) {
      const html = renderToStaticMarkup(
        (await ReceivablesPage({
          searchParams: Promise.resolve({
            traveler: TRAVELER_ID,
            period,
          }),
        })) as React.ReactElement,
      )
      expect(html).toContain(`data-href="/receivables?period=${period}"`)
    }
  })
})

describe("ReceivablesPage — active traveler filter with no matching rows", () => {
  it("keeps the scoped filter visible and clearable when the traveler name is missing", async () => {
    mocks.getTravelerDisplayName.mockResolvedValue(null)
    mocks.selectInstallmentsForAgency.mockResolvedValue([])
    mocks.selectPaidInstallmentsForAgencyInMonth.mockResolvedValue([])
    mocks.selectWonSubmissionsWithoutActivePlan.mockResolvedValue([])

    const html = renderToStaticMarkup(
      (await ReceivablesPage({
        searchParams: Promise.resolve({ traveler: TRAVELER_ID }),
      })) as React.ReactElement,
    )

    expect(mocks.getTravelerDisplayName).toHaveBeenCalledWith(
      AGENCY_ID,
      TRAVELER_ID,
    )
    for (const [, filters] of mocks.selectInstallmentsForAgency.mock.calls) {
      expect(filters.travelerId).toBe(TRAVELER_ID)
    }
    expect(
      mocks.selectPaidInstallmentsForAgencyInMonth.mock.calls[0]?.[1]
        .travelerId,
    ).toBe(TRAVELER_ID)
    expect(html).toContain('data-testid="traveler-filter-chip"')
    expect(html).toContain("Cliente não encontrado")
    expect(html).toContain('data-href="/receivables?period=month"')

    const emptyArgs = mocks.ReceivablesEmpty.mock.calls.at(-1)?.[0] as {
      kind: string
    }
    expect(emptyArgs.kind).toBe("filtered-empty")
  })

  it("renders filtered-empty copy when the traveler has no receivables", async () => {
    mocks.getTravelerDisplayName.mockResolvedValue("Maria da Silva")
    mocks.selectInstallmentsForAgency.mockResolvedValue([])
    mocks.selectPaidInstallmentsForAgencyInMonth.mockResolvedValue([])
    mocks.selectWonSubmissionsWithoutActivePlan.mockResolvedValue([])

    const element = await ReceivablesPage({
      searchParams: Promise.resolve({ traveler: TRAVELER_ID }),
    })
    renderToStaticMarkup(element as React.ReactElement)

    const emptyArgs = mocks.ReceivablesEmpty.mock.calls.at(-1)?.[0] as {
      kind: string
    }
    expect(emptyArgs.kind).toBe("filtered-empty")
  })

  it("renders no-work (not filtered-empty) when the URL has no traveler filter", async () => {
    mocks.selectInstallmentsForAgency.mockResolvedValue([])
    mocks.selectPaidInstallmentsForAgencyInMonth.mockResolvedValue([])
    mocks.selectWonSubmissionsWithoutActivePlan.mockResolvedValue([])

    const element = await ReceivablesPage({
      searchParams: Promise.resolve({}),
    })
    renderToStaticMarkup(element as React.ReactElement)

    const emptyArgs = mocks.ReceivablesEmpty.mock.calls.at(-1)?.[0] as {
      kind: string
    }
    expect(emptyArgs.kind).toBe("no-work")
  })
})

describe("ReceivablesPage — concurrent fetches", () => {
  it("starts traveler name lookup in the same parallel batch as the installment fetches", async () => {
    // The chip name lookup was awaited BEFORE the installment
    // Promise.all, which serialized one DB call ahead of the others
    // even though it has no data dependency on them. Fix: share the
    // batch. We assert that another parallel batch member is
    // invoked before — not after — the name lookup.
    const order: string[] = []
    mocks.getTravelerDisplayName.mockImplementation(() => {
      order.push("name")
      return Promise.resolve("Maria da Silva")
    })
    mocks.selectInstallmentsForAgency.mockImplementation(() => {
      order.push("installments")
      return Promise.resolve([])
    })
    mocks.selectPaidInstallmentsForAgencyInMonth.mockImplementation(() => {
      order.push("paid")
      return Promise.resolve([])
    })

    await ReceivablesPage({
      searchParams: Promise.resolve({ traveler: TRAVELER_ID }),
    })

    // name is part of the parallel batch — at least one installment
    // fetch starts strictly before it.
    expect(order[0]).not.toBe("name")
    expect(order).toContain("name")
    expect(order).toContain("installments")
    expect(order).toContain("paid")
  })

  it("does not invoke getTravelerDisplayName when no traveler filter is active", async () => {
    await ReceivablesPage({
      searchParams: Promise.resolve({}),
    })

    expect(mocks.getTravelerDisplayName).not.toHaveBeenCalled()
  })
})

describe("ReceivablesPage — overdue totals derived from filtered rows", () => {
  it("hero 'Em atraso' is the sum of the filtered overdue rows, not the global RPC", async () => {
    mocks.getTravelerDisplayName.mockResolvedValue("Maria da Silva")
    mocks.selectInstallmentsForAgency.mockImplementation(
      (agencyId: string, filters: Record<string, unknown>) => {
        if (filters.status === "overdue") {
          return Promise.resolve([
            mkOverdueFixture(),
            mkOverdueFixture(),
          ])
        }
        return Promise.resolve([])
      },
    )
    mocks.selectOverdueTotalsForAgency.mockResolvedValue({
      count: 999,
      amountCents: 999_99,
    })

    const element = await ReceivablesPage({
      searchParams: Promise.resolve({ traveler: TRAVELER_ID }),
    })
    renderToStaticMarkup(element as React.ReactElement)

    // RPC must NOT be called when a traveler filter is active —
    // this is the contract that the hero derives totals from rows.
    expect(mocks.selectOverdueTotalsForAgency).not.toHaveBeenCalled()
    // Hero supportingStat "Em atraso" is `R$ <sum>` where sum is
    // 2 * 10000 cents = R$ 200,00, not the RPC's R$ 999.99.
    const heroArgs = mocks.ReceivablesHero.mock.calls.at(-1)?.[0] as {
      supportingStats: Array<{ label: string; value: string }>
    }
    const overdueStat = heroArgs.supportingStats.find(
      (s) => s.label === "Em atraso",
    )
    expect(overdueStat).toBeDefined()
    expect(overdueStat?.value).toContain("200,00")
    expect(overdueStat?.value).not.toContain("999")
  })
})
