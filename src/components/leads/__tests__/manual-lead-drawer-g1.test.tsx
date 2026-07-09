// @vitest-environment jsdom

import { describe, it, expect, vi, afterEach } from "vitest"
import { cleanup, render, screen } from "@testing-library/react"

vi.mock("@/hooks/use-media-query", () => ({
  useMediaQuery: vi.fn().mockReturnValue(false),
}))

vi.mock("@/domains/leads/actions", () => ({
  createManualLeadAction: vi.fn().mockResolvedValue({ ok: true }),
}))

import { ManualLeadDrawer } from "../manual-lead-drawer"

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

// G1 — Yellow scarcity: the header icon circle in the manual lead drawer is
// purely a decorative affordance, not a primary CTA. It must NOT use
// `bg-primary/10 text-primary`. Use warm muted + foreground instead.
// See docs/design.md "Passport Yellow Rule".
describe("ManualLeadDrawer — class contract: yellow scarcity (G1)", () => {
  it("header icon circle does NOT use bg-primary/10 text-primary", () => {
    render(
      <ManualLeadDrawer
        open={true}
        onOpenChange={vi.fn()}
        tripGroupId="tg-1"
      />,
    )
    // Scope the assertion to the icon-circle DOM node. Primary CTAs
    // elsewhere in the drawer (the "Criar lead" submit button) are
    // intentionally yellow per design.md and must remain so — the
    // bg-primary\W*text-primary regex would false-positive on them.
    // The Sheet renders into a Portal, so the icon circle lives on
    // document.body rather than the rendered-from container.
    const iconCircle = document.body.querySelector(
      "[data-slot='manual-lead-icon-circle']",
    )
    expect(iconCircle).not.toBeNull()
    const cls = iconCircle!.className
    expect(cls).not.toMatch(/\bbg-primary\b/)
    expect(cls).not.toMatch(/\btext-primary\b/)
  })

  it("header icon circle uses warm muted styling (bg-muted + text-foreground)", () => {
    // Pairing assertion: if we forbid bg-primary/10, we should require a
    // structural replacement token. The Sheet portals into document.body
    // (see sheet.tsx SheetPortal), so we query document.body here.
    render(
      <ManualLeadDrawer
        open={true}
        onOpenChange={vi.fn()}
        tripGroupId="tg-1"
      />,
    )
    const iconCircle = document.body.querySelector("[data-slot='manual-lead-icon-circle']")
    expect(iconCircle).not.toBeNull()
    const cls = iconCircle!.className
    expect(cls).toMatch(/\bbg-muted\b/)
    expect(cls).toMatch(/\btext-foreground\b/)
  })

  it("preserves form behavior (the fixed contact fields still render)", () => {
    // Regression guard: only the icon circle styling changes; form fields
    // and submit/cancel buttons must remain identical.
    render(
      <ManualLeadDrawer
        open={true}
        onOpenChange={vi.fn()}
        tripGroupId="tg-1"
      />,
    )
    expect(screen.getByLabelText(/nome completo/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/telefone/i)).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /cancelar/i })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /criar lead/i })).toBeInTheDocument()
  })

  it("keeps the 'Criar lead' submit CTA on Passport Yellow (bg-primary)", () => {
    // Positive lock for create CTA yellow scarcity — icon chrome may
    // demote; the create button must stay primary.
    render(
      <ManualLeadDrawer
        open={true}
        onOpenChange={vi.fn()}
        tripGroupId="tg-1"
      />,
    )
    const cta = screen.getByRole("button", { name: /criar lead/i })
    expect(cta.className).toMatch(/\bbg-primary\b/)
  })
})
