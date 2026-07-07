// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest"
import { render, cleanup } from "@testing-library/react"
import { PageHeader } from "../page-header"

afterEach(cleanup)

describe("PageHeader editorial mode", () => {
  it("renders default chrome title by default", () => {
    const { getByRole } = render(<PageHeader title="Viagens" />)
    const h1 = getByRole("heading", { level: 1 })
    expect(h1.className).toContain("text-2xl")
    expect(h1.className).toContain("font-semibold")
    expect(h1.className).not.toContain("font-display")
  })

  it("renders editorial title when editorial prop is true", () => {
    const { getByRole } = render(<PageHeader title="Recebíveis" editorial />)
    const h1 = getByRole("heading", { level: 1 })
    expect(h1.className).toContain("text-5xl")
    expect(h1.className).toContain("font-display")
    expect(h1.className).toContain("font-normal")
  })

  it("editorial title uses Fraunces via font-display class", () => {
    const { getByRole } = render(<PageHeader title="Bom dia." editorial />)
    expect(getByRole("heading", { level: 1 }).className).toContain("font-display")
  })
})
