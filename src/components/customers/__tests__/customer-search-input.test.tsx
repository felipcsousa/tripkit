// @vitest-environment jsdom

import { describe, it, expect, vi, afterEach } from "vitest"
import { render, screen, cleanup, fireEvent } from "@testing-library/react"
import { CustomerSearchInput } from "../customer-search-input"

afterEach(() => cleanup())

describe("<CustomerSearchInput />", () => {
  it("renders an input with placeholder", () => {
    render(<CustomerSearchInput value="" onChange={() => {}} />)
    expect(screen.getByPlaceholderText(/Buscar/i)).toBeInTheDocument()
  })

  it("renders the controlled value", () => {
    render(<CustomerSearchInput value="maria" onChange={() => {}} />)
    expect(screen.getByRole<HTMLInputElement>("searchbox").value).toBe("maria")
  })

  it("reflects prop changes via rerender", () => {
    const { rerender } = render(<CustomerSearchInput value="abc" onChange={() => {}} />)
    expect(screen.getByRole<HTMLInputElement>("searchbox").value).toBe("abc")
    rerender(<CustomerSearchInput value="xyz" onChange={() => {}} />)
    expect(screen.getByRole<HTMLInputElement>("searchbox").value).toBe("xyz")
  })

  it("calls onChange with the typed string on user input", () => {
    const onChange = vi.fn()
    render(<CustomerSearchInput value="" onChange={onChange} />)
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "foo" } })
    expect(onChange).toHaveBeenCalledWith("foo")
  })

  it("exposes searchbox role with accessible name", () => {
    render(<CustomerSearchInput value="" onChange={() => {}} />)
    expect(screen.getByRole("searchbox", { name: /Buscar clientes/i })).toBeInTheDocument()
  })

  it("renders through the shared Input primitive (data-slot='input')", () => {
    render(<CustomerSearchInput value="" onChange={() => {}} />)
    expect(screen.getByRole("searchbox")).toHaveAttribute("data-slot", "input")
  })

  describe("clear control (P2 critique: search more discoverable)", () => {
    it("does not render a clear button while the input is empty", () => {
      render(<CustomerSearchInput value="" onChange={() => {}} />)
      expect(
        screen.queryByRole("button", { name: /limpar busca/i }),
      ).toBeNull()
    })

    it("renders a clear button when the value is non-empty", () => {
      render(<CustomerSearchInput value="maria" onChange={() => {}} />)
      const clear = screen.getByRole("button", { name: /limpar busca/i })
      expect(clear).toBeInTheDocument()
      expect(clear).toHaveAttribute("data-testid", "customer-search-clear")
    })

    it("clicking the clear button invokes onChange with an empty string", () => {
      const onChange = vi.fn()
      render(<CustomerSearchInput value="maria" onChange={onChange} />)
      fireEvent.click(screen.getByRole("button", { name: /limpar busca/i }))
      expect(onChange).toHaveBeenCalledTimes(1)
      expect(onChange).toHaveBeenCalledWith("")
    })

    it("the clear button carries the mobile 44x44 touch-target contract (min-h-11 + min-w-11)", () => {
      // AGENTS.md: every interactive element needs a minimum 44x44
      // touch target on mobile (h-11/w-11). The clear button's
      // rendered hit area is 44px on mobile (min-h-11 + min-w-11)
      // even though the visible icon is 16px. Desktop shrinks to
      // `md:min-h-0 md:min-w-0 md:size-7` (28px) so it fits the h-9
      // search field.
      render(<CustomerSearchInput value="maria" onChange={() => {}} />)
      const clear = screen.getByRole("button", { name: /limpar busca/i })
      expect(clear).toHaveAttribute("type", "button")
      expect(clear.className).toMatch(/\bmin-h-11\b/)
      expect(clear.className).toMatch(/\bmin-w-11\b/)
      expect(clear.className).toMatch(/\bmd:min-h-0\b/)
      expect(clear.className).toMatch(/\bmd:size-7\b/)
    })

    it("hides the clear button again after clearing (re-render with empty value)", () => {
      const { rerender } = render(
        <CustomerSearchInput value="maria" onChange={() => {}} />,
      )
      expect(
        screen.getByRole("button", { name: /limpar busca/i }),
      ).toBeInTheDocument()
      rerender(<CustomerSearchInput value="" onChange={() => {}} />)
      expect(
        screen.queryByRole("button", { name: /limpar busca/i }),
      ).toBeNull()
    })
  })

  describe("clear-control reserved space (final-review polish)", () => {
    it("the searchbox reserves mobile right padding for the 44px clear button", () => {
      // Contract: on mobile the clear button's left edge sits at
      // `right-1` (4px) + `min-w-11` (44px) = 48px from the
      // container's right edge. The input's right padding must be at
      // least that wide so typed text never slides under the chip.
      // `pr-12` = 48px meets that floor exactly.
      render(<CustomerSearchInput value="maria" onChange={() => {}} />)
      const input = screen.getByRole("searchbox")
      expect(input.className).toMatch(/\bpr-12\b/)
    })

    it("the searchbox keeps a smaller desktop right padding so the h-9 field stays compact", () => {
      // On desktop the clear button is `md:right-2` (8px) +
      // `md:size-7` (28px) = 36px from the right edge. `md:pr-10`
      // (40px) gives the text a comfortable margin without bloating
      // the desktop field.
      render(<CustomerSearchInput value="maria" onChange={() => {}} />)
      const input = screen.getByRole("searchbox")
      expect(input.className).toMatch(/\bmd:pr-10\b/)
    })

    it("the right padding on mobile is at least the clear button's mobile footprint", () => {
      // Belt-and-suspenders: parse the pr-N class to confirm the
      // computed right padding is ≥ the clear button's mobile width
      // (44px) plus the right offset (4px) = 48px. This guards
      // against a future refactor that swaps pr-12 for a smaller
      // utility (e.g. pr-10) without re-running the visual contract.
      render(<CustomerSearchInput value="maria" onChange={() => {}} />)
      const input = screen.getByRole("searchbox")
      const mobilePr = input.className.match(/(^|\s)pr-(\d+)\b/)
      expect(mobilePr).not.toBeNull()
      const tailwindStep = Number(mobilePr![2])
      // Tailwind spacing: 1 step = 0.25rem. rem = 16px (browser
      // default), so 1 step = 4px. `pr-12` = 48px = 44 (touch target)
      // + 4 (right-1).
      expect(tailwindStep * 4).toBeGreaterThanOrEqual(48)
    })
  })
})
