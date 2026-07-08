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

  it("active tab uses border-foreground (not border-primary) per docs/design.md §5 Navigation > Tabs", () => {
    render(<NavTabs items={items} ariaLabel="Seções" />)
    const active = screen.getByRole("link", { name: "Segundo" })
    // The active tab paints its underline with the ink/foreground token
    // (border-foreground), not the yellow primary token (border-primary).
    // Yellow is reserved for the single primary CTA on a screen.
    expect(active.className).toMatch(/\bborder-foreground\b/)
    expect(active.className).not.toMatch(/\bborder-primary\b/)
  })

  it("active tab uses font-semibold per docs/design.md §5 Navigation > Tabs", () => {
    render(<NavTabs items={items} ariaLabel="Seções" />)
    const active = screen.getByRole("link", { name: "Segundo" })
    // docs/design.md §5 Navigation > Tabs locks the active state as
    // "underline-style active state (`border-b-2 border-foreground
    // font-semibold`)". The base class is `font-medium`; the active
    // branch adds `font-semibold` so the active tab is heavier than
    // the inactive ones (the visual emphasis that completes the
    // ink/foreground pair). The negative assertion on the inactive
    // tab catches the regression where the weight class leaks to
    // both branches.
    expect(active.className).toMatch(/\bfont-semibold\b/)
    const inactive = screen.getByRole("link", { name: "Primeiro" })
    expect(inactive.className).not.toMatch(/\bfont-semibold\b/)
  })

  it("active indicator uses bg-foreground (not bg-primary) and exposes a stable test id", () => {
    render(<NavTabs items={items} ariaLabel="Seções" />)
    // The active indicator is a stable sibling of the active link, marked
    // with data-testid="nav-tabs-indicator" so future regressions on
    // the active color can be caught without coupling to the motion span.
    const indicator = screen.getByTestId("nav-tabs-indicator")
    expect(indicator).toBeInTheDocument()
    expect(indicator.className).toMatch(/\bbg-foreground\b/)
    expect(indicator.className).not.toMatch(/\bbg-primary\b/)
  })

  it("renders a mono count after the label when count > 0 (TripTabs · N migration)", () => {
    // The previous TripTabs component carried an optional `count` field
    // that rendered `· 9` next to the label in mono. NavTabs absorbs that
    // pattern so the trip layout migration does not regress the count.
    // Per docs/design.md §3 the count is data → mono. Per §6 Do's one
    // eyebrow per section, the `·` is a typographic glyph, not a status
    // indicator, so it lives inline next to the label.
    const itemsWithCount = [
      { href: "/a", label: "Resumo", exact: true },
      { href: "/a/submissions", label: "Interessados", count: 9 },
    ]
    render(<NavTabs items={itemsWithCount} ariaLabel="Seções" />)
    // The count is rendered as "· 9" using the data-testid="nav-tab-count"
    // wrapper so the assertion targets the new feature without coupling
    // to the label text. font-mono + tabular-nums per the mono rule.
    const count = screen.getByTestId("nav-tab-count")
    expect(count).toBeInTheDocument()
    expect(count.textContent).toBe("· 9")
    expect(count.className).toMatch(/\bfont-mono\b/)
    expect(count.className).toMatch(/\btext-muted-foreground\b/)
  })

  it("does not render a count badge when count is 0 or undefined (zero counts recede)", () => {
    const itemsWithoutCount = [
      { href: "/a", label: "Resumo", exact: true },
      { href: "/a/submissions", label: "Interessados", count: 0 },
      { href: "/a/leads", label: "Sem contagem" },
    ]
    render(<NavTabs items={itemsWithoutCount} ariaLabel="Seções" />)
    // The plan's count strategy: render `· N` only when count > 0.
    // A 0 or undefined count means the section is empty; the count
    // would add noise to the navigation chrome.
    expect(screen.queryByTestId("nav-tab-count")).not.toBeInTheDocument()
  })
})
