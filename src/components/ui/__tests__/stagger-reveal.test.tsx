// @vitest-environment jsdom
import { describe, it, expect } from "vitest"
import { render, screen } from "@testing-library/react"
import { StaggerReveal, StaggerRevealItem } from "../stagger-reveal"

describe("<StaggerReveal /> + <StaggerRevealItem />", () => {
  it("always renders children into the DOM (stagger is visual only)", () => {
    render(
      <StaggerReveal>
        <StaggerRevealItem>
          <p>child-a</p>
        </StaggerRevealItem>
        <StaggerRevealItem>
          <p>child-b</p>
        </StaggerRevealItem>
      </StaggerReveal>
    )
    expect(screen.getByText("child-a")).toBeInTheDocument()
    expect(screen.getByText("child-b")).toBeInTheDocument()
  })

  it("StaggerRevealItem renders standalone (no parent) without throwing", () => {
    render(
      <StaggerRevealItem>
        <span>standalone</span>
      </StaggerRevealItem>
    )
    expect(screen.getByText("standalone")).toBeInTheDocument()
  })
})
