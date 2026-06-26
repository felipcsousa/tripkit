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
  it("renders name, email, and formatted phone", () => {
    render(<CustomerIdentity customer={base} />)
    expect(screen.getByText("Maria Silva")).toBeInTheDocument()
    expect(screen.getByText("maria@example.com")).toBeInTheDocument()
    expect(screen.getByText(formatPhone(base.phone))).toBeInTheDocument()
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

  it("falls back to the full name when there is no space separator (single-name customer)", () => {
    render(<CustomerIdentity customer={{ ...base, fullName: "Cher", phone: "11" }} />)
    expect(screen.getByText("Cher")).toBeInTheDocument()
  })
})
