// @vitest-environment jsdom

import { describe, it, expect, afterEach } from "vitest"
import { cleanup, render, screen } from "@testing-library/react"

import { PageHeader } from "@/components/layouts/page-header"

describe("PageHeader", () => {
  afterEach(cleanup)

  it("renders the title as an h1", () => {
    render(<PageHeader title="Viagens" />)
    expect(screen.getByRole("heading", { level: 1, name: "Viagens" })).toBeInTheDocument()
  })

  it("renders the description when provided", () => {
    render(
      <PageHeader
        title="Viagens"
        description="Crie sua primeira viagem para começar a captar interessados."
      />
    )
    expect(
      screen.getByText("Crie sua primeira viagem para começar a captar interessados.")
    ).toBeInTheDocument()
  })

  it("omits the description when not provided", () => {
    render(<PageHeader title="Viagens" />)
    expect(screen.queryByText("Crie sua primeira viagem para começar a captar interessados.")).toBeNull()
  })

  it("renders the primary action inside the action cluster", () => {
    render(
      <PageHeader
        title="Viagens"
        primaryAction={<button type="button">Criar viagem</button>}
      />
    )
    const action = screen.getByRole("button", { name: "Criar viagem" })
    expect(action).toBeInTheDocument()
    expect(action.parentElement?.className).toContain("flex")
    expect(action.parentElement?.className).toContain("items-center")
    expect(action.parentElement?.className).toContain("gap-2")
  })

  it("omits the primary action when hidePrimaryAction is true", () => {
    render(
      <PageHeader
        title="Viagens"
        primaryAction={<button type="button">Criar viagem</button>}
        hidePrimaryAction
      />
    )
    expect(screen.queryByRole("button", { name: "Criar viagem" })).toBeNull()
  })

  it("keeps the secondary action even when hidePrimaryAction is true", () => {
    render(
      <PageHeader
        title="Viagens"
        primaryAction={<button type="button">Criar viagem</button>}
        secondaryAction={<button type="button">Filtrar</button>}
        hidePrimaryAction
      />
    )
    expect(screen.queryByRole("button", { name: "Criar viagem" })).toBeNull()
    expect(screen.getByRole("button", { name: "Filtrar" })).toBeInTheDocument()
  })

  it("renders the meta slot below the title row when provided", () => {
    render(
      <PageHeader
        title="Viagens"
        meta={<div data-testid="meta-row">Filtros e busca</div>}
      />
    )
    const meta = screen.getByTestId("meta-row")
    expect(meta).toBeInTheDocument()
    const slot = meta.parentElement
    expect(slot).not.toBeNull()
    expect(slot?.className).toContain("mt-3")
    expect(slot?.className).toContain("w-full")
  })

  it("accepts ReactNode title (inline elements + sibling badge)", () => {
    render(
      <PageHeader
        title={
          <span className="flex items-baseline gap-2">
            <span>Maria Silva</span>
            <span data-testid="inline-badge">Recorrente</span>
          </span>
        }
      />
    )
    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument()
    expect(screen.getByText("Maria Silva")).toBeInTheDocument()
    expect(screen.getByTestId("inline-badge")).toBeInTheDocument()
  })

  it("accepts ReactNode description", () => {
    render(
      <PageHeader
        title="Maria Silva"
        description={
          <span data-testid="desc-node">
            Email: <a href="mailto:m@x.com">m@x.com</a>
          </span>
        }
      />
    )
    expect(screen.getByTestId("desc-node")).toBeInTheDocument()
    expect(screen.getByText("Email:")).toBeInTheDocument()
  })
})
