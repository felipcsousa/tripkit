// @vitest-environment jsdom

import { describe, it, expect, afterEach } from "vitest"
import { cleanup, render } from "@testing-library/react"

import { Panel } from "@/components/ui/panel"

describe("Panel — Flat-By-Default rule (docs/design.md §4)", () => {
  afterEach(cleanup)

  it("does not render any shadow-* utility on the outer section", () => {
    const { container } = render(
      <Panel title="Viagens">
        <p>conteúdo</p>
      </Panel>
    )
    const section = container.querySelector("section")
    expect(section).not.toBeNull()
    const className = section!.className
    expect(className).not.toMatch(/\bshadow-/)
  })

  it("does not render any shadow-* utility on any descendant element", () => {
    const { container } = render(
      <Panel title="Viagens">
        <p>conteúdo</p>
      </Panel>
    )
    const elementsWithShadow = container.querySelectorAll("[class*='shadow-']")
    expect(elementsWithShadow).toHaveLength(0)
  })
})

describe("Panel — contained-surface header separator", () => {
  afterEach(cleanup)

  it("uses border-b border-border-subtle on the contained-surface header", () => {
    const { container } = render(
      <Panel title="Viagens" counter={3}>
        <p>conteúdo</p>
      </Panel>
    )
    const header = container.querySelector("header")
    expect(header).not.toBeNull()
    expect(header!.className).toContain("border-b")
    expect(header!.className).toContain("border-border-subtle")
  })

  it("does not use border-border-hairline on the header (hairline is reserved for content sections)", () => {
    const { container } = render(
      <Panel title="Viagens" counter={3}>
        <p>conteúdo</p>
      </Panel>
    )
    const header = container.querySelector("header")
    expect(header).not.toBeNull()
    expect(header!.className).not.toContain("border-border-hairline")
  })
})

describe("Panel — header gating", () => {
  afterEach(cleanup)

  it("renders no <header> when no header props are passed", () => {
    const { container } = render(
      <Panel>
        <p>conteúdo</p>
      </Panel>
    )
    expect(container.querySelector("header")).toBeNull()
  })

  it("renders a <header> when only description is provided", () => {
    const { container } = render(
      <Panel description="legenda auxiliar">
        <p>conteúdo</p>
      </Panel>
    )
    expect(container.querySelector("header")).not.toBeNull()
  })
})

describe("Panel — action alignment", () => {
  afterEach(cleanup)

  it("right-aligns the action slot with ml-auto justify-end", () => {
    const { container } = render(
      <Panel title="Status" action={<button type="button">Mudar status</button>}>
        <p>conteúdo</p>
      </Panel>
    )
    const action = container.querySelector("[data-slot='panel-action']")
    expect(action).not.toBeNull()
    expect(action!.className).toMatch(/ml-auto/)
    expect(action!.className).toMatch(/justify-end/)
  })
})
