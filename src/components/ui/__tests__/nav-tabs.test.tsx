// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"

vi.mock("next/navigation", () => ({
  usePathname: () => "/a/b",
}))

import { NavTabs } from "../nav-tabs"

const items = [
  { href: "/a", label: "Primeiro", exact: true },
  { href: "/a/b", label: "Segundo", exact: false },
  { href: "/a/c", label: "Terceiro", exact: false },
]

describe("<NavTabs />", () => {
  afterEach(cleanup)

  it("renders one anchor per item with the correct href", () => {
    render(<NavTabs items={items} ariaLabel="Seções" />)
    const links = screen.getAllByRole("link")
    expect(links).toHaveLength(3)
    expect(links.map((l) => l.getAttribute("href"))).toEqual(["/a", "/a/b", "/a/c"])
  })

  it("marks only the active item with aria-current=page", () => {
    render(<NavTabs items={items} ariaLabel="Seções" />)
    const active = screen.getByRole("link", { name: "Segundo" })
    expect(active).toHaveAttribute("aria-current", "page")
    const inactive = screen.getByRole("link", { name: "Primeiro" })
    expect(inactive).not.toHaveAttribute("aria-current")
  })

  it("renders a nav with the provided aria-label", () => {
    render(<NavTabs items={items} ariaLabel="Seções da viagem" />)
    expect(screen.getByRole("navigation")).toHaveAttribute(
      "aria-label",
      "Seções da viagem",
    )
  })

  it("exact items are active only on an exact pathname match", () => {
    render(<NavTabs items={[{ href: "/a", label: "Resumo", exact: true }]} ariaLabel="x" />)
    // pathname is "/a/b" — an exact item on "/a" must NOT be active
    const link = screen.getByRole("link", { name: "Resumo" })
    expect(link).not.toHaveAttribute("aria-current")
  })
})