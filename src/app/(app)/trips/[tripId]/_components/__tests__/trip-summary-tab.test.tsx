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

describe("TripSummaryTab — eyebrow dedupe (docs/design.md §6 Don't, slice 5)", () => {
  // The locked eyebrow class for this screen uses text-[10px] (the
  // hero metric tier) instead of [11px] (the form tier elsewhere).
  // We count elements that carry all the marker tokens so the
  // assertion targets the post-fix contract precisely.
  const trackedEyebrowTokens = [
    "text-[10px]",
    "font-semibold",
    "uppercase",
    "tracking-[0.2em]",
    "text-muted-foreground",
  ] as const

  function countTrackedEyebrows(container: HTMLElement): number {
    const all = container.querySelectorAll("[class]")
    let count = 0
    for (const el of Array.from(all)) {
      const cn = String(el.className ?? "")
      if (trackedEyebrowTokens.every((tok) => cn.includes(tok))) count++
    }
    return count
  }

  it("keeps exactly one tracked eyebrow on the screen (the hero metric label)", () => {
    const { container } = render(<TripSummaryTab {...props} />)
    // INTENTIONAL SCREEN-WIDE LOCK: this assertion intentionally
    // pins the count of tracked eyebrows across the whole rendered
    // TripSummaryTab to exactly 1 (the Ocupação hero-metric label).
    // Pre-fix: 3 tracked eyebrows (Ocupação + Receita confirmada +
    // Link público). Post-fix: 1 (only "Ocupação" keeps the
    // tracked class; the right-rail labels are Manrope group
    // labels per the slice 5.3 plan). If a future surface re-adds
    // a tracked eyebrow to this screen (or drops the Ocupação
    // one), this test must turn red — the slice-5 dedupe contract
    // is "at most one tracked eyebrow per logical section / per
    // screen surface", and this test is the screen-level
    // regression guard.
    expect(countTrackedEyebrows(container)).toBe(1)
  })

  it("keeps the Ocupação eyebrow on the hero metric (tracked, hero tier)", () => {
    const { container } = render(<TripSummaryTab {...props} />)
    const label = container.querySelector("div.text-\\[10px\\]")
    expect(label).not.toBeNull()
    expect(label?.textContent).toBe("Ocupação")
    const cn = String(label?.className ?? "")
    expect(cn).toContain("text-[10px]")
    expect(cn).toContain("font-semibold")
    expect(cn).toContain("uppercase")
    expect(cn).toContain("tracking-[0.2em]")
  })

  it("renders the 'Receita confirmada' label as a Manrope group label (not tracked)", () => {
    const { container } = render(<TripSummaryTab {...props} />)
    const label = Array.from(container.querySelectorAll("p")).find(
      (el) => el.textContent === "Receita confirmada"
    )
    expect(label).not.toBeNull()
    const cn = String(label?.className ?? "")
    expect(cn).not.toContain("text-[10px]")
    expect(cn).not.toContain("font-semibold")
    expect(cn).not.toContain("uppercase")
    expect(cn).not.toContain("tracking-[0.2em]")
    expect(cn).toContain("text-sm")
    expect(cn).toContain("font-medium")
    expect(cn).toContain("text-muted-foreground")
  })

  it("renders the 'Link público' label as a Manrope group label (not tracked)", () => {
    const { container } = render(<TripSummaryTab {...props} />)
    const label = Array.from(container.querySelectorAll("p")).find(
      (el) => el.textContent === "Link público"
    )
    expect(label).not.toBeNull()
    const cn = String(label?.className ?? "")
    expect(cn).not.toContain("text-[10px]")
    expect(cn).not.toContain("font-semibold")
    expect(cn).not.toContain("uppercase")
    expect(cn).not.toContain("tracking-[0.2em]")
    expect(cn).toContain("text-sm")
    expect(cn).toContain("font-medium")
    expect(cn).toContain("text-muted-foreground")
  })
})
