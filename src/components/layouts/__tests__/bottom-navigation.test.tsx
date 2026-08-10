// @vitest-environment jsdom

import { describe, expect, it, vi } from "vitest"
import { render, screen } from "@testing-library/react"

vi.mock("next/link", () => ({
  default: ({ children, href, ...rest }: { children: React.ReactNode; href: string } & React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={href} {...rest}>{children}</a>
  ),
}))

vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard",
}))

import { BottomNavigation } from "../bottom-navigation"

describe("BottomNavigation", () => {
  it("does not expose agency settings as a primary mobile destination", () => {
    render(<BottomNavigation />)

    expect(screen.queryByRole("link", { name: "Agência" })).not.toBeInTheDocument()
    expect(screen.queryByRole("link", { name: "Configurações" })).not.toBeInTheDocument()
  })
})
