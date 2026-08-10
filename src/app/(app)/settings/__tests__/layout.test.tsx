// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, render, screen } from "@testing-library/react"

vi.mock("next/link", () => ({
  default: ({ children, href, ...rest }: { children: React.ReactNode; href: string } & React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={href} {...rest}>{children}</a>
  ),
}))

const usePathnameMock = vi.fn(() => "/settings/messages")

vi.mock("next/navigation", () => ({
  usePathname: () => usePathnameMock(),
}))

import SettingsLayout from "../layout"

afterEach(cleanup)

describe("SettingsLayout", () => {
  it("provides a single settings heading and route-based Agência and Mensagens tabs", () => {
    usePathnameMock.mockReturnValue("/settings/messages")
    render(
      <SettingsLayout>
        <div>Conteúdo da aba</div>
      </SettingsLayout>
    )

    expect(screen.getByRole("heading", { name: "Configurações", level: 1 })).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Agência" })).toHaveAttribute("href", "/settings")
    expect(screen.getByRole("link", { name: "Mensagens" })).toHaveAttribute("href", "/settings/messages")
    expect(screen.getByRole("link", { name: "Mensagens" })).toHaveAttribute("aria-current", "page")
    expect(screen.getByRole("link", { name: "Agência" })).not.toHaveAttribute("aria-current")
  })

  it("marks Agência as current only on the exact /settings index", () => {
    usePathnameMock.mockReturnValue("/settings")
    render(
      <SettingsLayout>
        <div>Conteúdo da aba</div>
      </SettingsLayout>
    )

    expect(screen.getByRole("link", { name: "Agência" })).toHaveAttribute("aria-current", "page")
    expect(screen.getByRole("link", { name: "Mensagens" })).not.toHaveAttribute("aria-current")
  })
})
