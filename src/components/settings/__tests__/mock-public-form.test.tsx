// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"
import { MockPublicForm } from "../mock-public-form"

afterEach(() => cleanup())

const baseProps = {
  agencyName: "R4 Agency",
  tripName: "Chapada Diamantina — 4 dias",
  tripDestination: "Lençóis, BA",
  tripDate: "15 a 18 de novembro",
}

describe("MockPublicForm", () => {
  it("shows domain success default when copy.success is null", () => {
    render(
      <MockPublicForm
        {...baseProps}
        branding={{
          logo: null,
          accent: null,
          copy: { success: null, closed: null, deadline_passed: null },
        }}
        previewMode="success"
      />
    )

    expect(
      screen.getByText("Interesse enviado para R4 Agency.")
    ).toBeInTheDocument()
    expect(
      screen.queryByText(/Recebemos sua manifestação/i)
    ).not.toBeInTheDocument()
  })

  it("shows custom success message when provided", () => {
    render(
      <MockPublicForm
        {...baseProps}
        branding={{
          logo: null,
          accent: null,
          copy: {
            success: "Valeu! Falamos em breve.",
            closed: null,
            deadline_passed: null,
          },
        }}
        previewMode="success"
      />
    )

    expect(screen.getByText("Valeu! Falamos em breve.")).toBeInTheDocument()
  })

  it("shows domain closed and deadline defaults", () => {
    const { rerender } = render(
      <MockPublicForm
        {...baseProps}
        branding={{
          logo: null,
          accent: null,
          copy: { success: null, closed: null, deadline_passed: null },
        }}
        previewMode="closed"
      />
    )
    expect(
      screen.getByText("As inscrições para esta viagem foram encerradas.")
    ).toBeInTheDocument()

    rerender(
      <MockPublicForm
        {...baseProps}
        branding={{
          logo: null,
          accent: null,
          copy: { success: null, closed: null, deadline_passed: null },
        }}
        previewMode="deadline_passed"
      />
    )
    expect(
      screen.getByText(
        "O prazo para manifestar interesse nesta viagem já passou."
      )
    ).toBeInTheDocument()
  })

  // Design-system token tests — no arbitrary text-[Npx] values in our own output

  it("status title in non-form preview uses text-xs, not arbitrary sizes", () => {
    const { container } = render(
      <MockPublicForm
        {...baseProps}
        branding={{
          logo: null,
          accent: null,
          copy: { success: null, closed: null, deadline_passed: null },
        }}
        previewMode="closed"
      />
    )
    const statusTitle = container.querySelector('p.font-semibold.uppercase')
    expect(statusTitle).toBeInTheDocument()
    expect(statusTitle!.className).toContain("text-xs")
    expect(statusTitle!.className).not.toContain("text-[11px]")
  })

  it("form field labels in preview use text-xs, not arbitrary sizes", () => {
    const { container } = render(<MockPublicForm {...baseProps} branding={null} />)
    const labels = container.querySelectorAll("label")
    expect(labels.length).toBeGreaterThan(0)
    labels.forEach((label) => {
      expect(label.className).toContain("text-xs")
      expect(label.className).not.toContain("text-[11px]")
    })
  })

  it("button in form preview uses text-sm, not arbitrary sizes", () => {
    const { container } = render(<MockPublicForm {...baseProps} branding={null} />)
    const button = container.querySelector("button")
    expect(button).toBeInTheDocument()
    expect(button!.className).toContain("text-sm")
    expect(button!.className).not.toContain("text-[13px]")
  })

  it("input value divs in form preview use text-sm, not arbitrary sizes", () => {
    const { container } = render(<MockPublicForm {...baseProps} branding={null} />)
    const inputs = container.querySelectorAll(
      'div.border-input.flex.items-center',
    )
    expect(inputs.length).toBe(3)
    inputs.forEach((input) => {
      expect(input.className).toContain("text-sm")
      expect(input.className).not.toContain("text-[13px]")
    })
  })

  it("preserves visual hierarchy: status title smaller than body message in non-form mode", () => {
    const { container } = render(
      <MockPublicForm
        {...baseProps}
        branding={{
          logo: null,
          accent: null,
          copy: { success: null, closed: null, deadline_passed: null },
        }}
        previewMode="success"
      />
    )
    const paragraphs = Array.from(container.querySelectorAll("p"))
    const eyebrow = paragraphs.find((p) =>
      p.className.includes("uppercase"),
    )
    const body = paragraphs.find((p) => !p.className.includes("uppercase"))
    expect(eyebrow).toBeInTheDocument()
    expect(body).toBeInTheDocument()
    expect(eyebrow!.className).toContain("text-xs")
    expect(body!.className).toContain("text-sm")
  })

  it("our own rendered elements do not use arbitrary text size classes", () => {
    // Select only MockPublicForm's direct children (skip PublicFormHeader subtree)
    const { container } = render(
      <MockPublicForm
        {...baseProps}
        branding={{
          logo: null,
          accent: { bg: "#FFCC24", fg: "#111111" },
          copy: {
            success: "Interesse recebido!",
            closed: null,
            deadline_passed: null,
          },
        }}
        previewMode="form"
      />
    )
    // Our owned content starts after the header; query only the body area
    const bodySection = container.querySelector(".flex-1.overflow-y-auto > div")
    expect(bodySection).toBeInTheDocument()
    const html = bodySection!.innerHTML
    expect(html).not.toMatch(/text-\[11px\]/)
    expect(html).not.toMatch(/text-\[13px\]/)
  })
})
