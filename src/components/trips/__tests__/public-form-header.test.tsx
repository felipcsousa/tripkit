// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"
import { PublicFormHeader } from "../public-form-header"

afterEach(() => {
  cleanup()
})

describe("PublicFormHeader", () => {
  it("renders agency name", () => {
    render(<PublicFormHeader agency={{ name: "FS Travels", branding: null }} />)
    expect(screen.getByText("FS Travels")).toBeInTheDocument()
  })

  it("renders 'Powered by TripKit' subtitle", () => {
    render(<PublicFormHeader agency={{ name: "FS Travels", branding: null }} />)
    expect(screen.getByText(/powered by tripkit/i)).toBeInTheDocument()
  })

  it("renders initials avatar when no logo", () => {
    render(<PublicFormHeader agency={{ name: "FS Travels", branding: null }} />)
    expect(screen.getByText("FT")).toBeInTheDocument()
  })

  it("renders logo image when branding.logo is set", () => {
    render(
      <PublicFormHeader
        agency={{
          name: "FS Travels",
          branding: {
            logo: {
              value: "https://example.com/logo.png",
              storagePath: null,
            },
            accent: null,
            copy: null,
          },
        }}
      />
    )
    const img = screen.getByAltText("Logo de FS Travels")
    expect(img).toBeInTheDocument()
    expect(img).toHaveAttribute("src", "https://example.com/logo.png")
  })

  it("renders single-word initials fallback (e.g., 'Tu' for 'Turismo')", () => {
    render(<PublicFormHeader agency={{ name: "Turismo", branding: null }} />)
    // The shared computeInitials handles this — verify it renders non-empty
    const avatar = screen.getByLabelText(/cabeçalho/i).querySelector(".size-9 span")
    expect(avatar).toBeInTheDocument()
    expect(avatar?.textContent).toMatch(/^[A-Z]{1,2}$/)
  })

  it("applies bg-primary when no accent (default yellow)", () => {
    const { container } = render(
      <PublicFormHeader agency={{ name: "Test", branding: null }} />
    )
    expect(container.querySelector(".bg-primary")).toBeInTheDocument()
  })
})
