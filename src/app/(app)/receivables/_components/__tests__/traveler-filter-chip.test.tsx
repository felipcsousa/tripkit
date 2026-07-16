// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"

vi.mock("next/link", () => ({
  default: ({
    children,
    href,
    ...rest
  }: {
    children: React.ReactNode
    href: string
  } & React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))

import { TravelerFilterChip } from "../traveler-filter-chip"

afterEach(cleanup)

describe("<TravelerFilterChip />", () => {
  it("renders the traveler full name in the chip label", () => {
    const { container } = render(
      <TravelerFilterChip
        travelerName="Maria Silva"
        clearHref="/receivables"
      />,
    )
    // The label is split across two nodes (lead-in + bolded name),
    // so assert against the container's flattened text.
    const chip = screen.getByTestId("traveler-filter-chip")
    expect(chip.textContent).toMatch(/filtrando por/i)
    expect(chip.textContent).toMatch(/maria silva/i)
    expect(container).toBeInTheDocument()
  })

  it("renders a Limpar link that clears the traveler filter", () => {
    render(
      <TravelerFilterChip
        travelerName="Maria Silva"
        clearHref="/receivables"
      />,
    )
    const link = screen.getByRole("link", { name: /limpar/i })
    expect(link).toHaveAttribute("href", "/receivables")
  })

  it("preserves the period query param in the clear href", () => {
    render(
      <TravelerFilterChip
        travelerName="Maria Silva"
        clearHref="/receivables?period=next30"
      />,
    )
    const link = screen.getByRole("link", { name: /limpar/i })
    expect(link).toHaveAttribute("href", "/receivables?period=next30")
  })

  it("uses a single visual chip with min-h-11 on mobile (44x44 touch target)", () => {
    const { container } = render(
      <TravelerFilterChip
        travelerName="Maria Silva"
        clearHref="/receivables"
      />,
    )
    const root = container.firstChild as HTMLElement
    expect(root.className).toMatch(/\bmin-h-11\b/)
  })

  it("renders the fallback label when travelerName is missing", () => {
    render(
      <TravelerFilterChip
        travelerName={null}
        fallbackLabel="Cliente não encontrado"
        clearHref="/receivables"
      />,
    )

    const chip = screen.getByTestId("traveler-filter-chip")
    expect(chip).toHaveTextContent("Filtrando por Cliente não encontrado")
    expect(screen.getByRole("link", { name: /limpar/i })).toHaveAttribute(
      "href",
      "/receivables",
    )
  })
})
