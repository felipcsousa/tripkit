// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"
import { PostWonBeat } from "../post-won-beat"

afterEach(cleanup)

describe("PostWonBeat", () => {
  it("renders title, mono value, and both CTAs when closedCents > 0", () => {
    render(
      <PostWonBeat
        open
        firstName="Maria"
        closedCents={150000}
        canCreatePlan
        onCreatePlan={vi.fn()}
        onLater={vi.fn()}
      />,
    )
    expect(
      screen.getByRole("heading", { name: /maria marcado como ganho/i }),
    ).toBeInTheDocument()
    expect(screen.getByText(/R\$\s*1\.500,00/)).toBeInTheDocument()
    expect(screen.getByText(/valor fechado registrado/i)).toBeInTheDocument()
    expect(screen.getByText(/quer montar a cobrança agora/i)).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /^criar plano$/i })).not.toBeDisabled()
    expect(screen.getByRole("button", { name: /^depois$/i })).toBeInTheDocument()
  })

  it("disables Criar plano when closedCents is 0 or canCreatePlan is false", () => {
    const { rerender } = render(
      <PostWonBeat
        open
        firstName="Maria"
        closedCents={0}
        canCreatePlan
        onCreatePlan={vi.fn()}
        onLater={vi.fn()}
      />,
    )
    expect(screen.getByRole("button", { name: /^criar plano$/i })).toBeDisabled()
    rerender(
      <PostWonBeat
        open
        firstName="Maria"
        closedCents={150000}
        canCreatePlan={false}
        onCreatePlan={vi.fn()}
        onLater={vi.fn()}
      />,
    )
    expect(screen.getByRole("button", { name: /^criar plano$/i })).toBeDisabled()
  })

  it("calls onCreatePlan and onLater", async () => {
    const onCreatePlan = vi.fn()
    const onLater = vi.fn()
    const user = userEvent.setup()
    render(
      <PostWonBeat
        open
        firstName="Maria"
        closedCents={10000}
        canCreatePlan
        onCreatePlan={onCreatePlan}
        onLater={onLater}
      />,
    )
    await user.click(screen.getByRole("button", { name: /^criar plano$/i }))
    expect(onCreatePlan).toHaveBeenCalledTimes(1)
    await user.click(screen.getByRole("button", { name: /^depois$/i }))
    expect(onLater).toHaveBeenCalledTimes(1)
  })
})
