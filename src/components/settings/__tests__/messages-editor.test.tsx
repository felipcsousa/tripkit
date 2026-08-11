// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest"
import * as React from "react"
import { render, screen, cleanup } from "@testing-library/react"
import { MessagesEditor } from "../messages-editor"
afterEach(() => cleanup())

const emptyValue = { success: null, closed: null, deadline_passed: null }

describe("MessagesEditor", () => {
  it("renders all 3 message fields with labels", () => {
    render(
      <MessagesEditor
        agencyName="R4 Agency"
        value={emptyValue}
        onChange={() => {}}
      />
    )
    expect(screen.getByLabelText(/mensagem de sucesso/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/inscrições encerradas/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/prazo expirado/i)).toBeInTheDocument()
  })

  it("uses canonical success placeholder with agency name", () => {
    render(
      <MessagesEditor
        agencyName="R4 Agency"
        value={emptyValue}
        onChange={() => {}}
      />
    )
    expect(screen.getByLabelText(/mensagem de sucesso/i)).toHaveAttribute(
      "placeholder",
      "Interesse enviado para R4 Agency."
    )
  })

  it("shows domain defaults as placeholders when value is null", () => {
    render(
      <MessagesEditor
        agencyName="Sherdb"
        value={emptyValue}
        onChange={() => {}}
      />
    )
    expect(screen.getByLabelText(/mensagem de sucesso/i)).toHaveAttribute(
      "placeholder",
      "Interesse enviado para Sherdb."
    )
    expect(screen.getByLabelText(/inscrições encerradas/i)).toHaveAttribute(
      "placeholder",
      "As inscrições para esta viagem foram encerradas."
    )
    expect(screen.getByLabelText(/prazo expirado/i)).toHaveAttribute(
      "placeholder",
      "O prazo para manifestar interesse nesta viagem já passou."
    )
  })

  it("renders character counter with neutral styling when under limit", () => {
    const { container } = render(
      <MessagesEditor
        agencyName="R4 Agency"
        value={{ success: "hello", closed: null, deadline_passed: null }}
        onChange={() => {}}
      />
    )
    const counter = screen.getByText(/5\/280/)
    expect(counter).toBeInTheDocument()
    expect(counter.className).not.toContain("text-destructive")
    // Counter is rendered with data-testid so other tests can target it.
    expect(container.querySelector('[data-testid="success-counter"]')).toBe(
      counter,
    )
  })

  it("does not mark as error at exactly 280 characters", () => {
    render(
      <MessagesEditor
        agencyName="R4 Agency"
        value={{ success: "A".repeat(280), closed: null, deadline_passed: null }}
        onChange={() => {}}
      />
    )
    const textarea = screen.getByLabelText(
      /mensagem de sucesso/i,
    ) as HTMLTextAreaElement
    expect(textarea).not.toHaveAttribute("aria-invalid", "true")
    expect(screen.getByText(/280\/280/)).toBeInTheDocument()
  })

  it("marks textarea aria-invalid and counter red only when over 280 chars", () => {
    render(
      <MessagesEditor
        agencyName="R4 Agency"
        value={{ success: "A".repeat(281), closed: null, deadline_passed: null }}
        onChange={() => {}}
      />
    )
    const textarea = screen.getByLabelText(
      /mensagem de sucesso/i,
    ) as HTMLTextAreaElement
    expect(textarea).toHaveAttribute("aria-invalid", "true")
    expect(screen.getByText(/281\/280/).className).toContain(
      "text-destructive",
    )
  })

  it("clears error state when the value returns under the limit (prop-driven re-render)", () => {
    // The component is controlled; the over-limit state can only come
    // from the value prop (the textarea itself caps at maxLength).
    // This test pins the boundary semantics: over-limit renders
    // aria-invalid, under-limit clears it.
    const { unmount } = render(
      <MessagesEditor
        agencyName="R4 Agency"
        value={{ success: "A".repeat(281), closed: null, deadline_passed: null }}
        onChange={() => {}}
      />
    )
    let textarea = screen.getByLabelText(
      /mensagem de sucesso/i,
    ) as HTMLTextAreaElement
    expect(textarea).toHaveAttribute("aria-invalid", "true")
    unmount()

    // Under-limit render: aria-invalid should NOT be true
    render(
      <MessagesEditor
        agencyName="R4 Agency"
        value={{ success: "Short text", closed: null, deadline_passed: null }}
        onChange={() => {}}
      />
    )
    textarea = screen.getByLabelText(
      /mensagem de sucesso/i,
    ) as HTMLTextAreaElement
    expect(textarea).not.toHaveAttribute("aria-invalid", "true")
    expect(screen.getByText(/10\/280/)).toBeInTheDocument()
  })

  it("error counter text uses mono font with tabular nums", () => {
    render(
      <MessagesEditor
        agencyName="R4 Agency"
        value={{ success: "A".repeat(290), closed: null, deadline_passed: null }}
        onChange={() => {}}
      />
    )
    const counter = screen.getByText(/290\/280/)
    expect(counter.className).toContain("font-mono")
    expect(counter.className).toContain("tabular-nums")
  })

  it("disables textareas when disabled prop is true", () => {
    render(
      <MessagesEditor
        agencyName="R4 Agency"
        value={emptyValue}
        onChange={() => {}}
        disabled
      />
    )
    expect(screen.getByLabelText(/mensagem de sucesso/i)).toBeDisabled()
    expect(screen.getByLabelText(/inscrições encerradas/i)).toBeDisabled()
    expect(screen.getByLabelText(/prazo expirado/i)).toBeDisabled()
  })

  it("label and counter share a single header row, not separate <p> elements", () => {
    const { container } = render(
      <MessagesEditor
        agencyName="R4 Agency"
        value={{ success: "abc", closed: null, deadline_passed: null }}
        onChange={() => {}}
      />,
    )
    const field = container.querySelector('[data-testid="message-field-success"]')!
    const labelRow = field.querySelector("label")!.parentElement!
    // Header row is a single flex container holding the label and the
    // counter; helper paragraph and textarea are siblings, not children.
    expect(labelRow.tagName).toBe("DIV")
    expect(labelRow.className).toMatch(/flex/)
    expect(labelRow.children.length).toBe(2)
    expect(labelRow.children[0]?.tagName).toBe("LABEL")
    expect(labelRow.children[1]?.tagName).toBe("P")
    const counter = labelRow.querySelector('[data-testid="success-counter"]')!
    expect(counter.className).not.toMatch(/text-right/)
    const helper = field.querySelector('[data-testid="success-helper"]')!
    expect(labelRow.contains(helper)).toBe(false)
    expect(helper.nextElementSibling?.tagName).toBe("TEXTAREA")
  })
})
