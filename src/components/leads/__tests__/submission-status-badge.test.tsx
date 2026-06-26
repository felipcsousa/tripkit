// @vitest-environment jsdom

import { describe, it, expect, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"
import { SubmissionStatusBadge } from "../submission-status-badge"

afterEach(() => cleanup())

describe("<SubmissionStatusBadge />", () => {
  it("renders Novo for status=new", () => {
    render(<SubmissionStatusBadge status="new" />)
    expect(screen.getByText("Novo")).toBeInTheDocument()
  })

  it("renders Contactado for status=contacted", () => {
    render(<SubmissionStatusBadge status="contacted" />)
    expect(screen.getByText("Contactado")).toBeInTheDocument()
  })

  it("renders Em negociação for status=negotiating", () => {
    render(<SubmissionStatusBadge status="negotiating" />)
    expect(screen.getByText("Em negociação")).toBeInTheDocument()
  })

  it("renders Fechado for status=won", () => {
    render(<SubmissionStatusBadge status="won" />)
    expect(screen.getByText("Fechado")).toBeInTheDocument()
  })

  it("renders Perdido for status=lost", () => {
    render(<SubmissionStatusBadge status="lost" />)
    expect(screen.getByText("Perdido")).toBeInTheDocument()
  })

  it("renders won and negotiating with distinct variants (single primary highlight)", () => {
    // docs/design.md single-primary rule: only one lead stage may carry
    // the highlighted/primary treatment at a time. `won` is the terminal
    // success state, so it owns the primary highlight; `negotiating` is an
    // intermediate state and must render with a different (muted) treatment
    // so the two never read as the same "active" color.
    const { container: wonRoot } = render(<SubmissionStatusBadge status="won" />)
    const wonBadge = wonRoot.querySelector("span")!
    const { container: negotiatingRoot } = render(<SubmissionStatusBadge status="negotiating" />)
    const negotiatingBadge = negotiatingRoot.querySelector("span")!

    expect(wonBadge).not.toBeNull()
    expect(negotiatingBadge).not.toBeNull()
    expect(wonBadge.className).not.toBe(negotiatingBadge.className)
  })

  it("renders a neutral badge instead of crashing for a status outside the variant map", () => {
    // Defense-in-depth: the DB text column is the source of truth at
    // runtime and a future migration could introduce a status value the
    // VARIANT map does not know yet. The badge must degrade to a neutral
    // (secondary) treatment and surface the raw key rather than throwing
    // on an undefined variant. The cast simulates untyped runtime data.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { container } = render(<SubmissionStatusBadge status={"future_status" as any} />)
    const badge = container.querySelector("span")
    expect(badge).not.toBeNull()
    expect(badge!.className).not.toBe("")
  })
})
