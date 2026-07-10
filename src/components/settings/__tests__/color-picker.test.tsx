// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { ColorPicker } from "../color-picker"

afterEach(() => cleanup())

describe("ColorPicker", () => {
  it("renders current hex value in the input", () => {
    render(<ColorPicker value="#FFCC24" onChange={() => {}} />)
    expect(screen.getByDisplayValue("#FFCC24")).toBeInTheDocument()
  })

  it("renders an HSL color picker (react-colorful) in portal when open", async () => {
    const user = userEvent.setup()
    render(<ColorPicker value="#FFCC24" onChange={() => {}} />)
    expect(document.querySelector(".react-colorful")).not.toBeInTheDocument()
    await user.click(screen.getByLabelText(/cor atual/i))
    expect(document.querySelector(".react-colorful")).toBeInTheDocument()
  })

  it("swatch has aria-haspopup='dialog' (Base UI Popover trigger)", () => {
    render(<ColorPicker id="test-color" value="#FFCC24" onChange={() => {}} />)
    const swatch = screen.getByLabelText(/cor atual/i)
    expect(swatch).toHaveAttribute("aria-haspopup", "dialog")
  })

  it("opens popover anchored to swatch when clicked", async () => {
    const user = userEvent.setup()
    render(<ColorPicker id="test-color" value="#FFCC24" onChange={() => {}} />)
    const swatch = screen.getByLabelText(/cor atual/i)
    await user.click(swatch)
    // Popover content with HexColorPicker should be visible
    expect(document.querySelector(".react-colorful")).toBeVisible()
  })

  it("calls onChange when typing a valid hex", async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<ColorPicker value="#FFCC24" onChange={onChange} />)
    const input = screen.getByDisplayValue("#FFCC24")
    await user.clear(input)
    await user.type(input, "#FF0000")
    expect(onChange).toHaveBeenCalled()
    const calls = onChange.mock.calls
    expect(calls[calls.length - 1][0].toLowerCase()).toBe("#ff0000")
  })

  it("respects disabled prop", () => {
    render(<ColorPicker value="#FFCC24" onChange={() => {}} disabled />)
    expect(screen.getByDisplayValue("#FFCC24")).toBeDisabled()
  })

  it("renders a swatch button with the current color background", () => {
    render(<ColorPicker value="#FF0000" onChange={() => {}} />)
    const swatch = screen.getByLabelText(/cor atual/i)
    expect(swatch).toBeInTheDocument()
    expect(swatch).toHaveStyle({ backgroundColor: "#FF0000" })
  })

  it("renders 8 curated swatches inside the popover", async () => {
    const user = userEvent.setup()
    render(<ColorPicker value="#FFCC24" onChange={() => {}} />)
    await user.click(screen.getByLabelText(/cor atual/i))
    // 8 curated swatches inside the popover. The main swatch outside the
    // popover also matches the "Cor X" pattern, so filter by being inside
    // a [role="dialog"] (the Base UI Popover popup).
    const dialog = await screen.findByRole("dialog")
    expect(dialog.querySelectorAll('button[aria-label^="Cor "]')).toHaveLength(8)
  })

  it("calls onChange when clicking a curated swatch", async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<ColorPicker value="#FFCC24" onChange={onChange} />)
    await user.click(screen.getByLabelText(/cor atual/i))
    const dialog = await screen.findByRole("dialog")
    const blueSwatch = dialog.querySelector<HTMLButtonElement>('button[aria-label="Cor #2563EB"]')
    expect(blueSwatch).not.toBeNull()
    await user.click(blueSwatch!)
    expect(onChange).toHaveBeenCalledWith("#2563EB")
  })

  it("allows selecting the #16A34A swatch (low-contrast warning lives on the form)", async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<ColorPicker value="#FFCC24" onChange={onChange} />)
    await user.click(screen.getByLabelText(/cor atual/i))
    const dialog = await screen.findByRole("dialog")
    const greenSwatch = dialog.querySelector<HTMLButtonElement>('button[aria-label="Cor #16A34A"]')
    expect(greenSwatch).not.toBeNull()
    expect(greenSwatch!).not.toBeDisabled()
    await user.click(greenSwatch!)
    expect(onChange).toHaveBeenCalledWith("#16A34A")
  })
})
