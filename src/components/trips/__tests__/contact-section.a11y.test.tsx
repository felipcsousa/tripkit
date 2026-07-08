// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { axe } from "vitest-axe"

const { mockUpdate, mockShowSuccess, mockShowError } = vi.hoisted(() => ({
  mockUpdate: vi.fn(),
  mockShowSuccess: vi.fn(),
  mockShowError: vi.fn(),
}))

vi.mock("@/domains/leads/actions", () => ({
  updateLeadContactAction: mockUpdate,
}))

vi.mock("@/lib/feedback", () => ({
  showSuccess: mockShowSuccess,
  showError: mockShowError,
  showQuickSuccess: mockShowSuccess,
}))

vi.mock("@/components/ui/copy-button", () => ({
  CopyButton: ({ label }: { label: string }) => <button aria-label={label}>copy</button>,
}))

import { ContactSection } from "../contact-section"

beforeEach(() => {
  mockUpdate.mockResolvedValue({ ok: true, data: undefined })
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

const renderSection = (
  over: Partial<{ email: string; phone: string; fullName: string; submissionId: string }> = {},
) =>
  render(
    <ContactSection
      email="f@x.com"
      phone="34999999999"
      fullName="Felipe"
      submissionId="s1"
      onMutate={vi.fn()}
      {...over}
    />,
  )

describe("ContactSection a11y", () => {
  it("has no axe violations in display mode", async () => {
    const { container } = renderSection()
    const results = await axe(container)
    expect(results).toHaveNoViolations()
  })

  it("email edit input has aria-label='E-mail'", async () => {
    const user = userEvent.setup()
    renderSection()
    await user.click(screen.getByRole("button", { name: /editar e-mail/i }))
    expect(screen.getByRole("textbox", { name: /e-mail/i })).toBeInTheDocument()
  })

  it("phone edit input has aria-label='Telefone'", async () => {
    const user = userEvent.setup()
    renderSection()
    await user.click(screen.getByRole("button", { name: /editar telefone/i }))
    expect(screen.getByRole("textbox", { name: /telefone/i })).toBeInTheDocument()
  })

  it("has no axe violations in edit mode", async () => {
    const user = userEvent.setup()
    const { container } = renderSection()
    await user.click(screen.getByRole("button", { name: /editar e-mail/i }))
    const results = await axe(container)
    expect(results).toHaveNoViolations()
  })

  it("CopyButton is hidden for the editing row but visible for the other", async () => {
    const user = userEvent.setup()
    renderSection()
    await user.click(screen.getByRole("button", { name: /editar e-mail/i }))
    expect(screen.queryByLabelText("Copiar e-mail")).not.toBeInTheDocument()
    expect(screen.getByLabelText("Copiar telefone")).toBeInTheDocument()
  })

  it("Escape exits edit mode and the input is gone", async () => {
    const user = userEvent.setup()
    renderSection()
    await user.click(screen.getByRole("button", { name: /editar e-mail/i }))
    await user.keyboard("{Escape}")
    expect(screen.queryByRole("textbox", { name: /e-mail/i })).not.toBeInTheDocument()
  })
})
