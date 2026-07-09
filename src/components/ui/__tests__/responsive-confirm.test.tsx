// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, cleanup, screen } from "@testing-library/react"

const { useIsMobileMock } = vi.hoisted(() => ({
  useIsMobileMock: vi.fn(),
}))

vi.mock("@/hooks/use-is-mobile", () => ({
  useIsMobile: () => useIsMobileMock(),
}))

import {
  ResponsiveConfirm,
  ResponsiveConfirmBody,
  ResponsiveConfirmFooter,
  ResponsiveConfirmHeader,
} from "@/components/ui/responsive-confirm"

beforeEach(() => {
  useIsMobileMock.mockReset()
})

afterEach(() => {
  cleanup()
})

describe("ResponsiveConfirm — semantic surface", () => {
  it("exposes the data-slot='responsive-confirm' test hook on desktop", () => {
    useIsMobileMock.mockReturnValue(false)
    const { container } = render(
      <ResponsiveConfirm open onOpenChange={() => {}}>
        <p>corpo</p>
      </ResponsiveConfirm>
    )
    const wrapper = container.querySelector(
      "[data-slot='responsive-confirm']"
    )
    expect(wrapper).not.toBeNull()
  })

  it("renders with role=dialog", () => {
    useIsMobileMock.mockReturnValue(false)
    render(
      <ResponsiveConfirm open onOpenChange={() => {}}>
        <p>corpo</p>
      </ResponsiveConfirm>
    )
    expect(screen.getByRole("dialog")).toBeInTheDocument()
  })

  it("renders the title in the header", () => {
    useIsMobileMock.mockReturnValue(false)
    render(
      <ResponsiveConfirm
        open
        onOpenChange={() => {}}
        title="Excluir viagem?"
        description="Esta ação não pode ser desfeita."
      >
        <p>corpo</p>
      </ResponsiveConfirm>
    )
    const title = screen.getByText("Excluir viagem?")
    expect(title).toBeInTheDocument()
    const header = title.closest("[data-slot='responsive-confirm-header']")
    expect(header).not.toBeNull()
  })

  it("renders the description in the header", () => {
    useIsMobileMock.mockReturnValue(false)
    render(
      <ResponsiveConfirm
        open
        onOpenChange={() => {}}
        title="Excluir viagem?"
        description="Esta ação não pode ser desfeita."
      >
        <p>corpo</p>
      </ResponsiveConfirm>
    )
    expect(
      screen.getByText("Esta ação não pode ser desfeita.")
    ).toBeInTheDocument()
  })

  it("adds border-destructive/30 when destructive=true", () => {
    useIsMobileMock.mockReturnValue(false)
    const { baseElement } = render(
      <ResponsiveConfirm
        open
        onOpenChange={() => {}}
        destructive
        title="Ação destrutiva"
      >
        <p>corpo</p>
      </ResponsiveConfirm>
    )
    const dialog = baseElement.querySelector(
      "[data-slot='dialog-content']"
    ) as HTMLElement | null
    expect(dialog).not.toBeNull()
    expect(dialog!.className).toContain("border-destructive/30")
  })

  it("does NOT add the destructive border when destructive is not set", () => {
    useIsMobileMock.mockReturnValue(false)
    const { baseElement } = render(
      <ResponsiveConfirm open onOpenChange={() => {}} title="Confirmação">
        <p>corpo</p>
      </ResponsiveConfirm>
    )
    const dialog = baseElement.querySelector(
      "[data-slot='dialog-content']"
    ) as HTMLElement | null
    expect(dialog).not.toBeNull()
    expect(dialog!.className).not.toContain("border-destructive/30")
  })

  it("renders children inside the surface", () => {
    useIsMobileMock.mockReturnValue(false)
    render(
      <ResponsiveConfirm open onOpenChange={() => {}} title="Confirmação">
        <p>conteúdo do corpo</p>
      </ResponsiveConfirm>
    )
    expect(screen.getByText("conteúdo do corpo")).toBeInTheDocument()
  })
})

describe("ResponsiveConfirm — mobile branch", () => {
  it("renders as a bottom sheet (not centered dialog) when useIsMobile returns true", () => {
    useIsMobileMock.mockReturnValue(true)
    const { baseElement } = render(
      <ResponsiveConfirm open onOpenChange={() => {}} title="Confirmação mobile">
        <p>corpo mobile</p>
      </ResponsiveConfirm>
    )
    const sheetContent = baseElement.querySelector(
      "[data-slot='sheet-content']"
    ) as HTMLElement | null
    expect(sheetContent).not.toBeNull()
    expect(sheetContent!.getAttribute("data-side")).toBe("bottom")
  })

  it("falls back to aria-label when title and description are omitted", () => {
    useIsMobileMock.mockReturnValue(false)
    const { baseElement } = render(
      <ResponsiveConfirm open onOpenChange={() => {}}>
        <ResponsiveConfirmFooter>
          <p>custom header via children</p>
        </ResponsiveConfirmFooter>
      </ResponsiveConfirm>
    )
    const dialog = baseElement.querySelector(
      "[data-slot='dialog-content']"
    ) as HTMLElement | null
    expect(dialog).not.toBeNull()
    expect(dialog!.getAttribute("aria-label")).toBe("Confirmação")
  })
})

describe("ResponsiveConfirmHeader / Body / Footer slot composition", () => {
  it("ResponsiveConfirmHeader renders the chrome border separator", () => {
    useIsMobileMock.mockReturnValue(false)
    render(
      <ResponsiveConfirm open onOpenChange={() => {}}>
        <ResponsiveConfirmHeader data-testid="confirm-header">
          Cabeçalho
        </ResponsiveConfirmHeader>
      </ResponsiveConfirm>
    )
    const header = screen.getByTestId("confirm-header")
    expect(header.className).toContain("border-b")
    expect(header.className).toContain("border-border-subtle")
  })

  it("ResponsiveConfirmBody renders children inside the surface", () => {
    useIsMobileMock.mockReturnValue(false)
    render(
      <ResponsiveConfirm open onOpenChange={() => {}}>
        <ResponsiveConfirmBody data-testid="confirm-body">
          corpo do confirm
        </ResponsiveConfirmBody>
      </ResponsiveConfirm>
    )
    const body = screen.getByTestId("confirm-body")
    expect(body.textContent).toBe("corpo do confirm")
    expect(body.className).toContain("px-4")
    expect(body.className).toContain("pb-4")
  })

  it("ResponsiveConfirmFooter uses margin-based separation (NO border-t)", () => {
    useIsMobileMock.mockReturnValue(false)
    render(
      <ResponsiveConfirm open onOpenChange={() => {}}>
        <ResponsiveConfirmFooter data-testid="confirm-footer">
          ações
        </ResponsiveConfirmFooter>
      </ResponsiveConfirm>
    )
    const footer = screen.getByTestId("confirm-footer")
    expect(footer.className).toContain("mt-auto")
    // design.md §6: action footers must NOT carry hairlines — use
    // margin-based separation instead. ResponsiveConfirmFooter must
    // never add a `border-t` even though its sibling
    // ResponsiveSurfaceFooter does (the surface owns a chrome footer;
    // the confirm footer lives below content blocks that already
    // have their own vertical rhythm).
    expect(footer.className).not.toContain("border-t")
  })
})
