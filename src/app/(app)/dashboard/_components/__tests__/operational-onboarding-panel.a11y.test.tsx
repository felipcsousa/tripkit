// @vitest-environment jsdom

import { describe, it, expect, afterEach } from "vitest"
import { cleanup, render, screen } from "@testing-library/react"
import { axe } from "vitest-axe"

import type {
  OperationalOnboardingState,
  OperationalNextAction,
} from "@/domains/dashboard"
import { OperationalOnboardingPanel } from "../operational-onboarding-panel"

function makeState(
  overrides: Partial<OperationalOnboardingState> = {}
): OperationalOnboardingState {
  const nextAction: OperationalNextAction = {
    label: "Crie sua primeira viagem",
    href: "/trips/new",
    testId: "next-action-first-trip",
  }
  return {
    currentMilestone: "firstTrip",
    milestones: {
      firstTrip: {
        done: false,
        label: "Primeira viagem",
        href: "/trips/new",
      },
      firstPublishedTrip: {
        done: false,
        label: "Primeira viagem publicada",
        href: "/trips",
      },
      firstCapturedLead: {
        done: false,
        label: "Primeiro lead capturado",
        href: "/trips/trip-1/submissions",
      },
      firstQualifiedLead: {
        done: false,
        label: "Primeiro lead qualificado",
        href: "/trips/trip-1/submissions",
      },
      firstWonLead: {
        done: false,
        label: "Primeiro lead ganho",
        href: "/trips/trip-1/submissions",
      },
      firstPaymentPlan: {
        done: false,
        label: "Primeiro plano de pagamento",
        href: "/trips/trip-1/submissions",
      },
    },
    nextAction,
    ...overrides,
  }
}

afterEach(() => cleanup())

/**
 * Accessibility regression suite for the operational-onboarding panel.
 *
 * Locks the panel against the locked design rules from AGENTS.md
 * (Authenticated App Composition) and the a11y invariants the slice-B
 * component already satisfies via `PanelActionLink`. The current
 * component already passes every assertion here; this file exists to
 * catch future regressions (focus class removal, name loss, anchor
 * regression) without re-deciding the contract.
 */
describe("OperationalOnboardingPanel a11y", () => {
  it("has no axe violations on the default incomplete-milestone render", async () => {
    const { container } = render(<OperationalOnboardingPanel state={makeState()} />)
    const results = await axe(container)
    expect(results).toHaveNoViolations()
  })

  it("renders nothing (and therefore no violations) when currentMilestone is 'complete'", async () => {
    const state = makeState({
      currentMilestone: "complete",
      nextAction: null,
    })
    const { container } = render(<OperationalOnboardingPanel state={state} />)
    // The component renders `null` — `firstChild` is null and the
    // container has no descendants.
    expect(container.firstChild).toBeNull()
    expect(container.children.length).toBe(0)
    // Axe has nothing to scan; running it on an empty container is a
    // no-op that still must not throw.
    const results = await axe(container)
    expect(results).toHaveNoViolations()
  })

  it("the next-action link has a visible focus class (focus-visible:ring-*)", () => {
    render(<OperationalOnboardingPanel state={makeState()} />)
    const link = screen.getByTestId("next-action-first-trip")
    // The PanelActionLink primitive contributes
    // `focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring`
    // — pin both the utility family and the explicit ring-* tokens so
    // any future primitive regression is caught here.
    expect(link.className).toContain("focus-visible:ring-2")
    expect(link.className).toContain("focus-visible:ring-ring")
  })

  it("the next-action link is keyboard-focusable (rendered as <a>)", () => {
    render(<OperationalOnboardingPanel state={makeState()} />)
    const link = screen.getByTestId("next-action-first-trip")
    expect(link.tagName).toBe("A")
    // Native <a href> is part of the keyboard focus order by default;
    // assert the structural contract that keeps it focusable (a real
    // <a> with an href and no `tabindex=-1`).
    expect(link).not.toHaveAttribute("tabindex", "-1")
    expect(link).toHaveAttribute("href", "/trips/new")
  })

  it("exposes an accessible name equal to nextAction.label", () => {
    const label = "Qualifique seu primeiro lead"
    const state = makeState({
      currentMilestone: "firstCapturedLead",
      nextAction: {
        label,
        href: "/trips/trip-1/submissions",
        testId: "next-action-first-captured-lead",
      },
    })
    render(<OperationalOnboardingPanel state={state} />)
    const link = screen.getByTestId("next-action-first-captured-lead")
    // Per plan §E.2 the link's accessible name must equal the
    // nextAction.label (not the milestone label, not the panel title).
    expect(link).toHaveAccessibleName(label)
  })

  it("the wrapping section is named for screen readers (aria-label = 'Próximo passo operacional: <milestone>')", () => {
    render(<OperationalOnboardingPanel state={makeState()} />)
    const region = screen.getByRole("region", {
      name: /Próximo passo operacional: Primeira viagem/,
    })
    expect(region).toBeInTheDocument()
  })

  it("does not introduce any href=\"#\" placeholder (authenticated composition rule)", () => {
    const { container } = render(<OperationalOnboardingPanel state={makeState()} />)
    expect(container.innerHTML).not.toMatch(/href="#"/)
  })
})
