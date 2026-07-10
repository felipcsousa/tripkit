// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"

const { useIsMobileMock } = vi.hoisted(() => ({
  useIsMobileMock: vi.fn(),
}))

vi.mock("@/hooks/use-is-mobile", () => ({
  useIsMobile: () => useIsMobileMock(),
}))

import { MarkAsPaidDialog } from "../mark-as-paid-dialog"

afterEach(cleanup)

beforeEach(() => {
  useIsMobileMock.mockReset()
  useIsMobileMock.mockReturnValue(false)
})

const baseProps = {
  open: true,
  onOpenChange: () => {},
  onConfirm: () => {},
  amountCents: 50000,
  paidAt: "2026-06-27",
  paidMethod: "pix" as const,
}

describe("MarkAsPaidDialog action verb", () => {
  it("uses the 'Registrar pagamento' verb on the confirm button (not 'Confirmar')", () => {
    render(<MarkAsPaidDialog {...baseProps} />)
    expect(screen.getByRole("button", { name: /registrar pagamento/i })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: /^confirmar$/i })).not.toBeInTheDocument()
  })
})

describe("MarkAsPaidDialog — surface ownership (ResponsiveConfirm)", () => {
  it("renders inside the ResponsiveConfirm wrapper (data-slot='responsive-confirm')", () => {
    // The previous implementation used Sheet directly with desktop
    // centering hacks. The surface decision (Sheet vs Dialog) now
    // belongs to ResponsiveConfirm, so the confirm surface carries
    // the responsive-confirm test hook rather than appearing as a
    // naked Sheet.
    const { container } = render(<MarkAsPaidDialog {...baseProps} />)
    const wrapper = container.querySelector(
      "[data-slot='responsive-confirm']"
    )
    expect(wrapper).not.toBeNull()
  })

  it("BUG-001: on desktop uses Dialog (not bottom Sheet) so the panel stays in viewport", () => {
    useIsMobileMock.mockReturnValue(false)
    const { baseElement } = render(<MarkAsPaidDialog {...baseProps} />)
    const dialog = baseElement.querySelector("[data-slot='dialog-content']")
    const sheet = baseElement.querySelector("[data-slot='sheet-content']")
    expect(dialog).not.toBeNull()
    expect(sheet).toBeNull()
    // Bulletproof centering: inset-0 + m-auto + h-fit (no left:0 + -50% translate clash)
    expect(dialog!.className).toMatch(/\binset-0\b/)
    expect(dialog!.className).toMatch(/\bm-auto\b/)
    expect(dialog!.className).toMatch(/\bh-fit\b/)
    expect(dialog!.className).not.toMatch(/-translate-x-1\/2/)
  })

  it("on mobile still uses a bottom sheet", () => {
    useIsMobileMock.mockReturnValue(true)
    const { baseElement } = render(<MarkAsPaidDialog {...baseProps} />)
    const sheet = baseElement.querySelector(
      "[data-slot='sheet-content']",
    ) as HTMLElement | null
    expect(sheet).not.toBeNull()
    expect(sheet!.getAttribute("data-side")).toBe("bottom")
  })

  it("states that method, full amount, and payment date are fixed for this version", () => {
    const { baseElement } = render(<MarkAsPaidDialog {...baseProps} />)
    const text = baseElement.textContent ?? ""
    expect(text).toMatch(/valor integral/i)
    expect(text).toMatch(/Pix/)
    expect(text).toMatch(/Nesta versão/)
    expect(text).toMatch(/próxima versão/)
    expect(text).toMatch(/fixo/)
  })
})

describe("MarkAsPaidDialog — mono rule (docs/design.md §3)", () => {
  it("wraps the Valor amount in a font-mono tabular-nums element", () => {
    render(<MarkAsPaidDialog {...baseProps} />)
    // BaseUI Sheet renders the content twice (visible + inert
    // portal), so the amount appears in more than one <dd>. Assert
    // every match is mono-wrapped.
    const amounts = screen.getAllByText(/R\$\s*500,00/)
    expect(amounts.length).toBeGreaterThan(0)
    for (const amount of amounts) {
      const wrapper = amount.closest("dd")
      expect(wrapper).not.toBeNull()
      expect(wrapper!.className).toContain("font-mono")
      expect(wrapper!.className).toContain("tabular-nums")
    }
  })

  it("wraps the paid date in a font-mono tabular-nums element", () => {
    render(<MarkAsPaidDialog {...baseProps} />)
    const dates = screen.getAllByText("27 jun")
    expect(dates.length).toBeGreaterThan(0)
    for (const date of dates) {
      const wrapper = date.closest("dd")
      expect(wrapper).not.toBeNull()
      expect(wrapper!.className).toContain("font-mono")
      expect(wrapper!.className).toContain("tabular-nums")
    }
  })
})
