// @vitest-environment jsdom

import { describe, it, expect, afterEach } from "vitest"
import { cleanup, render, screen } from "@testing-library/react"

import { DashboardChecklist } from "../dashboard-checklist"
import type { OnboardingStep } from "@/domains/dashboard"

afterEach(() => {
  cleanup()
})

const steps: OnboardingStep[] = [
  { label: "Crie sua primeira viagem", done: true, href: "/trips/new" },
  { label: "Publique sua viagem", done: false, href: "/trips" },
  { label: "Capture interessados", done: false, href: "/trips" },
  { label: "Confirme seu primeiro viajante", done: false, href: "/travelers" },
]

describe("DashboardChecklist", () => {
  it("renders the checklist with the title and completed counter", () => {
    render(<DashboardChecklist title="Próximos passos" steps={steps} />)
    expect(screen.getByText("Próximos passos")).toBeInTheDocument()
    expect(screen.getByText("1")).toBeInTheDocument()
    expect(screen.getByText("4")).toBeInTheDocument()
    expect(screen.getByText(/concluíd/i)).toBeInTheDocument()
  })

  it("renders the active step's row with the Acessar button", () => {
    render(<DashboardChecklist title="Próximos passos" steps={steps} />)
    // base-ui's Button sets role="button" on the underlying <a>.
    const button = screen.getByRole("button", { name: /acessar/i })
    expect(button).toHaveAttribute("href", "/trips")
  })
})

// G1 — Yellow scarcity: the active row's wash must NOT be Passport Yellow
// (bg-primary/10). Use a warm muted surface instead, so the yellow reads as
// creation CTAs only. See docs/design.md "Passport Yellow Rule".
describe("DashboardChecklist — class contract: yellow scarcity (G1)", () => {
  it("active row does NOT use bg-primary/10 wash", () => {
    const { container } = render(
      <DashboardChecklist title="Próximos passos" steps={steps} />,
    )
    // Each step row carries `flex items-center gap-4 border-t ... py-3.5`.
    // Walk every direct row and assert the forbidden wash class is absent.
    const rows = container.querySelectorAll(".flex.items-center.gap-4.border-t")
    expect(rows.length).toBeGreaterThan(0)
    rows.forEach((row) => {
      expect(row.className).not.toMatch(/\bbg-primary\/10\b/)
    })
  })

  it("active row uses a warm muted (bg-muted) wash instead", () => {
    // Sanity pairing: if we forbid bg-primary/10, we should require the
    // replacement to be visible somewhere in the checklist.
    const { container } = render(
      <DashboardChecklist title="Próximos passos" steps={steps} />,
    )
    const html = container.innerHTML
    // We accept bg-muted (warm muted) as the structural replacement.
    expect(html).toMatch(/\bbg-muted\b/)
    // And we assert the original yellow wash is gone.
    expect(html).not.toMatch(/\bbg-primary\/10\b/)
  })
})
