// @vitest-environment jsdom

import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"
import { axe } from "vitest-axe"

vi.mock("next/link", () => ({
  default: ({ children, href, ...rest }: { children: React.ReactNode; href: string } & React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))

import { CustomerSubmissionsPanel } from "../customer-submissions-panel"
import type { CustomerDetail360ViewModel } from "../customer-detail-adapters"

afterEach(() => cleanup())

const baseView: CustomerDetail360ViewModel = {
  customer: {
    id: "11111111-1111-4111-8111-111111111111",
    fullName: "Maria Silva",
    email: "maria@example.com",
    phone: "+55 11 99999-9999",
    agencyId: "a-1",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-06-01T00:00:00.000Z",
    submissionsCount: 1,
    wonCount: 0,
    lifetimeRevenueCents: 0,
    lastActivityAt: null,
    status: "novo",
  },
  stats: {
    submissionsCount: 1,
    wonCount: 0,
    lifetimeRevenueCents: 0,
    activeInstallmentsCount: 0,
    overdueInstallmentsCount: 0,
    overdueAmountCents: 0,
    unpaidAmountCents: 0,
    lastActivityAt: null,
  },
  recentSubmissions: [],
  upcomingInstallments: [],
  trips: [],
  hasMoreSubmissions: false,
  hasMoreInstallments: false,
}

describe("<CustomerSubmissionsPanel />", () => {
  it("renders EmptyState when no submissions", () => {
    render(<CustomerSubmissionsPanel model={baseView} />)
    expect(screen.getByText(/Esse cliente ainda não tem interessados/i)).toBeInTheDocument()
  })

  it("renders the singular counter when 1 submission", () => {
    render(
      <CustomerSubmissionsPanel
        model={{
          ...baseView,
          recentSubmissions: [
            {
              id: "00000000-0000-4000-8000-000000000001",
              tripGroupId: "00000000-0000-4000-8000-000000000099",
              tripName: "Fernando de Noronha",
              tripSlug: "noronha",
              status: "new",
              submittedAt: "2026-06-15T12:00:00.000Z",
              source: "public_form",
            },
          ],
        }}
      />
    )
    expect(screen.getByText(/1 interessado/)).toBeInTheDocument()
    expect(screen.getByText("Fernando de Noronha")).toBeInTheDocument()
  })

  it("deep-links to /trips/[tripId]/submissions?submission=<id>", () => {
    render(
      <CustomerSubmissionsPanel
        model={{
          ...baseView,
          recentSubmissions: [
            {
              id: "00000000-0000-4000-8000-000000000001",
              tripGroupId: "00000000-0000-4000-8000-000000000099",
              tripName: "Fernando de Noronha",
              tripSlug: "noronha",
              status: "new",
              submittedAt: "2026-06-15T12:00:00.000Z",
              source: "public_form",
            },
          ],
        }}
      />
    )
    const links = screen.getAllByRole("link")
    const submissionLink = links.find((l) => l.getAttribute("href")?.includes("submission="))
    expect(submissionLink).toBeDefined()
    expect(submissionLink?.getAttribute("href")).toBe(
      "/trips/00000000-0000-4000-8000-000000000099/submissions?submission=00000000-0000-4000-8000-000000000001"
    )
  })

  it("counter is rendered in the panel header", () => {
    render(<CustomerSubmissionsPanel model={baseView} />)
    expect(screen.getByTestId("panel-counter")).toBeInTheDocument()
  })

  it("shows truncation note when hasMoreSubmissions is true", () => {
    render(
      <CustomerSubmissionsPanel
        model={{
          ...baseView,
          hasMoreSubmissions: true,
          recentSubmissions: [
            {
              id: "00000000-0000-4000-8000-000000000001",
              tripGroupId: "00000000-0000-4000-8000-000000000099",
              tripName: "Fernando de Noronha",
              tripSlug: "noronha",
              status: "new",
              submittedAt: "2026-06-15T12:00:00.000Z",
              source: "public_form",
            },
          ],
        }}
      />
    )
    expect(screen.getByText(/Mostrando as mais recentes/i)).toBeInTheDocument()
  })

  it("has no axe violations (empty state)", async () => {
    const { container } = render(<CustomerSubmissionsPanel model={baseView} />)
    expect(await axe(container)).toHaveNoViolations()
  })

  describe("empty state — no nested dashed-border card", () => {
    it("empty submissions state does not render a nested dashed-border card", () => {
      const { container } = render(
        <CustomerSubmissionsPanel model={baseView} />,
      )
      expect(container.querySelector(".border-dashed")).toBeNull()
    })
  })
})
