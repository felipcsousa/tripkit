// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest"
import { cleanup, render, screen } from "@testing-library/react"
import {
  Progress,
  ProgressLabel,
  ProgressValue,
} from "../progress"

afterEach(cleanup)

describe("<Progress /> primitives", () => {
  it("renders root, track, indicator, label, and value when composed", () => {
    render(
      <Progress value={40}>
        <ProgressLabel>Carregando</ProgressLabel>
        <ProgressValue />
      </Progress>,
    )
    expect(screen.getByText("Carregando")).toBeInTheDocument()
    expect(document.querySelector("[data-slot='progress']")).not.toBeNull()
    expect(
      document.querySelector("[data-slot='progress-track']"),
    ).not.toBeNull()
    expect(
      document.querySelector("[data-slot='progress-indicator']"),
    ).not.toBeNull()
    expect(screen.getByText("40%")).toBeInTheDocument()
  })
})

// G1 — Yellow scarcity: progress indicator default color must be a structural
// ink/foreground or muted token, never Passport Yellow. The component is
// consumed wherever progress is shown (settings pipeline, drawings, etc.)
// and yellow here would dilute primary CTAs.
// See docs/design.md "Passport Yellow Rule".
describe("Progress — class contract: yellow scarcity (G1)", () => {
  it("composed Progress root's indicator does NOT use bg-primary", () => {
    const { container } = render(<Progress value={30} />)
    const indicator = container.querySelector("[data-slot='progress-indicator']")
    expect(indicator).not.toBeNull()
    expect(indicator!.className).not.toMatch(/\bbg-primary\b/)
  })

  it("composed Progress root's indicator uses an acceptable structural token", () => {
    const { container } = render(<Progress value={30} />)
    const indicator = container.querySelector("[data-slot='progress-indicator']")
    expect(indicator).not.toBeNull()
    const cls = indicator!.className
    // Acceptable structural tokens: bg-foreground / bg-foreground\/<alpha>
    // or muted. We forbid bg-primary specifically.
    const isAcceptable =
      /\bbg-foreground(\b|\/)/.test(cls) || /\bbg-muted\b/.test(cls)
    expect(isAcceptable).toBe(true)
  })

  it("ProgressIndicator's className (when wrapped in ProgressRoot) carries no bg-primary across multiple values", () => {
    // Multiple values help catch conditional styling regressions.
    for (const value of [0, 30, 75, 100]) {
      const { container, unmount } = render(<Progress value={value} />)
      const indicator = container.querySelector(
        "[data-slot='progress-indicator']",
      )
      expect(indicator).not.toBeNull()
      expect(indicator!.className).not.toMatch(/\bbg-primary\b/)
      unmount()
    }
  })

  it("defaults data-tone to structural on the composed indicator", () => {
    const { container } = render(<Progress value={50} />)
    const indicator = container.querySelector("[data-slot='progress-indicator']")
    expect(indicator?.getAttribute("data-tone")).toBe("structural")
  })
})
