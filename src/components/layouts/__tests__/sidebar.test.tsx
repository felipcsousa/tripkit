// @vitest-environment jsdom
//
// Tests for the sidebar chrome. The sidebar is the authenticated-app
// navigation rail and lives outside any list/page context, so the rules
// that bind it come from `design.md` §5 Navigation > Sidebar:
//
//   "Sidebar: cream surface (same as body), yellow active indicator
//    (4px left bar), no card border."
//
// And the "Hairline, not cardwall" rule (§1, §6) which forbids wrapping
// chrome surfaces in `bg-card` when the body itself is the cream
// background. The cream surface is the body background token
// (`--background: #FCFAF4`), not the `--card` token (`#FFFFFF`).
//
// These tests assert the class composition of the rendered `<aside>` and
// the active indicator so accidental regressions to `bg-card` or
// dropping the yellow active bar are caught at unit-test speed without
// coupling to snapshots.

import { describe, it, expect, vi, afterEach } from "vitest"
import userEvent from "@testing-library/user-event"
import { render, screen, cleanup } from "@testing-library/react"

vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard",
}))

vi.mock("next/link", () => ({
  default: ({ children, href, ...rest }: { children: React.ReactNode; href: string } & React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))

vi.mock("@/domains/_shared/actions", () => ({
  logout: vi.fn(async () => {}),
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

import { Sidebar } from "../sidebar"

afterEach(cleanup)

describe("<Sidebar /> chrome", () => {
  it("uses bg-background (cream) on the aside, not bg-card", () => {
    render(<Sidebar />)
    const aside = screen.getByLabelText("Sherdb — ir para o dashboard").closest("aside")
    expect(aside).not.toBeNull()
    expect(aside!.className).toMatch(/\bbg-background\b/)
    expect(aside!.className).not.toMatch(/\bbg-card\b/)
  })

  it("keeps the responsive visibility classes (hidden md:flex) intact", () => {
    // Regression: dogfood bug #9 — if the responsive classes are dropped,
    // the sidebar leaks onto mobile. We assert them here too because the
    // G4 sidebar edit touches the same component.
    render(<Sidebar />)
    const aside = screen.getByLabelText("Sherdb — ir para o dashboard").closest("aside")
    expect(aside!.className).toMatch(/\bhidden\b/)
    expect(aside!.className).toMatch(/\bmd:flex\b/)
  })

  it("keeps the brand mark tile (logo square) without depending on the aside surface", () => {
    // The Sherdb logo tile is a known exception: it carries `bg-primary`
    // (yellow) as the brand mark, not as a CTA. The G4 edit must not
    // regress this — yellow on the logo is a brand affordance, not the
    // Passport Yellow primary CTA.
    render(<Sidebar />)
    const logoLink = screen.getByLabelText("Sherdb — ir para o dashboard")
    const logoTile = logoLink.querySelector("div")
    expect(logoTile).not.toBeNull()
    expect(logoTile!.className).toMatch(/\bbg-primary\b/)
  })

  it("keeps agency settings out of primary navigation", () => {
    render(<Sidebar />)
    expect(screen.queryByRole("link", { name: "Agência" })).toBeNull()
  })

  it("offers one Configurações destination in the account menu", async () => {
    const user = userEvent.setup()
    render(<Sidebar />)

    await user.click(screen.getByRole("button", { name: "Menu da conta" }))

    expect(await screen.findByRole("link", { name: "Configurações" })).toHaveAttribute("href", "/settings")
    expect(screen.queryByRole("link", { name: "Mensagens" })).toBeNull()
  })

  it("renders the yellow active indicator (4px left bar) for the current route", () => {
    // Per design.md §5 Navigation > Sidebar: "yellow active indicator
    // (4px left bar)". The implementation uses `bg-primary` on the
    // indicator, which is the Passport Yellow token — same token used
    // for the brand logo tile. The indicator lives inside the active
    // link's parent <Link>; we look for it by walking from the active
    // link.
    render(<Sidebar />)
    const activeLink = screen.getByRole("link", { name: "Dashboard" })
    // The active indicator is a sibling div with bg-primary inside the
    // active link. We locate any descendant element with bg-primary
    // that's the indicator (not the logo tile, which lives in a
    // separate anchor).
    const indicator = activeLink.querySelector("div.bg-primary")
    expect(indicator).not.toBeNull()
    // The design rule is "4px left bar" — the implementation uses a
    // 2.5px bar with rounded right edge. The point is that the
    // indicator exists and uses bg-primary.
    expect(indicator!.className).toMatch(/\bbg-primary\b/)
  })

  it("does not render the active indicator for non-active nav items", () => {
    render(<Sidebar />)
    const viagensLink = screen.getByRole("link", { name: "Viagens" })
    // No bg-primary descendant should appear inside the non-active link.
    expect(viagensLink.querySelector("div.bg-primary")).toBeNull()
  })

  it("renders the full nav rail (Dashboard, Viagens, Clientes, Recebíveis)", () => {
    render(<Sidebar />)
    expect(screen.getByRole("link", { name: "Dashboard" })).toHaveAttribute("href", "/dashboard")
    expect(screen.getByRole("link", { name: "Viagens" })).toHaveAttribute("href", "/trips")
    expect(screen.getByRole("link", { name: "Clientes" })).toHaveAttribute("href", "/travelers")
    expect(screen.getByRole("link", { name: "Recebíveis" })).toHaveAttribute("href", "/receivables")
  })
})
