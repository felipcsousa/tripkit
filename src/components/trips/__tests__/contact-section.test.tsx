// @vitest-environment jsdom
import { render, screen, cleanup } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, it, expect, afterEach, beforeEach, vi } from "vitest"

afterEach(() => cleanup())

const writeText = vi.fn().mockResolvedValue(undefined)
Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true, writable: true })

vi.mock("@/components/ui/copy-button", () => ({
  CopyButton: ({ label }: { label: string }) => <button aria-label={label}>copy</button>,
}))

const { mockUpdateContact, mockShowSuccess, mockShowError } = vi.hoisted(() => ({
  mockUpdateContact: vi.fn(),
  mockShowSuccess: vi.fn(),
  mockShowError: vi.fn(),
}))

vi.mock("@/domains/leads/actions", () => ({
  updateLeadContactAction: mockUpdateContact,
}))

vi.mock("@/lib/feedback", () => ({
  showSuccess: mockShowSuccess,
  showError: mockShowError,
  showQuickSuccess: mockShowSuccess,
}))

import { ContactSection } from "../contact-section"

let onMutate: ReturnType<typeof vi.fn>

beforeEach(() => {
  mockUpdateContact.mockClear()
  mockUpdateContact.mockResolvedValue({ ok: true, data: undefined })
  mockShowSuccess.mockClear()
  mockShowError.mockClear()
  onMutate = vi.fn()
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
      onMutate={onMutate as unknown as () => void}
      {...over}
    />,
  )

describe("ContactSection", () => {
  it("renders section title 'Contato' as h3", () => {
    render(
      <ContactSection
        email="f@x.com"
        phone="34999999999"
        fullName="Felipe"
        submissionId="s1"
        onMutate={vi.fn()}
      />,
    )
    expect(screen.getByRole("heading", { level: 3, name: /contato/i })).toBeInTheDocument()
  })

  it("renders email and phone with copy buttons", () => {
    render(
      <ContactSection
        email="f@x.com"
        phone="34999999999"
        fullName="Felipe"
        submissionId="s1"
        onMutate={vi.fn()}
      />,
    )
    expect(screen.getByLabelText("Copiar e-mail")).toBeInTheDocument()
    expect(screen.getByLabelText("Copiar telefone")).toBeInTheDocument()
  })

  it("edit buttons have aria-label and are keyboard-focusable", async () => {
    const user = userEvent.setup()
    renderSection()
    const emailEditBtn = screen.getByRole("button", { name: /editar e-mail/i })
    const phoneEditBtn = screen.getByRole("button", { name: /editar telefone/i })
    expect(emailEditBtn).toHaveAttribute("aria-label", "Editar e-mail")
    expect(phoneEditBtn).toHaveAttribute("aria-label", "Editar telefone")
    expect(emailEditBtn).toHaveAttribute("type", "button")
    expect(phoneEditBtn).toHaveAttribute("type", "button")
    emailEditBtn.focus()
    expect(emailEditBtn).toHaveFocus()
    await user.keyboard("{Enter}")
    expect(screen.getByRole("textbox", { name: /e-mail/i })).toBeInTheDocument()
  })

  it("renders the email and phone as mailto and tel links", () => {
    render(
      <ContactSection
        email="f@x.com"
        phone="34999999999"
        fullName="Felipe"
        submissionId="s1"
        onMutate={vi.fn()}
      />,
    )
    expect(screen.getByRole("link", { name: "f@x.com" })).toHaveAttribute("href", "mailto:f@x.com")
    expect(screen.getByRole("link", { name: /\(34\)\s*99999-9999/ })).toHaveAttribute(
      "href",
      "tel:+5534999999999",
    )
  })

  it("forwards a phone already in E.164 format without double-prefixing", () => {
    render(
      <ContactSection
        email="f@x.com"
        phone="+44 20 7946 0958"
        fullName="Felipe"
        submissionId="s1"
        onMutate={vi.fn()}
      />,
    )
    expect(screen.getByRole("link", { name: /\+44 20 7946 0958/ })).toHaveAttribute(
      "href",
      "tel:+442079460958",
    )
  })

  it("falls back to the Brazil prefix for a short unprefixed number", () => {
    render(
      <ContactSection
        email="f@x.com"
        phone="999999999"
        fullName="Felipe"
        submissionId="s1"
        onMutate={vi.fn()}
      />,
    )
    expect(screen.getByRole("link", { name: /999999999/ })).toHaveAttribute(
      "href",
      "tel:+55999999999",
    )
  })

  it("click on email value reveals an input with aria-label='E-mail' seeded with current value", async () => {
    const user = userEvent.setup()
    renderSection()
    await user.click(screen.getByRole("button", { name: /editar e-mail/i }))
    const input = screen.getByRole("textbox", { name: /e-mail/i }) as HTMLInputElement
    expect(input.value).toBe("f@x.com")
    expect(screen.queryByRole("link", { name: "f@x.com" })).not.toBeInTheDocument()
  })

  it("click on phone value reveals an input with aria-label='Telefone' seeded with raw value", async () => {
    const user = userEvent.setup()
    renderSection()
    await user.click(screen.getByRole("button", { name: /editar telefone/i }))
    const input = screen.getByRole("textbox", { name: /telefone/i }) as HTMLInputElement
    expect(input.value).toBe("34999999999")
  })

  it("Enter key on email calls updateLeadContactAction + onMutate and shows success toast", async () => {
    const user = userEvent.setup()
    renderSection()
    await user.click(screen.getByRole("button", { name: /editar e-mail/i }))
    const input = screen.getByRole("textbox", { name: /e-mail/i })
    await user.clear(input)
    await user.type(input, "new@x.com")
    await user.keyboard("{Enter}")
    expect(mockUpdateContact).toHaveBeenCalledWith({
      submissionId: "s1",
      fullName: "Felipe",
      email: "new@x.com",
      phone: "34999999999",
    })
    expect(onMutate).toHaveBeenCalled()
    expect(mockShowSuccess).toHaveBeenCalled()
    expect(screen.queryByRole("textbox", { name: /e-mail/i })).not.toBeInTheDocument()
  })

  it("clicking Salvar button saves without needing Enter key", async () => {
    const user = userEvent.setup()
    renderSection()
    await user.click(screen.getByRole("button", { name: /editar e-mail/i }))
    const input = screen.getByRole("textbox", { name: /e-mail/i })
    await user.clear(input)
    await user.type(input, "new@x.com")
    await user.click(screen.getByRole("button", { name: /^Salvar$/i }))
    expect(mockUpdateContact).toHaveBeenCalledWith({
      submissionId: "s1",
      fullName: "Felipe",
      email: "new@x.com",
      phone: "34999999999",
    })
    expect(onMutate).toHaveBeenCalled()
    expect(mockShowSuccess).toHaveBeenCalled()
    expect(screen.queryByRole("textbox", { name: /e-mail/i })).not.toBeInTheDocument()
  })

  it("clicking Cancelar button discards the draft without saving", async () => {
    const user = userEvent.setup()
    renderSection()
    await user.click(screen.getByRole("button", { name: /editar e-mail/i }))
    const input = screen.getByRole("textbox", { name: /e-mail/i })
    await user.clear(input)
    await user.type(input, "new@x.com")
    await user.click(screen.getByRole("button", { name: /^Cancelar$/i }))
    expect(mockUpdateContact).not.toHaveBeenCalled()
    expect(screen.queryByRole("textbox", { name: /e-mail/i })).not.toBeInTheDocument()
  })

  it("Escape key cancels edit without calling the action", async () => {
    const user = userEvent.setup()
    renderSection()
    await user.click(screen.getByRole("button", { name: /editar e-mail/i }))
    await user.keyboard("{Escape}")
    expect(mockUpdateContact).not.toHaveBeenCalled()
    expect(screen.queryByRole("textbox", { name: /e-mail/i })).not.toBeInTheDocument()
  })

  it("Escape in inline edit does not bubble to a parent Escape handler (BUG-004)", async () => {
    const user = userEvent.setup()
    const parentEscape = vi.fn()
    render(
      <div onKeyDown={(e) => { if (e.key === "Escape") parentEscape() }}>
        <ContactSection
          email="f@x.com"
          phone="34999999999"
          fullName="Felipe"
          submissionId="s1"
          onMutate={vi.fn()}
        />
      </div>,
    )
    await user.click(screen.getByRole("button", { name: /editar e-mail/i }))
    await user.keyboard("{Escape}")
    // Edit mode exited locally...
    expect(screen.queryByRole("textbox", { name: /e-mail/i })).not.toBeInTheDocument()
    // ...without the parent Escape handler firing (which would close the drawer).
    expect(parentEscape).not.toHaveBeenCalled()
  })

  it("CopyButton is hidden for the editing row but visible for the other row", async () => {
    const user = userEvent.setup()
    renderSection()
    await user.click(screen.getByRole("button", { name: /editar e-mail/i }))
    expect(screen.queryByLabelText("Copiar e-mail")).not.toBeInTheDocument()
    expect(screen.getByLabelText("Copiar telefone")).toBeInTheDocument()
  })

  it("editing one row does not put the other row in edit mode", async () => {
    const user = userEvent.setup()
    renderSection()
    await user.click(screen.getByRole("button", { name: /editar e-mail/i }))
    expect(screen.getAllByRole("textbox")).toHaveLength(1)
    expect(screen.getByRole("link", { name: /\(34\)\s*99999-9999/ })).toBeInTheDocument()
  })

  it("clicking the other row's edit button while editing does not start editing it", async () => {
    const user = userEvent.setup()
    renderSection()
    await user.click(screen.getByRole("button", { name: /editar e-mail/i }))
    // Email is now in edit mode; type a partial draft.
    const emailInput = screen.getByRole("textbox", { name: /e-mail/i })
    await user.clear(emailInput)
    await user.type(emailInput, "draft@x.com")
    // Click the phone edit button — should be a no-op, not switch editors.
    await user.click(screen.getByRole("button", { name: /editar telefone/i }))
    // Email editor is still open with the in-progress draft intact.
    expect(screen.getByRole("textbox", { name: /e-mail/i })).toHaveValue("draft@x.com")
    // Phone editor did NOT open.
    expect(screen.queryByRole("textbox", { name: /telefone/i })).not.toBeInTheDocument()
  })

  it("save failure shows error toast and stays in edit mode", async () => {
    mockUpdateContact.mockResolvedValueOnce({ ok: false, error: "fail" })
    const user = userEvent.setup()
    renderSection()
    await user.click(screen.getByRole("button", { name: /editar e-mail/i }))
    const input = screen.getByRole("textbox", { name: /e-mail/i })
    await user.clear(input)
    await user.type(input, "new@x.com")
    await user.keyboard("{Enter}")
    expect(mockShowError).toHaveBeenCalledWith("fail")
    expect(onMutate).not.toHaveBeenCalled()
    expect(screen.getByRole("textbox", { name: /e-mail/i })).toBeInTheDocument()
  })

  it("renders the inline edit field through the shared Input primitive (data-slot='input')", async () => {
    const user = userEvent.setup()
    renderSection()
    await user.click(screen.getByRole("button", { name: /editar e-mail/i }))
    expect(screen.getByRole("textbox", { name: /e-mail/i })).toHaveAttribute("data-slot", "input")
  })

  // G3: section heading is a Manrope group label, not a tracked uppercase
  // eyebrow (docs/design.md §6 Don't: "at most one tracked eyebrow per
  // logical section" / drawer section chrome uses group-label style).
  it("renders the 'Contato' heading as a Manrope group label (no tracked uppercase eyebrow)", () => {
    renderSection()
    const heading = screen.getByRole("heading", { level: 3, name: /contato/i })
    const cn = heading.className
    expect(cn).toContain("text-sm")
    expect(cn).toContain("font-medium")
    expect(cn).toContain("text-muted-foreground")
    expect(cn).not.toContain("uppercase")
    expect(cn).not.toContain("tracking-[0.2em]")
  })
})
