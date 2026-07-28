// @vitest-environment jsdom

import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"
import { formatPhone } from "@/lib/format"

vi.mock("next/link", () => ({
  default: ({ children, href, ...rest }: { children: React.ReactNode; href: string } & React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))

import { CustomerIdentity } from "../customer-identity"
import type { CustomerView } from "@/domains/travelers"

afterEach(() => cleanup())

const base: CustomerView = {
  id: "11111111-1111-4111-8111-111111111111",
  fullName: "Maria Silva",
  email: "maria@example.com",
  phone: "+55 (11) 98888-1234",
  agencyId: "a-1",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-06-01T00:00:00.000Z",
  submissionsCount: 0,
  wonCount: 0,
  lifetimeRevenueCents: 0,
  lastActivityAt: null,
  status: "novo",
}

describe("<CustomerIdentity />", () => {
  it("does not render fullName as body text (PageHeader H1 owns the name)", () => {
    render(<CustomerIdentity customer={base} />)
    expect(screen.queryByText("Maria Silva")).toBeNull()
  })

  it("renders email and formatted phone as links", () => {
    render(<CustomerIdentity customer={base} />)
    const email = screen.getByText("maria@example.com")
    expect(email).toBeInTheDocument()
    expect(email.tagName).toBe("A")
    const phone = screen.getByText(formatPhone(base.phone))
    expect(phone).toBeInTheDocument()
    expect(phone.tagName).toBe("A")
  })

  it("renders the avatar initial from the first name", () => {
    render(<CustomerIdentity customer={base} />)
    const avatar = screen.getByText("M")
    expect(avatar).toBeInTheDocument()
    expect(avatar.closest("[aria-hidden='true']")).not.toBeNull()
  })

  it("renders avatar initial from fullName for single-name customers", () => {
    render(<CustomerIdentity customer={{ ...base, fullName: "Cher", phone: "11" }} />)
    const avatar = screen.getByText("C")
    expect(avatar).toBeInTheDocument()
    expect(avatar.closest("[aria-hidden='true']")).not.toBeNull()
  })

  it("hides the phone line when phone is missing", () => {
    render(<CustomerIdentity customer={{ ...base, phone: "" }} />)
    expect(screen.queryByText(/98888/)).toBeNull()
  })

  it("does not render action buttons (header owns page-level actions)", () => {
    render(<CustomerIdentity customer={base} />)
    expect(screen.queryByRole("button", { name: /enviar e-mail/i })).toBeNull()
    expect(screen.queryByRole("button", { name: /ligar/i })).toBeNull()
  })

  it("renders the section title 'Dados do cliente'", () => {
    render(<CustomerIdentity customer={base} />)
    expect(screen.getByRole("heading", { name: "Dados do cliente" })).toBeInTheDocument()
  })

  it("shows the Recebido metric only when revenue > 0", () => {
    const { rerender } = render(<CustomerIdentity customer={base} />)
    expect(screen.queryByText("Recebido")).toBeNull()
    rerender(<CustomerIdentity customer={{ ...base, lifetimeRevenueCents: 150_000 }} />)
    expect(screen.getByText("Recebido")).toBeInTheDocument()
    expect(screen.getByText("R$ 1.500,00")).toBeInTheDocument()
  })

  it("shows the Ativo metric only when lastActivityAt is present", () => {
    const { rerender } = render(<CustomerIdentity customer={base} />)
    expect(screen.queryByText("Ativo")).toBeNull()
    rerender(
      <CustomerIdentity
        customer={{ ...base, lastActivityAt: "2026-01-01T00:00:00.000Z" }}
      />,
    )
    expect(screen.getByText("Ativo")).toBeInTheDocument()
  })

  it("does not render an Inscrições metric (panels own that count)", () => {
    render(
      <CustomerIdentity
        customer={{ ...base, submissionsCount: 3, lifetimeRevenueCents: 150_000 }}
      />,
    )
    expect(screen.queryByText(/inscriç/i)).toBeNull()
  })

  describe("Mono Rule — numerics use font-mono", () => {
    it("renders the lifetime revenue value with font-mono when revenue > 0", () => {
      render(
        <CustomerIdentity
          customer={{ ...base, lifetimeRevenueCents: 150_000 }}
        />,
      )
      const revenue = screen.getByText("R$ 1.500,00")
      expect(revenue).toBeInTheDocument()
      expect(revenue.className).toContain("font-mono")
    })

    it("renders the phone in font-mono", () => {
      render(<CustomerIdentity customer={base} />)
      const phone = screen.getByText(formatPhone(base.phone))
      expect(phone).toBeInTheDocument()
      expect(phone.className).toContain("font-mono")
    })

    it("renders the lastActivityAt relative time in font-mono when present", () => {
      // 2026-01-01 is far enough in the past that formatRelativeTime
      // yields a "há X ..." string regardless of when the test runs.
      render(
        <CustomerIdentity
          customer={{ ...base, lastActivityAt: "2026-01-01T00:00:00.000Z" }}
        />,
      )
      const rel = Array.from(document.querySelectorAll("*")).find((n) =>
        /^há /.test((n.textContent ?? "").trim()),
      )
      expect(rel).toBeDefined()
      expect(rel!.className).toContain("font-mono")
    })
  })

  describe("hairline section instead of cardwall", () => {
    it("identity section does NOT wrap content in a bg-card shell", () => {
      const { container } = render(<CustomerIdentity customer={base} />)
      const root = container.querySelector("section")
      expect(root).not.toBeNull()
      expect(root!.className).not.toMatch(/\bbg-card\b/)
    })
  })
})