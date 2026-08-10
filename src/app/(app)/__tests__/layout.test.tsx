// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest"
import { cleanup, render, screen } from "@testing-library/react"

vi.mock("server-only", () => ({}))
vi.mock("@/domains/_shared/get-sidebar-context", () => ({
  getSidebarContext: () => Promise.resolve(null),
}))
vi.mock("@/components/layouts/sidebar", () => ({
  Sidebar: () => <div data-testid="sidebar" />,
}))
vi.mock("@/components/layouts/bottom-navigation", () => ({
  BottomNavigation: () => <div data-testid="bottom-nav" />,
}))
vi.mock("@/domains/_shared/actions", () => ({
  logout: () => {},
}))
vi.mock("next/link", () => ({
  default: ({ children, href, ...rest }: { children: React.ReactNode; href: string } & React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={href} {...rest}>{children}</a>
  ),
}))
vi.mock("@/components/ui/dropdown-menu", () => ({
  DropdownMenu: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DropdownMenuContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DropdownMenuGroup: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DropdownMenuItem: ({ children, render }: { children?: React.ReactNode; render?: React.ReactNode }) => render ?? <div>{children}</div>,
  DropdownMenuLabel: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DropdownMenuSeparator: () => <hr />,
  DropdownMenuTrigger: ({ children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
    <button type="button" {...props}>{children}</button>
  ),
}))

import AppLayout from "../layout"

afterEach(cleanup)

describe("AppLayout mobile top bar", () => {
  it("does not render a non-functional notifications bell", async () => {
    const layout = await AppLayout({ children: <p>content</p> })
    render(layout)
    expect(screen.queryByRole("button", { name: /notificações/i })).not.toBeInTheDocument()
  })

  it("exposes one Configurações destination in the mobile account menu", async () => {
    const layout = await AppLayout({ children: <p>content</p> })
    render(layout)

    expect(screen.getByRole("link", { name: "Configurações" })).toHaveAttribute("href", "/settings")
    expect(screen.queryByRole("link", { name: "Agência" })).not.toBeInTheDocument()
    expect(screen.queryByRole("link", { name: "Mensagens" })).not.toBeInTheDocument()
  })
})
