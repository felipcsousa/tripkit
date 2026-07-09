// @vitest-environment jsdom
/**
 * Header grid must match list-row grid for each directory surface.
 * Drift here = misaligned columns in production.
 */
import { describe, it, expect, afterEach, vi } from "vitest"
import { cleanup, render } from "@testing-library/react"
import { DirectoryTableHeader } from "../directory-table"
import { TRIPS_DIRECTORY_COLUMNS, TRIPS_DIRECTORY_GRID } from "@/components/trips/trips-directory-columns"
import {
  TRAVELERS_DIRECTORY_COLUMNS,
  TRAVELERS_DIRECTORY_GRID,
} from "@/components/customers/travelers-directory-columns"
import {
  RECEIVABLES_DIRECTORY_COLUMNS,
  RECEIVABLES_DIRECTORY_GRID,
} from "@/app/(app)/receivables/_components/receivables-directory-columns"
import { TripSummary } from "@/components/trips/trip-summary"
import { CustomerSummary } from "@/components/customers/customer-summary"
import { ReceivableRow } from "@/app/(app)/receivables/_components/receivable-row"
import type { TripSummaryView } from "@/components/trips/trip-summary-adapters"
import type { CustomerListView } from "@/components/customers/customer-summary-adapters"
import type { ReceivableView } from "@/domains/payments"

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

vi.mock("@/app/(app)/receivables/_components/mark-as-paid-trigger", () => ({
  MarkAsPaidTrigger: () => (
    <button type="button" aria-label="Registrar pagamento" />
  ),
}))

afterEach(cleanup)

function gridClasses(el: Element | null): string {
  if (!el) return ""
  return Array.from(el.classList)
    .filter((c) => c.startsWith("grid-cols-") || c === "gap-3" || c === "gap-4")
    .sort()
    .join(" ")
}

const trip: TripSummaryView = {
  id: "t1",
  href: "/trips/t1",
  name: "Maragogi",
  destination: "AL",
  departureDate: "2026-10-18",
  returnDate: "2026-10-21",
  status: "capturing",
  totalSpots: 20,
  filledSpots: null,
  interestedCount: null,
  revenueCents: null,
  pricePerPersonCents: 100,
}

const customer: CustomerListView = {
  id: "11111111-1111-4111-8111-111111111111",
  fullName: "Maria",
  email: "m@x.com",
  phone: "11",
  submissionsCount: 1,
  wonCount: 0,
  lastActivityAt: "2026-06-10T00:00:00.000Z",
  status: "novo",
  href: "/travelers/1",
  firstName: "Maria",
  avatarInitial: "M",
}

const receivable = {
  id: "r1",
  due_date: "2026-07-01",
  amount_cents: 10000,
  position: 1,
  effective_status: "pending",
  payment_plans: {
    total_cents: 10000,
    payment_method: "pix",
    trip_groups: { name: "Trip" },
    travelers: { full_name: "Maria" },
  },
} as unknown as ReceivableView

describe("Directory header ↔ row grid alignment", () => {
  it("trips: header and list-row share the same grid template and gap-3", () => {
    const { container: h } = render(
      <DirectoryTableHeader
        columns={TRIPS_DIRECTORY_COLUMNS}
        gridClassName={TRIPS_DIRECTORY_GRID}
      />,
    )
    const { container: r } = render(
      <TripSummary trip={trip} variant="list-row" />,
    )
    const header = h.querySelector('[role="row"]')
    const row = r.querySelector('[role="row"]')
    expect(gridClasses(header)).toBe(gridClasses(row))
    expect(header?.className).toMatch(/\bgap-3\b/)
    expect(row?.className).toMatch(/\bgap-3\b/)
    expect(header?.className).toContain(TRIPS_DIRECTORY_GRID)
    expect(row?.className).toContain(TRIPS_DIRECTORY_GRID)
  })

  it("travelers: header and list-row share the same grid template and gap-3", () => {
    const { container: h } = render(
      <DirectoryTableHeader
        columns={TRAVELERS_DIRECTORY_COLUMNS}
        gridClassName={TRAVELERS_DIRECTORY_GRID}
      />,
    )
    const { container: r } = render(
      <CustomerSummary customer={customer} variant="list-row" />,
    )
    const header = h.querySelector('[role="row"]')
    const row = r.querySelector('[role="row"]')
    expect(gridClasses(header)).toBe(gridClasses(row))
    expect(header?.className).toContain(TRAVELERS_DIRECTORY_GRID)
    expect(row?.className).toContain(TRAVELERS_DIRECTORY_GRID)
  })

  it("receivables: header and table row share the same fixed grid (no auto-track drift)", () => {
    const { container: h } = render(
      <DirectoryTableHeader
        columns={RECEIVABLES_DIRECTORY_COLUMNS}
        gridClassName={RECEIVABLES_DIRECTORY_GRID}
      />,
    )
    const { container: r } = render(
      <ReceivableRow receivable={receivable} variant="table" />,
    )
    const header = h.querySelector('[role="row"]')
    const row = r.querySelector('[role="row"]')
    expect(gridClasses(header)).toBe(gridClasses(row))
    expect(row?.className).not.toMatch(/\bgap-4\b/)
    // Bare `auto` tracks size per-row and misalign headers when Status
    // is a label in the header but badge+CTA in the body.
    expect(RECEIVABLES_DIRECTORY_GRID).not.toMatch(/(^|[\[_])auto([\]_]|$)/)
    expect(header?.className).toContain(RECEIVABLES_DIRECTORY_GRID)
    expect(row?.className).toContain(RECEIVABLES_DIRECTORY_GRID)
    // Status badge and pay action must not share a cell.
    expect(r.querySelectorAll('[role="cell"]').length).toBe(6)
    const cells = r.querySelectorAll('[role="cell"]')
    const statusCell = cells[4]
    const actionCell = cells[5]
    expect(statusCell?.textContent).toMatch(/Pendente|Pago|Vencido|Cancelado/)
    expect(statusCell?.querySelector('[aria-label="Registrar pagamento"]')).toBeNull()
    expect(
      actionCell?.querySelector('[aria-label="Registrar pagamento"]'),
    ).not.toBeNull()
  })

  it("right-aligned headers match right-aligned numeric/status cells (trips)", () => {
    const rightKeys = TRIPS_DIRECTORY_COLUMNS.filter((c) => c.align === "right").map(
      (c) => c.key,
    )
    expect(rightKeys).toEqual(["spots", "price"])
    const { container } = render(
      <TripSummary trip={trip} variant="list-row" />,
    )
    const cells = container.querySelectorAll('[role="cell"]')
    // columns: name, dest, dates, status, spots, price — last two right
    expect(cells[4]?.className).toMatch(/\btext-right\b/)
    expect(cells[5]?.className).toMatch(/\btext-right\b/)
  })
})
