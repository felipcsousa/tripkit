// @vitest-environment jsdom
import { describe, it, expect } from "vitest"
import { render, screen } from "@testing-library/react"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"

describe("SheetTitle typography", () => {
  it("does not apply the display (Fraunces) font", () => {
    render(
      <Sheet open>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Título do modal</SheetTitle>
          </SheetHeader>
        </SheetContent>
      </Sheet>
    )
    const title = screen.getByText("Título do modal")
    expect(title.className).not.toMatch(/font-heading/)
  })

  it("uses shadow-md (not shadow-lg) on content", () => {
    render(
      <Sheet open>
        <SheetContent data-testid="sheet-content" />
      </Sheet>
    )
    const content = screen.getByTestId("sheet-content")
    expect(content.className).toMatch(/shadow-md/)
    expect(content.className).not.toMatch(/shadow-lg/)
  })
})
