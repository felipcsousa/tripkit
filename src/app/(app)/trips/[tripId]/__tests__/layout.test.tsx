// @vitest-environment jsdom

import { describe, it, expect, vi, beforeEach } from "vitest"

vi.mock("server-only", () => ({}))

vi.mock("next/link", () => ({
  default: ({ children, href, ...rest }: { children: React.ReactNode; href: string } & Record<string, unknown>) => (
    <a href={href} {...rest}>{children}</a>
  ),
}))

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND")
  },
  usePathname: () => "/trips/trip-123/submissions",
}))

vi.mock("@/domains/trips/services/trip-groups", () => ({
  getTripGroup: vi.fn(),
}))

vi.mock("@/domains/leads/services/submissions", () => ({
  getStats: vi.fn().mockResolvedValue({ total: 0, won: 0, conversionRate: 0, partySizeSum: 0 }),
}))

vi.mock("../_components/trip-editorial-header", () => ({
  TripEditorialHeader: ({ trip }: { trip: { id: string; name: string } }) => (
    <div data-testid="trip-header">{trip.name}</div>
  ),
}))

import { render, screen } from "@testing-library/react"
import { getTripGroup } from "@/domains/trips/services/trip-groups"
import { getStats } from "@/domains/leads/services/submissions"
import TripLayout from "../layout"

describe("TripLayout tab navigation (regression: dogfood bug #10 — tabs must use real routes)", () => {
  beforeEach(() => {
    vi.mocked(getStats).mockReset()
    vi.mocked(getStats).mockResolvedValue({
      total: 0,
      won: 0,
      conversionRate: 0,
      partySizeSum: 0,
    })
  })

  it("renders tabs that point to real /trips/[id]/<tab> routes, not ?tab= query params", async () => {
    vi.mocked(getTripGroup).mockResolvedValue({
      id: "trip-123",
      name: "Trip Test",
    } as never)

    const layout = await TripLayout({
      children: <div>child</div>,
      params: Promise.resolve({ tripId: "trip-123" }),
    })
    render(layout)

    const navLinks = screen.getAllByRole("link")
    const hrefs = navLinks.map((a) => a.getAttribute("href"))

    // Resumo tab should be the bare trip route
    expect(hrefs).toContain("/trips/trip-123")

    // The other tabs should be REAL sub-routes, not ?tab= query params
    expect(hrefs).toContain("/trips/trip-123/form")
    expect(hrefs).toContain("/trips/trip-123/submissions")
    expect(hrefs).toContain("/trips/trip-123/settings")

    // Bug #10: ensure no ?tab= query params exist
    const tabQueryLinks = hrefs.filter((h) => h && h.includes("?tab="))
    expect(tabQueryLinks).toEqual([])

    // Terminology: the leads tab is labeled "Interessados" (not "Submissões")
    expect(screen.getByRole("link", { name: "Interessados" })).toBeInTheDocument()
    expect(screen.queryByRole("link", { name: "Submissões" })).not.toBeInTheDocument()

    // Info-architecture: the editor tab is labeled "Editar" (not "Detalhes"
    // or "Configurações") — the surface holds the editable schema, not a
    // read-only details view, so the label should say what it does.
    expect(screen.getByRole("link", { name: "Editar" })).toBeInTheDocument()
    expect(screen.queryByRole("link", { name: "Detalhes" })).not.toBeInTheDocument()
    expect(screen.queryByRole("link", { name: "Configurações" })).not.toBeInTheDocument()

    // Info-architecture follows the management workflow: Resumo → Interessados → Formulário público → Editar.
    const labels = navLinks.map((a) => a.textContent)
    expect(labels).toEqual(["Resumo", "Interessados", "Formulário público", "Editar"])

    // Active state: the current pathname (/submissions) marks the Interessados tab as current
    const interessadosTab = screen.getByRole("link", { name: "Interessados" })
    expect(interessadosTab).toHaveAttribute("aria-current", "page")

    // When stats.total is 0 (the beforeEach default), no count badge
    // is rendered on the Interessados tab — the section is empty;
    // showing "· 0" would add noise to the navigation chrome.
    expect(screen.queryByTestId("nav-tab-count")).not.toBeInTheDocument()
  })

  it("renders the Interessados count in mono (· N) when stats.total > 0", async () => {
    // The TripTabs → NavTabs migration preserves the count affordance
    // via the new `count?: number` field on `NavTabItem`. When
    // stats.total > 0 the Interessados tab shows "· N" in mono, so
    // agents can see lead volume at a glance. Zero or undefined
    // counts recede (the section is empty; showing "· 0" adds noise).
    vi.mocked(getTripGroup).mockResolvedValue({
      id: "trip-123",
      name: "Trip Test",
    } as never)
    vi.mocked(getStats).mockResolvedValue({
      total: 9,
      won: 0,
      conversionRate: 0,
      partySizeSum: 0,
    })

    const layout = await TripLayout({
      children: <div>child</div>,
      params: Promise.resolve({ tripId: "trip-123" }),
    })
    render(layout)

    const count = screen.getByTestId("nav-tab-count")
    expect(count).toBeInTheDocument()
    expect(count.textContent).toBe("· 9")
  })
})
