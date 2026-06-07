// @vitest-environment jsdom

import { describe, it, expect, vi, afterEach } from "vitest"
import { render, fireEvent, cleanup } from "@testing-library/react"
import { useState } from "react"
import { CurrencyInput, parseRawToCents } from "../currency-input"

afterEach(() => cleanup())

function getInput(container: HTMLElement) {
  const input = container.querySelector("input")
  if (!input) throw new Error("input not found")
  return input as HTMLInputElement
}

function Controlled({ initial = 0, onChange }: { initial?: number; onChange?: (c: number) => void }) {
  const [cents, setCents] = useState(initial)
  return (
    <CurrencyInput
      name="price"
      value={cents}
      onChange={(c) => {
        setCents(c)
        onChange?.(c)
      }}
    />
  )
}

describe("parseRawToCents", () => {
  it("parses pt-BR formatted strings via comma (dots are thousands separators)", () => {
    expect(parseRawToCents("R$ 2.300,00")).toBe(230000)
    expect(parseRawToCents("1,5")).toBe(150)
    expect(parseRawToCents("1.234,56")).toBe(123456)
    expect(parseRawToCents("2.300,5")).toBe(230050)
  })

  it("parses US-style strings with a single dot as decimal", () => {
    expect(parseRawToCents("1.5")).toBe(150)
    expect(parseRawToCents("1234.56")).toBe(123456)
    expect(parseRawToCents("0.05")).toBe(5)
  })

  it("treats raw digit-only strings as REAIS (dogfood bug #8 contract)", () => {
    expect(parseRawToCents("2300")).toBe(230000)
    expect(parseRawToCents("1")).toBe(100)
    expect(parseRawToCents("")).toBe(0)
  })

  it("strips non-currency chars (R$ prefix, spaces) before parsing", () => {
    expect(parseRawToCents("R$ 2300")).toBe(230000)
    expect(parseRawToCents("R$ 1.234")).toBe(123400)
  })

  it("returns 0 for empty / invalid input", () => {
    expect(parseRawToCents("")).toBe(0)
    expect(parseRawToCents("abc")).toBe(0)
    expect(parseRawToCents(",")).toBe(0)
    expect(parseRawToCents(".")).toBe(0)
  })
})

describe("CurrencyInput mount + display", () => {
  it("renders empty when value is 0 (no zero placeholder)", () => {
    const { container } = render(<Controlled />)
    expect(getInput(container).value).toBe("")
  })

  it("renders the pt-BR formatted value on mount", () => {
    const { container } = render(<Controlled initial={230000} />)
    expect(getInput(container).value).toBe("2.300,00")
  })

  it("renders the R$ prefix by default", () => {
    const { container } = render(<Controlled />)
    expect(container.textContent).toContain("R$")
  })

  it("renders no prefix when prefix is empty string", () => {
    const { container } = render(
      <CurrencyInput name="price" value={0} onChange={vi.fn()} prefix="" />
    )
    expect(container.textContent ?? "").not.toContain("R$")
  })

  it("uses the supplied `name` attribute so FormData picks it up", () => {
    const { container } = render(
      <CurrencyInput name="pricePerPerson" value={0} onChange={vi.fn()} />
    )
    const input = container.querySelector('input[name="pricePerPerson"]') as HTMLInputElement
    expect(input).toBeTruthy()
  })
})

describe("CurrencyInput typing — the comma/dot UX fix", () => {
  it("preserves the comma the user typed (the bug we are fixing)", () => {
    // The whole point of this iteration: with the previous
    // format-on-every-change impl, typing "1," made the display
    // snap to "1" (re-formatted from cents), losing the comma.
    const onChange = vi.fn()
    const { container } = render(<Controlled onChange={onChange} />)
    const input = getInput(container)
    fireEvent.change(input, { target: { value: "1," } })
    expect(input.value).toBe("1,")
    expect(onChange).toHaveBeenLastCalledWith(100)
  })

  it("preserves the dot the user typed", () => {
    const onChange = vi.fn()
    const { container } = render(<Controlled onChange={onChange} />)
    const input = getInput(container)
    fireEvent.change(input, { target: { value: "1.5" } })
    expect(input.value).toBe("1.5")
    expect(onChange).toHaveBeenLastCalledWith(150)
  })

  it("preserves a pt-BR formatted paste including the R$ prefix", () => {
    const onChange = vi.fn()
    const { container } = render(<Controlled onChange={onChange} />)
    const input = getInput(container)
    fireEvent.change(input, { target: { value: "R$ 1.234,56" } })
    expect(input.value).toBe("R$ 1.234,56")
    expect(onChange).toHaveBeenLastCalledWith(123456)
  })

  it("typing '1,5' yields display '1,5' and cents 150", () => {
    const onChange = vi.fn()
    const { container } = render(<Controlled onChange={onChange} />)
    const input = getInput(container)
    fireEvent.change(input, { target: { value: "1,5" } })
    expect(input.value).toBe("1,5")
    expect(onChange).toHaveBeenLastCalledWith(150)
  })

  it("typing '2300' digit by digit keeps the raw display (regression: dogfood #8)", () => {
    const onChange = vi.fn()
    const { container } = render(<Controlled onChange={onChange} />)
    const input = getInput(container)
    fireEvent.change(input, { target: { value: "2" } })
    expect(input.value).toBe("2")
    fireEvent.change(input, { target: { value: "23" } })
    expect(input.value).toBe("23")
    fireEvent.change(input, { target: { value: "230" } })
    expect(input.value).toBe("230")
    fireEvent.change(input, { target: { value: "2300" } })
    expect(input.value).toBe("2300")
    expect(onChange).toHaveBeenLastCalledWith(230000)
  })
})

describe("CurrencyInput blur — normalize to canonical pt-BR", () => {
  it("typing '1,5' and blurring yields '1,50'", () => {
    const { container } = render(<Controlled />)
    const input = getInput(container)
    fireEvent.change(input, { target: { value: "1,5" } })
    expect(input.value).toBe("1,5")
    fireEvent.blur(input)
    expect(input.value).toBe("1,50")
  })

  it("typing '2300' and blurring yields '2.300,00' (regression: dogfood #8)", () => {
    const { container } = render(<Controlled />)
    const input = getInput(container)
    fireEvent.change(input, { target: { value: "2300" } })
    expect(input.value).toBe("2300")
    fireEvent.blur(input)
    expect(input.value).toBe("2.300,00")
  })

  it("typing '1.5' (US-style) and blurring yields '1,50'", () => {
    const { container } = render(<Controlled />)
    const input = getInput(container)
    fireEvent.change(input, { target: { value: "1.5" } })
    fireEvent.blur(input)
    expect(input.value).toBe("1,50")
  })

  it("clearing the field and blurring yields empty (not '0,00')", () => {
    const { container } = render(<Controlled initial={150} />)
    const input = getInput(container)
    expect(input.value).toBe("1,50")
    fireEvent.change(input, { target: { value: "" } })
    fireEvent.blur(input)
    expect(input.value).toBe("")
  })

  it("re-focusing after blur shows the canonical formatted value, not the raw text", () => {
    // rawText is cleared on blur so the next focus re-initializes
    // from the canonical cents value (not from the stale raw text).
    const { container } = render(<Controlled initial={230000} />)
    const input = getInput(container)
    expect(input.value).toBe("2.300,00")
    fireEvent.change(input, { target: { value: "1234" } })
    expect(input.value).toBe("1234")
    fireEvent.blur(input)
    expect(input.value).toBe("1.234,00")
    // No new onChange / setRawText, so the next focus keeps showing
    // the formatted value.
    fireEvent.focus(input)
    expect(input.value).toBe("1.234,00")
  })
})

describe("CurrencyInput backspace and mid-string edit (the cursor-jump regression)", () => {
  it("backspace from '2300' reduces the display to '230' and updates cents", () => {
    const onChange = vi.fn()
    const { container } = render(<Controlled initial={230000} onChange={onChange} />)
    const input = getInput(container)
    fireEvent.change(input, { target: { value: "230" } })
    expect(input.value).toBe("230")
    expect(onChange).toHaveBeenLastCalledWith(23000)
  })

  it("backspace from a single digit clears the field", () => {
    const onChange = vi.fn()
    const { container } = render(<Controlled onChange={onChange} />)
    const input = getInput(container)
    fireEvent.change(input, { target: { value: "5" } })
    expect(input.value).toBe("5")
    fireEvent.change(input, { target: { value: "" } })
    expect(input.value).toBe("")
    expect(onChange).toHaveBeenLastCalledWith(0)
  })

  it("mid-string edit is preserved (caret in the middle, type a digit)", () => {
    // User has "2300", positions caret between "2" and "300", types
    // "5". The browser sets the new value to "25300" and dispatches
    // change. The component must show exactly "25300" and parse to
    // 2530000 cents — no formatter intervention.
    const onChange = vi.fn()
    const { container } = render(<Controlled initial={230000} onChange={onChange} />)
    const input = getInput(container)
    fireEvent.change(input, { target: { value: "25300" } })
    expect(input.value).toBe("25300")
    expect(onChange).toHaveBeenLastCalledWith(2530000)
  })

  it("display length grows by exactly one character per keystroke (no cursor jump)", () => {
    const { container } = render(<Controlled />)
    const input = getInput(container)
    const lengths: number[] = []
    for (const v of ["2", "20", "200", "2000"]) {
      fireEvent.change(input, { target: { value: v } })
      lengths.push(input.value.length)
    }
    expect(lengths).toEqual([1, 2, 3, 4])
  })

  it("does not mutate the DOM value inside onChange (the original bug)", () => {
    const { container } = render(<Controlled />)
    const input = getInput(container)
    const before = input.value
    fireEvent.change(input, { target: { value: "1" } })
    expect(before).toBe("")
    expect(input.value).toBe("1")
  })
})
