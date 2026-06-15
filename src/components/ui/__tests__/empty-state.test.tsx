// @vitest-environment jsdom

import { describe, it, expect, afterEach } from "vitest"
import { cleanup, render, screen } from "@testing-library/react"

import { EmptyState } from "@/components/ui/empty-state"

const FORBIDDEN_EMOJI = ["🌎", "🚀", "✨", "🎉", "🔥"]

describe("EmptyState", () => {
  afterEach(cleanup)

  it("renders the title", () => {
    render(<EmptyState title="Nenhuma viagem ainda" />)
    expect(
      screen.getByText("Nenhuma viagem ainda")
    ).toBeInTheDocument()
  })

  it("renders the description when provided", () => {
    render(
      <EmptyState
        title="Nenhuma viagem"
        description="Crie sua primeira viagem para começar."
      />
    )
    expect(
      screen.getByText("Crie sua primeira viagem para começar.")
    ).toBeInTheDocument()
  })

  it("renders the icon container when icon is provided", () => {
    render(
      <EmptyState
        title="Nenhuma viagem"
        icon={<span data-testid="empty-icon" />}
      />
    )
    const icon = screen.getByTestId("empty-icon")
    const container = icon.parentElement
    expect(container).not.toBeNull()
    expect(container!.className).toContain("size-9")
    expect(container!.className).toContain("rounded-lg")
    expect(container!.className).toContain("border-dashed")
  })

  it("does not render the icon container when icon is not provided", () => {
    const { container } = render(<EmptyState title="Nenhuma viagem" />)
    expect(container.querySelector(".size-9")).toBeNull()
  })

  it("renders the action node when provided", () => {
    render(
      <EmptyState
        title="Nenhuma viagem"
        action={<button type="button">Criar primeira viagem</button>}
      />
    )
    expect(
      screen.getByRole("button", { name: "Criar primeira viagem" })
    ).toBeInTheDocument()
  })

  it("does not render the action wrapper when no action is provided", () => {
    const { container } = render(<EmptyState title="Nenhuma viagem" />)
    const wrappers = container.querySelectorAll(".flex-wrap")
    expect(wrappers).toHaveLength(0)
  })

  it("applies the locked wrapper className", () => {
    const { container } = render(<EmptyState title="Nenhuma viagem" />)
    const wrapper = container.firstElementChild
    expect(wrapper).not.toBeNull()
    expect(wrapper!.className).toContain("rounded-xl")
    expect(wrapper!.className).toContain("border-dashed")
    expect(wrapper!.className).toContain("bg-surface-secondary")
  })

  it("does not render any emoji glyphs in its output", () => {
    const { container } = render(
      <EmptyState
        title="Nenhuma viagem"
        description="Crie sua primeira viagem para começar."
        icon={<span data-testid="empty-icon" />}
        action={<button type="button">Criar</button>}
      />
    )
    const html = container.innerHTML
    for (const glyph of FORBIDDEN_EMOJI) {
      expect(html).not.toContain(glyph)
    }
  })
})
