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
})
