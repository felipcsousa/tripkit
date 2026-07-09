// @vitest-environment jsdom
import React from "react"
import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, fireEvent, cleanup } from "@testing-library/react"
import { ArchiveConfirm } from "@/components/trips/form-builder-archive-confirm"

afterEach(cleanup)

describe("ArchiveConfirm", () => {
  it("renders the field label and mono response count", () => {
    render(<ArchiveConfirm label="Restrição" responseCount={2} onCancel={() => {}} onConfirm={() => {}} />)
    expect(screen.getByText(/Restrição/)).toBeInTheDocument()
    const count = screen.getByText("2")
    expect(count.className).toMatch(/font-mono/)
  })

  it("calls onConfirm when the destructive button is clicked", () => {
    const onConfirm = vi.fn()
    render(<ArchiveConfirm label="X" responseCount={1} onCancel={() => {}} onConfirm={onConfirm} />)
    fireEvent.click(screen.getByRole("button", { name: /Arquivar/ }))
    expect(onConfirm).toHaveBeenCalledOnce()
  })

  it("calls onCancel when Cancel is clicked", () => {
    const onCancel = vi.fn()
    render(<ArchiveConfirm label="X" responseCount={1} onCancel={onCancel} onConfirm={() => {}} />)
    fireEvent.click(screen.getByRole("button", { name: /Cancelar/ }))
    expect(onCancel).toHaveBeenCalledOnce()
  })

  it("uses the dark button variant on the Arquivar action (not destructive) (P2)", () => {
    // docs/design.md §2 One Voice Rule: destructive red is reserved
    // for delete-class actions. Archive is reversible — copy says
    // "Você pode restaurar a qualquer momento" — so the CTA must
    // demote to the dark variant (`bg-foreground text-background`),
    // NOT the destructive variant. The old rendering used
    // `variant="destructive"` and was a P2 visual bug.
    render(<ArchiveConfirm label="X" responseCount={1} onCancel={() => {}} onConfirm={() => {}} />)
    const archiveButton = screen.getByRole("button", { name: /Arquivar/ })
    expect(archiveButton.className).toContain("bg-foreground")
    expect(archiveButton.className).not.toContain("bg-destructive")
  })

  it("does NOT paint the surface with the destructive border", () => {
    // The confirm chrome must not carry the destructive border
    // (`border-destructive/30`). That border is owned by
    // `ResponsiveConfirm`'s `destructive` prop and is reserved for
    // delete-class confirms.
    render(<ArchiveConfirm label="X" responseCount={1} onCancel={() => {}} onConfirm={() => {}} />)
    const surfaces = [
      document.querySelector("[data-slot='dialog-content']"),
      document.querySelector("[data-slot='sheet-content']"),
      document.querySelector("[data-slot='responsive-confirm']"),
    ]
    const hit = surfaces.find((node) =>
      node && node.className.includes("border-destructive/30")
    )
    expect(hit).toBeUndefined()
  })

  it("keeps the reversible-action copy ('restaurar a qualquer momento')", () => {
    // The P2 fix demoted the button variant but the copy is part of
    // the contract: archive must read as a reversible action. Lock it
    // in so a future copy edit doesn't accidentally cross the line.
    render(<ArchiveConfirm label="Restrição" responseCount={2} onCancel={() => {}} onConfirm={() => {}} />)
    expect(
      screen.getByText(/restaurar a qualquer momento/i)
    ).toBeInTheDocument()
  })
})
