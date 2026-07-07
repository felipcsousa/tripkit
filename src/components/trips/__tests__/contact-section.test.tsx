// @vitest-environment jsdom
import { render, screen, cleanup } from "@testing-library/react"
import { describe, it, expect, afterEach, vi } from "vitest"

afterEach(() => cleanup())

const writeText = vi.fn().mockResolvedValue(undefined)
Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true, writable: true })

vi.mock("@/components/ui/copy-button", () => ({
  CopyButton: ({ label }: { label: string }) => <button aria-label={label}>copy</button>,
}))

import { ContactSection } from "../contact-section"

describe("ContactSection", () => {
  it("renders section title 'Contato' as h3", () => {
    render(<ContactSection email="f@x.com" phone="34999999999" />)
    expect(screen.getByRole("heading", { level: 3, name: /contato/i })).toBeInTheDocument()
  })

  it("renders email and phone with copy buttons", () => {
    render(<ContactSection email="f@x.com" phone="34999999999" />)
    expect(screen.getByLabelText("Copiar e-mail")).toBeInTheDocument()
    expect(screen.getByLabelText("Copiar telefone")).toBeInTheDocument()
  })

  it("renders the email and phone as mailto and tel links", () => {
    render(<ContactSection email="f@x.com" phone="34999999999" />)
    expect(screen.getByRole("link", { name: "f@x.com" })).toHaveAttribute("href", "mailto:f@x.com")
    expect(screen.getByRole("link", { name: /\(34\)\s*99999-9999/ })).toHaveAttribute("href", "tel:+5534999999999")
  })
})
