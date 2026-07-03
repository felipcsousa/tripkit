// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest"
import { render, cleanup } from "@testing-library/react"
import type { TripGroupStatus } from "@/domains/trips"
import { TripSummaryTab } from "../trip-summary-tab"

afterEach(() => cleanup())

const props = {
  tripName: "BATATA COM ARROZ",
  destination: "araguari",
  statusLabel: "Captando",
  status: "capturing" as const,
  totalSpots: 20,
  slotsFilled: 10,
  pricePerPersonCents: 4131241,
  projectedRevenueCents: 82624820,
  closedRevenueCents: 80000000,
  perdidosCount: 7,
  perdidosMotivoLabel: "preço",
  distribution: [
    { label: "Novo", count: 0 },
    { label: "Contactado", count: 0 },
    { label: "Em negociação", count: 0 },
    { label: "Ganho", count: 2, revenueCents: 80000000 },
    { label: "Perdido", count: 7, motivo: "preço" },
  ],
  publicHref: "/f/batata-agency/batata",
}

describe("TripSummaryTab", () => {
  it("renders trip name in display font", () => {
    const { getByText } = render(<TripSummaryTab {...props} />)
    const name = getByText("BATATA COM ARROZ")
    expect(name.className).toContain("font-display")
  })

  it("renders ocupacao hero value in mono font", () => {
    const { container } = render(<TripSummaryTab {...props} />)
    const heroValue = container.querySelector(".text-8xl")
    expect(heroValue?.className).toContain("font-mono")
  })

  it("renders perdidos insight callout with terracota border", () => {
    const { container } = render(<TripSummaryTab {...props} />)
    const callout = container.querySelector("aside")
    expect(callout?.className).toContain("border-accent-terracota-line")
  })

  it("renders distribution section title in display font", () => {
    const { getByText } = render(<TripSummaryTab {...props} />)
    const title = getByText("Distribuição por status")
    expect(title.className).toContain("font-display")
  })

  it("renders Ganho bar with foreground fill (not yellow)", () => {
    const { container } = render(<TripSummaryTab {...props} />)
    const bars = container.querySelectorAll(".h-1\\.5 > div")
    const ganhoBar = Array.from(bars).find((b) =>
      b.className.includes("bg-foreground")
    )
    expect(ganhoBar).toBeTruthy()
  })

  it("renders Perdido bar with terracota fill", () => {
    const { container } = render(<TripSummaryTab {...props} />)
    const bars = container.querySelectorAll(".h-1\\.5 > div")
    const perdidoBar = Array.from(bars).find((b) =>
      b.className.includes("bg-accent-terracota")
    )
    expect(perdidoBar).toBeTruthy()
  })

  it("shows 'Compartilhar link público' for capturing status", () => {
    const { getByText } = render(<TripSummaryTab {...props} status="capturing" />)
    expect(getByText("Compartilhar link público")).toBeTruthy()
  })

  it("hides 'Compartilhar link público' for closed status", () => {
    const { queryByText } = render(<TripSummaryTab {...props} status="closed" />)
    expect(queryByText("Compartilhar link público")).toBeNull()
  })

  it("hides 'Compartilhar link público' for draft status", () => {
    const { queryByText } = render(<TripSummaryTab {...props} status="draft" />)
    expect(queryByText("Compartilhar link público")).toBeNull()
  })

  it("shows publish CTA for draft status", () => {
    const { getByText } = render(<TripSummaryTab {...props} status="draft" />)
    expect(getByText("Publicar viagem")).toBeTruthy()
  })

  it("shows 'Viagem encerrada' copy for closed status", () => {
    const { container } = render(<TripSummaryTab {...props} status="closed" />)
    expect(container.textContent).toMatch(/encerrada|conclu/i)
  })
})
