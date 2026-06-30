// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"
import { OnboardingChecklist, type OnboardingStep } from "../onboarding-checklist"

afterEach(cleanup)

const steps: OnboardingStep[] = [
  { label: "Crie sua primeira viagem", done: true, href: "/trips/new" },
  { label: "Publique sua viagem", done: false, href: "/trips" },
  { label: "Capture interessados", done: false, href: "/trips" },
]

describe("<OnboardingChecklist />", () => {
  it("renders the title and one row per step", () => {
    render(<OnboardingChecklist steps={steps} />)
    expect(screen.getByText(/próximos passos/i)).toBeInTheDocument()
    expect(screen.getByText("Crie sua primeira viagem")).toBeInTheDocument()
    expect(screen.getByText("Publique sua viagem")).toBeInTheDocument()
    expect(screen.getByText("Capture interessados")).toBeInTheDocument()
  })

  it("marks done steps with a check icon and completed affordance", () => {
    render(<OnboardingChecklist steps={steps} />)
    const done = screen.getByText("Crie sua primeira viagem").closest("li")!
    expect(done.querySelector("[data-testid='step-done']")).not.toBeNull()
    const pending = screen.getByText("Publique sua viagem").closest("li")!
    expect(pending.querySelector("[data-testid='step-pending']")).not.toBeNull()
  })

  it("links pending steps to their href (deep-linkable next action)", () => {
    render(<OnboardingChecklist steps={steps} />)
    const link = screen.getByRole("link", { name: /publique sua viagem/i })
    expect(link).toHaveAttribute("href", "/trips")
  })

  it("renders nothing when all steps are done", () => {
    const { container } = render(
      <OnboardingChecklist
        steps={steps.map((s) => ({ ...s, done: true }))}
      />
    )
    expect(container.firstChild).toBeNull()
  })
})
