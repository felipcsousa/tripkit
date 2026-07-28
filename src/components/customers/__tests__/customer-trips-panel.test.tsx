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

import { CustomerTripsPanel } from "../customer-trips-panel"
import type { CustomerDetail360ViewModel, CustomerDetailTripView } from "../customer-detail-adapters"
import type { SubmissionListItem } from "@/domains/leads/schemas/submission"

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
  wonWithoutPlan: null,
  followUp: null,
  nextAction: null,
}

const tripFixture = (overrides: Partial<CustomerDetailTripView> = {}): CustomerDetailTripView => ({
  id: "00000000-0000-4000-8000-000000000001",
  href: "/trips/00000000-0000-4000-8000-000000000001",
  name: "Fernando de Noronha",
  destination: "PE",
  departureDate: "2026-10-01",
  returnDate: "2026-10-10",
  status: "capturing",
  totalSpots: 20,
  filledSpots: 0,
  interestedCount: 0,
  revenueCents: 0,
  // `leadStatus` is the customer's relationship stage for this trip
  // (newest submission). The Customer 360 panel surfaces it via
  // `SubmissionStatusBadge`. Default null = no badge (e.g. test for
  // row count / counter behavior), set explicitly in the lead-status
  // tests below.
  leadStatus: null,
  ...overrides,
})

const submissionFixture = (
  overrides: Partial<SubmissionListItem> & { id: string; tripGroupId: string },
): SubmissionListItem => ({
  tripName: "Fernando de Noronha",
  tripSlug: "fernando-de-noronha-2026",
  status: "new",
  submittedAt: "2026-06-15T00:00:00.000Z",
  source: "public_form",
  ...overrides,
  id: overrides.id,
  tripGroupId: overrides.tripGroupId,
})

describe("<CustomerTripsPanel />", () => {
  it("renders the singular counter when 1 trip", () => {
    render(<CustomerTripsPanel model={{ ...baseView, trips: [tripFixture()] }} />)
    // Truth-in-labeling: panel counts unique trip groups derived from
    // submissions, so the counter reads "1 viagem" / "N viagens" (and
    // the panel title carries the "de interesse" qualifier to make the
    // distinction from "Inscrições" obvious).
    expect(screen.getByText(/^1 viagem\b/)).toBeInTheDocument()
    expect(screen.queryByText(/^1 interesse\b/)).not.toBeInTheDocument()
  })

  it("renders exactly one row per trip (no duplicate markup)", () => {
    // Spec: the panel renders one focused row per trip using a local
    // mobile-card-style Link (not the shared `TripSummary` primitive).
    // Pinned via the `customer-trip-row` testid to make sure a future
    // refactor doesn't reintroduce duplicate rendering.
    render(<CustomerTripsPanel model={{ ...baseView, trips: [tripFixture()] }} />)
    expect(screen.getAllByTestId("customer-trip-row")).toHaveLength(1)
    expect(screen.getAllByText("Fernando de Noronha")).toHaveLength(1)
  })

  it("renders the plural counter when 0 trips", () => {
    render(<CustomerTripsPanel model={{ ...baseView, trips: [] }} />)
    expect(screen.getByText(/^0 viagens/)).toBeInTheDocument()
    expect(screen.queryByText(/^0 interesses/)).not.toBeInTheDocument()
  })

  it("renders the plural counter when 3 trips", () => {
    render(
      <CustomerTripsPanel
        model={{
          ...baseView,
          trips: [
            tripFixture({ id: "00000000-0000-4000-8000-000000000001", name: "Trip 1" }),
            tripFixture({ id: "00000000-0000-4000-8000-000000000002", name: "Trip 2" }),
            tripFixture({ id: "00000000-0000-4000-8000-000000000003", name: "Trip 3" }),
          ],
        }}
      />
    )
    expect(screen.getByText(/^3 viagens/)).toBeInTheDocument()
    expect(screen.queryByText(/^3 interesses/)).not.toBeInTheDocument()
  })

  it("uses 'Viagens de interesse' as the panel heading (distinct from 'Inscrições')", () => {
    // Spec vocabulary: the panel counts unique trip groups derived from
    // submission records, not the submission records themselves. The
    // title must read "Viagens de interesse" so the operator can tell
    // this panel apart from "Inscrições" (which counts records).
    render(<CustomerTripsPanel model={{ ...baseView, trips: [] }} />)
    expect(
      screen.getByRole("heading", { level: 2, name: /^Viagens de interesse$/ }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole("heading", { level: 2, name: /^Interesses$/ }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole("heading", { level: 2, name: /^Viagens$/ }),
    ).not.toBeInTheDocument()
  })

  it("uses the section aria-label 'Viagens de interesse' (screen reader contract)", () => {
    // The aria-label mirrors the heading so assistive tech announces
    // the same distinct label operators see.
    render(<CustomerTripsPanel model={{ ...baseView, trips: [] }} />)
    expect(
      screen.getByRole("region", { name: /Viagens de interesse/i }),
    ).toBeInTheDocument()
  })

  it("renders EmptyState when no trips", () => {
    // Empty copy must mention "viagens de interesse" so the operator
    // understands the panel is waiting for *trips the customer showed
    // interest in*, not bare trip records.
    render(<CustomerTripsPanel model={{ ...baseView, trips: [] }} />)
    expect(screen.getByText(/Nenhuma viagem de interesse/i)).toBeInTheDocument()
  })

  it("counter is rendered in the panel header", () => {
    render(<CustomerTripsPanel model={{ ...baseView, trips: [] }} />)
    expect(screen.getByTestId("panel-counter")).toBeInTheDocument()
  })

  it("has no axe violations (empty state)", async () => {
    const { container } = render(<CustomerTripsPanel model={{ ...baseView, trips: [] }} />)
    expect(await axe(container)).toHaveNoViolations()
  })

  describe("empty state — no nested dashed-border card", () => {
    it("empty trips state does not render a nested dashed-border card", () => {
      const { container } = render(
        <CustomerTripsPanel model={{ ...baseView, trips: [] }} />,
      )
      expect(container.querySelector(".border-dashed")).toBeNull()
    })
  })

  describe("lead-status relationship badge", () => {
    // Spec: the Customer 360 trips panel surfaces the customer's
    // relationship with each trip via `SubmissionStatusBadge`. The
    // badge must be visible when `leadStatus` is set and absent when
    // it is null (e.g. an external row that somehow lands without a
    // newest submission). Testid `customer-trip-lead-status` is the
    // row-level hook used by the panel; the badge text comes from
    // `SubmissionStatusBadge → statusLabel`.
    it("renders the SubmissionStatusBadge on the row when leadStatus is set", () => {
      render(
        <CustomerTripsPanel
          model={{
            ...baseView,
            trips: [tripFixture({ leadStatus: "negotiating" })],
          }}
        />,
      )
      expect(
        screen.getByTestId("customer-trip-lead-status"),
      ).toBeInTheDocument()
      expect(screen.getByText("Em negociação")).toBeInTheDocument()
    })

    it("omits the relationship badge when leadStatus is null (defensive)", () => {
      render(
        <CustomerTripsPanel
          model={{
            ...baseView,
            trips: [tripFixture({ leadStatus: null })],
          }}
        />,
      )
      expect(
        screen.queryByTestId("customer-trip-lead-status"),
      ).not.toBeInTheDocument()
    })

    it("renders one badge per row when multiple trips each have a leadStatus", () => {
      render(
        <CustomerTripsPanel
          model={{
            ...baseView,
            trips: [
              tripFixture({ id: "00000000-0000-4000-8000-000000000001", name: "Trip 1", leadStatus: "won" }),
              tripFixture({ id: "00000000-0000-4000-8000-000000000002", name: "Trip 2", leadStatus: "contacted" }),
              tripFixture({ id: "00000000-0000-4000-8000-000000000003", name: "Trip 3", leadStatus: "lost" }),
            ],
          }}
        />,
      )
      expect(screen.getAllByTestId("customer-trip-lead-status")).toHaveLength(3)
      expect(screen.getByText("Ganho")).toBeInTheDocument()
      expect(screen.getByText("Contactado")).toBeInTheDocument()
      expect(screen.getByText("Perdido")).toBeInTheDocument()
    })
  })

  describe("per-submission rows (single participation surface)", () => {
    // Spec: the Customer 360 must NOT mount a separate Inscrições panel.
    // Submission history (status + date + deep-link to the lead drawer)
    // lives INSIDE the Viagens panel so each trip is the single source
    // of truth. Each submission is a separate deep-link so the operator
    // can pivot from one conversation to another without leaving the
    // fiche.
    it("renders a compact row that deep-links to the submission when the trip has exactly 1 submission", () => {
      const tripGroupId = "00000000-0000-4000-8000-000000000aaa"
      const submissionId = "00000000-0000-4000-8000-000000000bbb"
      render(
        <CustomerTripsPanel
          model={{
            ...baseView,
            trips: [tripFixture({ id: tripGroupId })],
            recentSubmissions: [
              submissionFixture({ id: submissionId, tripGroupId, status: "negotiating" }),
            ],
          }}
        />,
      )
      // The compact row's href is the lead drawer, not the trip page.
      const rows = screen.getAllByTestId("customer-trip-row")
      expect(rows).toHaveLength(1)
      expect(rows[0]?.getAttribute("href")).toBe(
        `/trips/${tripGroupId}/submissions?submission=${submissionId}`,
      )
      // The submission's status drives the row badge.
      expect(screen.getByText("Em negociação")).toBeInTheDocument()
    })

    it("renders a per-submission list under the trip when the trip has 2+ submissions", () => {
      const tripGroupId = "00000000-0000-4000-8000-000000000aaa"
      render(
        <CustomerTripsPanel
          model={{
            ...baseView,
            trips: [tripFixture({ id: tripGroupId, leadStatus: "won" })],
            recentSubmissions: [
              submissionFixture({
                id: "00000000-0000-4000-8000-000000000001",
                tripGroupId,
                status: "negotiating",
                submittedAt: "2026-07-10T00:00:00.000Z",
              }),
              submissionFixture({
                id: "00000000-0000-4000-8000-000000000002",
                tripGroupId,
                status: "won",
                submittedAt: "2026-06-15T00:00:00.000Z",
              }),
              submissionFixture({
                id: "00000000-0000-4000-8000-000000000003",
                tripGroupId,
                status: "lost",
                submittedAt: "2026-05-01T00:00:00.000Z",
              }),
            ],
          }}
        />,
      )
      // One trip block, NOT one row per submission. Per-submission lines
      // live inside the block via `customer-trip-submission` testids.
      expect(screen.getByTestId("customer-trip-block")).toBeInTheDocument()
      const submissions = screen.getAllByTestId("customer-trip-submission")
      expect(submissions).toHaveLength(3)
      // Each submission keeps its own deep-link into the lead drawer.
      expect(submissions[0]?.getAttribute("href")).toBe(
        `/trips/${tripGroupId}/submissions?submission=00000000-0000-4000-8000-000000000001`,
      )
      expect(submissions[1]?.getAttribute("href")).toBe(
        `/trips/${tripGroupId}/submissions?submission=00000000-0000-4000-8000-000000000002`,
      )
      expect(submissions[2]?.getAttribute("href")).toBe(
        `/trips/${tripGroupId}/submissions?submission=00000000-0000-4000-8000-000000000003`,
      )
      // Per-submission status badges are visible — the operator can
      // pivot through them without leaving the fiche. The lead-status
      // badge at the trip header may also surface "Ganho" (newest),
      // so use getAllByText for shared labels and assert at least one
      // hit for each.
      expect(screen.getAllByText("Em negociação").length).toBeGreaterThan(0)
      expect(screen.getAllByText("Ganho").length).toBeGreaterThan(0)
      expect(screen.getAllByText("Perdido").length).toBeGreaterThan(0)
    })

    it("groups submissions by tripGroupId so each trip shows only its own submissions", () => {
      const tripA = "00000000-0000-4000-8000-000000000aaa"
      const tripB = "00000000-0000-4000-8000-000000000bbb"
      render(
        <CustomerTripsPanel
          model={{
            ...baseView,
            trips: [
              tripFixture({ id: tripA, name: "Trip A", leadStatus: "negotiating" }),
              tripFixture({ id: tripB, name: "Trip B", leadStatus: "won" }),
            ],
            recentSubmissions: [
              submissionFixture({
                id: "00000000-0000-4000-8000-000000000001",
                tripGroupId: tripA,
                status: "negotiating",
              }),
              submissionFixture({
                id: "00000000-0000-4000-8000-000000000002",
                tripGroupId: tripB,
                status: "won",
              }),
              submissionFixture({
                id: "00000000-0000-4000-8000-000000000003",
                tripGroupId: tripB,
                status: "contacted",
              }),
            ],
          }}
        />,
      )
      // One block per trip. Trip A has 1 submission → compact row.
      // Trip B has 2 submissions → block with two submission lines.
      const compactRow = screen.getAllByTestId("customer-trip-row")
      expect(compactRow).toHaveLength(1)
      expect(compactRow[0]?.getAttribute("href")).toBe(
        `/trips/${tripA}/submissions?submission=00000000-0000-4000-8000-000000000001`,
      )
      const tripBSubmissions = screen
        .getAllByTestId("customer-trip-submission")
        .filter((el) =>
          (el as HTMLElement).getAttribute("href")?.includes(`/trips/${tripB}/`),
        )
      expect(tripBSubmissions).toHaveLength(2)
    })
  })
})
