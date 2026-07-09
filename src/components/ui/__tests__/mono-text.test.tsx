// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest"
import { cleanup, render, screen } from "@testing-library/react"
import { MonoText } from "../mono-text"

afterEach(cleanup)

describe("<MonoText />", () => {
  it("renders children with font-mono tabular-nums", () => {
    render(<MonoText>R$ 10</MonoText>)
    const el = screen.getByText("R$ 10")
    expect(el.className).toMatch(/\bfont-mono\b/)
    expect(el.className).toMatch(/\btabular-nums\b/)
  })

  it("supports as=dd for definition lists", () => {
    render(
      <dl>
        <MonoText as="dd">42</MonoText>
      </dl>,
    )
    expect(screen.getByText("42").tagName).toBe("DD")
  })

  it("supports as=time with dateTime", () => {
    render(
      <MonoText as="time" dateTime="2026-07-09">
        09 jul
      </MonoText>,
    )
    const el = screen.getByText("09 jul")
    expect(el.tagName).toBe("TIME")
    expect(el).toHaveAttribute("dateTime", "2026-07-09")
  })
})