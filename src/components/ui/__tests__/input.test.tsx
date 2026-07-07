// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest"
import { cleanup, render, screen } from "@testing-library/react"
import { Input, Textarea } from "../input"

afterEach(cleanup)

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

describe("<Input variant='editorial' />", () => {
  it("drops the box (no bg-card, no rounded-lg, no border around) when variant is editorial", () => {
    render(<Input aria-label="Nome" variant="editorial" />)
    const input = screen.getByLabelText("Nome")
    expect(input.className).not.toContain("bg-card")
    expect(input.className).not.toContain("rounded-lg")
    expect(input.className).toContain("bg-transparent")
    expect(input.className).toContain("border-b")
  })

  it("uses border-foreground/15 as the warm low-alpha hairline for editorial", () => {
    render(<Input aria-label="Nome" variant="editorial" />)
    const input = screen.getByLabelText("Nome")
    expect(input.className).toContain("border-foreground/15")
  })

  it("uses border-foreground (full ink) on focus for editorial", () => {
    render(<Input aria-label="Nome" variant="editorial" />)
    const input = screen.getByLabelText("Nome")
    expect(input.className).toContain("focus-visible:border-foreground")
  })

  it("uses destructive border on aria-invalid for editorial", () => {
    render(<Input aria-label="Bad" variant="editorial" aria-invalid />)
    const input = screen.getByLabelText("Bad")
    expect(input.className).toContain("aria-invalid:border-destructive")
  })
})

describe("<Textarea variant='editorial' />", () => {
  it("drops the box when variant is editorial", () => {
    render(<Textarea aria-label="Bio" variant="editorial" />)
    const textarea = screen.getByLabelText("Bio")
    expect(textarea.className).not.toContain("bg-card")
    expect(textarea.className).not.toContain("rounded-lg")
    expect(textarea.className).toContain("bg-transparent")
    expect(textarea.className).toContain("border-b")
  })
})
