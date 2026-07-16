// @vitest-environment jsdom

import { describe, it, expect, vi, afterEach } from "vitest"
import { cleanup, render, screen } from "@testing-library/react"

vi.mock("@/domains/trips/actions", () => ({
  createTripGroupAction: vi.fn(),
}))

vi.mock("@/views/trips/new/CreateTripForm", () => ({
  CreateTripForm: ({ action }: { action: unknown }) => (
    <div data-testid="create-trip-form-stub">
      CreateTripForm stub — action: {typeof action}
    </div>
  ),
}))

import NewTripPage from "../page"

afterEach(cleanup)

describe("/trips/new page — PageHeader surface (R3)", () => {
  it("renders a PageHeader-shaped block with the H1 title and description (no hand-rolled h1/p)", async () => {
    const jsx = await NewTripPage()
    render(jsx as React.ReactElement)
    // PageHeader renders an <h1> wrapping the title.
    const h1 = screen.getByRole("heading", { level: 1, name: /Criar viagem/i })
    expect(h1).toBeInTheDocument()
    // Default PageHeader H1 chrome (not editorial) — sub-page, not the
    // page that owns the editorial weight. Matches the trips list page.
    expect(h1.className).toMatch(/\btext-2xl\b/)
    expect(h1.className).toMatch(/\bfont-semibold\b/)
    expect(h1.className).not.toMatch(/\bfont-display\b/)
  })

  it("renders the back link to /trips above the PageHeader", async () => {
    const jsx = await NewTripPage()
    render(jsx as React.ReactElement)
    const backLink = screen.getByRole("link", { name: /voltar para viagens/i })
    expect(backLink).toHaveAttribute("href", "/trips")
  })

  it("back link uses min-h-11 touch target and points to /trips", async () => {
    const jsx = await NewTripPage()
    render(jsx as React.ReactElement)
    const backLink = screen.getByRole("link", { name: /voltar para viagens/i })
    expect(backLink).toHaveAttribute("href", "/trips")
    expect(backLink.className).toMatch(/\bmin-h-11\b/)
  })

  it("renders the PageHeader description under the H1", async () => {
    const jsx = await NewTripPage()
    render(jsx as React.ReactElement)
    // PageHeader wraps the description in a <div class="text-sm text-muted-foreground">.
    const description = screen.getByText(/Comece com o essencial/i)
    expect(description).toBeInTheDocument()
  })

  it("renders the CreateTripForm below the PageHeader", async () => {
    const jsx = await NewTripPage()
    render(jsx as React.ReactElement)
    expect(screen.getByTestId("create-trip-form-stub")).toBeInTheDocument()
  })
})
