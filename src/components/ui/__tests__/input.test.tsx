// @vitest-environment jsdom
import { describe, it, expect } from "vitest"
import { render, screen } from "@testing-library/react"
import { Input, Textarea } from "../input"

describe("<Input />", () => {
  it("renders an input with the locked control radius (rounded-lg, never rounded-md)", () => {
    render(<Input aria-label="Nome" />)
    const input = screen.getByLabelText("Nome")
    expect(input.tagName).toBe("INPUT")
    expect(input.className).toContain("rounded-lg")
    expect(input.className).not.toContain("rounded-md")
  })

  it("forwards standard input props (type, placeholder, defaultValue)", () => {
    render(<Input aria-label="Email" type="email" placeholder="seu@email.com" defaultValue="x@y.z" />)
    const input = screen.getByLabelText("Email") as HTMLInputElement
    expect(input.type).toBe("email")
    expect(input.placeholder).toBe("seu@email.com")
    expect(input.value).toBe("x@y.z")
  })

  it("applies the destructive ring when aria-invalid", () => {
    render(<Input aria-label="Bad" aria-invalid />)
    const input = screen.getByLabelText("Bad")
    expect(input.className).toContain("aria-invalid:border-destructive")
  })

  it("uses h-9 when compact, h-10 otherwise", () => {
    const { rerender } = render(<Input aria-label="C" compact />)
    expect(screen.getByLabelText("C").className).toContain("h-9")
    rerender(<Input aria-label="C" />)
    expect(screen.getByLabelText("C").className).toContain("h-10")
  })
})

describe("<Textarea />", () => {
  it("renders a textarea with the same control radius", () => {
    render(<Textarea aria-label="Notas" />)
    const ta = screen.getByLabelText("Notas")
    expect(ta.tagName).toBe("TEXTAREA")
    expect(ta.className).toContain("rounded-lg")
    expect(ta.className).not.toContain("rounded-md")
  })
})
