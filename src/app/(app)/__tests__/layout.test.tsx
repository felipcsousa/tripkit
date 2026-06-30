// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest"
import { render, screen } from "@testing-library/react"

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

import AppLayout from "../layout"

describe("AppLayout mobile top bar", () => {
  it("does not render a non-functional notifications bell", async () => {
    const layout = await AppLayout({ children: <p>content</p> })
    render(layout)
    expect(screen.queryByRole("button", { name: /notificações/i })).not.toBeInTheDocument()
  })
})
