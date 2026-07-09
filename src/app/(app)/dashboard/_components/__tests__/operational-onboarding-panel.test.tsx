// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest"
import { cleanup, render, screen } from "@testing-library/react"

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

describe("OperationalOnboardingPanel", () => {
  afterEach(cleanup)

  it("renders null when every milestone is complete (currentMilestone === 'complete')", () => {
    const state = makeState({
      currentMilestone: "complete",
      nextAction: null,
    })
    const { container } = render(<OperationalOnboardingPanel state={state} />)
    expect(container.firstChild).toBeNull()
  })

  it("renders a Panel-like section with the next-action verb as the title", () => {
    const state = makeState({
      currentMilestone: "firstTrip",
      nextAction: {
        label: "Crie sua primeira viagem",
        href: "/trips/new",
        testId: "next-action-first-trip",
      },
    })
    render(<OperationalOnboardingPanel state={state} />)
    const heading = screen.getByRole("heading", {
      level: 2,
      name: "Crie sua primeira viagem",
    })
    expect(heading).toBeInTheDocument()
  })

  it("renders a PanelActionLink with the next-action href and testId", () => {
    const state = makeState({
      currentMilestone: "firstPublishedTrip",
      nextAction: {
        label: "Publique sua viagem",
        href: "/trips",
        testId: "next-action-first-published-trip",
      },
    })
    render(<OperationalOnboardingPanel state={state} />)
    const link = screen.getByTestId("next-action-first-published-trip")
    expect(link.tagName).toBe("A")
    expect(link).toHaveAttribute("href", "/trips")
  })

  it("preserves the deep-link query string (?submission=...) on the next-action href", () => {
    const state = makeState({
      currentMilestone: "firstQualifiedLead",
      nextAction: {
        label: "Confirme seu primeiro viajante",
        href: "/trips/trip-42/submissions?submission=sub-abc",
        testId: "next-action-first-qualified-lead",
      },
    })
    render(<OperationalOnboardingPanel state={state} />)
    const link = screen.getByTestId("next-action-first-qualified-lead")
    expect(link).toHaveAttribute(
      "href",
      "/trips/trip-42/submissions?submission=sub-abc"
    )
  })

  it("uses stable testId per milestone on the next-action affordance", () => {
    const state = makeState({
      currentMilestone: "firstPaymentPlan",
      nextAction: {
        label: "Crie seu primeiro plano",
        href: "/trips/trip-1/submissions",
        testId: "next-action-first-payment-plan",
      },
    })
    render(<OperationalOnboardingPanel state={state} />)
    expect(
      screen.getByTestId("next-action-first-payment-plan")
    ).toBeInTheDocument()
  })

  it("exposes an accessible name on the next-action link (text content)", () => {
    const state = makeState({
      currentMilestone: "firstCapturedLead",
      nextAction: {
        label: "Qualifique seu primeiro lead",
        href: "/trips/trip-1/submissions",
        testId: "next-action-first-captured-lead",
      },
    })
    render(<OperationalOnboardingPanel state={state} />)
    const link = screen.getByTestId("next-action-first-captured-lead")
    expect(link.textContent?.trim().length).toBeGreaterThan(0)
    expect(link).toHaveAccessibleName(link.textContent?.trim() ?? "")
  })

  it("meets mobile touch-target sizing (min-h-11) on the next-action link", () => {
    const state = makeState({
      currentMilestone: "firstTrip",
      nextAction: {
        label: "Crie sua primeira viagem",
        href: "/trips/new",
        testId: "next-action-first-trip",
      },
    })
    render(<OperationalOnboardingPanel state={state} />)
    const link = screen.getByTestId("next-action-first-trip")
    expect(link.className).toContain("min-h-11")
  })

  it("does not introduce any href=\"#\" placeholder (authenticated composition rule)", () => {
    const state = makeState()
    const { container } = render(<OperationalOnboardingPanel state={state} />)
    expect(container.innerHTML).not.toMatch(/href="#"/)
  })
})