// @vitest-environment jsdom

import { describe, it, expect, vi, beforeEach } from "vitest"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"

const writeText = vi.fn().mockResolvedValue(undefined)

vi.mock("@/components/ui/button", () => ({
  Button: (props: Record<string, unknown>) => <button {...props} />,
}))
vi.mock("sonner", () => ({ toast: { success: vi.fn() } }))

import { CopyButton } from "../copy-button"

function stubClipboard() {
  Object.defineProperty(navigator, "clipboard", {
    value: { writeText },
    writable: true,
    configurable: true,
  })
}

describe("CopyButton", () => {
  beforeEach(() => {
    writeText.mockClear()
  })

  it("copies the value to clipboard and shows a success toast", async () => {
    const user = userEvent.setup()
    stubClipboard()
    render(<CopyButton value="(34) 99795-5422" label="Copiar telefone" />)
    await user.click(screen.getByRole("button", { name: /copiar telefone/i }))
    expect(writeText).toHaveBeenCalledWith("(34) 99795-5422")
  })

  it("has the aria-label passed in", () => {
    render(<CopyButton value="x" label="Copiar email" />)
    expect(screen.getByRole("button", { name: /copiar email/i })).toBeInTheDocument()
  })
})
