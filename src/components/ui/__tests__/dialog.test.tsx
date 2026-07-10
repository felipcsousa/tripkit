// @vitest-environment jsdom
import { describe, it, expect } from "vitest"
import { render, screen } from "@testing-library/react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog"

describe("Dialog — semantic wiring", () => {
  it("DialogContent renders with role=dialog", () => {
    render(
      <Dialog open>
        <DialogContent>
          <DialogTitle>Título</DialogTitle>
        </DialogContent>
      </Dialog>
    )
    const content = screen.getByRole("dialog")
    expect(content).toBeInTheDocument()
    expect(content).toHaveAttribute("data-slot", "dialog-content")
  })

  it("DialogTitle establishes aria-labelledby on the dialog content", () => {
    render(
      <Dialog open>
        <DialogContent>
          <DialogTitle>Título do diálogo</DialogTitle>
        </DialogContent>
      </Dialog>
    )
    const content = screen.getByRole("dialog")
    const labelledBy = content.getAttribute("aria-labelledby")
    expect(labelledBy).toBeTruthy()
    const title = screen.getByText("Título do diálogo")
    expect(title.id).toBe(labelledBy)
  })

  it("DialogDescription establishes aria-describedby on the dialog content", () => {
    render(
      <Dialog open>
        <DialogContent>
          <DialogTitle>Título</DialogTitle>
          <DialogDescription>Descrição do diálogo</DialogDescription>
        </DialogContent>
      </Dialog>
    )
    const content = screen.getByRole("dialog")
    const describedBy = content.getAttribute("aria-describedby")
    expect(describedBy).toBeTruthy()
    const description = screen.getByText("Descrição do diálogo")
    expect(description.id).toBe(describedBy)
  })

  it("renders a close button with sr-only 'Fechar' label (icon-sm ghost)", () => {
    render(
      <Dialog open>
        <DialogContent>
          <DialogTitle>Título</DialogTitle>
        </DialogContent>
      </Dialog>
    )
    const closeButton = document.querySelector(
      '[data-slot="dialog-close"]'
    ) as HTMLElement | null
    expect(closeButton).not.toBeNull()
    const srLabel = closeButton!.querySelector(".sr-only")
    expect(srLabel).not.toBeNull()
    expect(srLabel!.textContent).toBe("Fechar")
  })

  it("centers with inset-0 + m-auto + h-fit (avoids left:0 + translate -50% off-screen bug)", () => {
    render(
      <Dialog open>
        <DialogContent>
          <DialogTitle>Título</DialogTitle>
        </DialogContent>
      </Dialog>,
    )
    const content = screen.getByRole("dialog")
    expect(content.className).toMatch(/\binset-0\b/)
    expect(content.className).toMatch(/\bm-auto\b/)
    expect(content.className).toMatch(/\bh-fit\b/)
    expect(content.className).not.toMatch(/-translate-x-1\/2/)
    expect(content.className).not.toMatch(/left-1\/2/)
  })
})
