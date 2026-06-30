// @vitest-environment jsdom
import { describe, it, expect, vi, beforeAll, afterEach } from "vitest"
import { render, screen, fireEvent, cleanup } from "@testing-library/react"
import { CopyLinkButton } from "../copy-link-button"

beforeAll(() => {
  // jsdom has no clipboard API
  Object.assign(navigator, {
    clipboard: { writeText: vi.fn().mockResolvedValue(undefined) },
  })
})

afterEach(() => {
  cleanup()
  vi.mocked(navigator.clipboard.writeText).mockClear()
})

describe("<CopyLinkButton />", () => {
  it("renders the idle 'Copiar link' label", () => {
    render(<CopyLinkButton href="/f/acme/trip" />)
    expect(screen.getByRole("button", { name: /copiar link/i })).toBeInTheDocument()
  })

  it("swaps the accessible name to 'Copiado' after clicking", async () => {
    render(<CopyLinkButton href="/f/acme/trip" />)
    fireEvent.click(screen.getByRole("button", { name: /copiar link/i }))
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
      expect.stringContaining("/f/acme/trip"),
    )
    // The click handler is async (awaits the clipboard write); findByRole
    // polls until the label state swap renders.
    expect(await screen.findByRole("button", { name: /copiado/i })).toBeInTheDocument()
  })

  it("copies the absolute URL when given a relative path", async () => {
    render(<CopyLinkButton href="/f/acme/trip" />)
    fireEvent.click(screen.getByRole("button", { name: /copiar link/i }))
    await screen.findByRole("button", { name: /copiado/i })
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
      expect.stringMatching(/^https?:\/\/[^/]+\/f\/acme\/trip$/),
    )
  })
})
