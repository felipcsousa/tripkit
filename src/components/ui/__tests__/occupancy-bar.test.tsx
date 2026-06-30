// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"
import { OccupancyBar } from "../occupancy-bar"

afterEach(cleanup)

describe("<OccupancyBar />", () => {
  it("renders the filled count and the percentage, with a proportional fill", () => {
    render(<OccupancyBar filled={8} total={20} />)
    expect(screen.getByText("8")).toBeInTheDocument()
    expect(screen.getByText(/40%/)).toBeInTheDocument()
    const fill = document.querySelector("[data-slot='occupancy-fill']") as HTMLElement
    expect(fill.style.width).toBe("40%")
  })

  it("clamps overflow beyond total at 100% (fill + label)", () => {
    render(<OccupancyBar filled={25} total={20} />)
    expect(screen.getByText(/100%/)).toBeInTheDocument()
    const fill = document.querySelector("[data-slot='occupancy-fill']") as HTMLElement
    expect(fill.style.width).toBe("100%")
  })

  it("renders 'Vagas não definidas' when total is 0 or missing", () => {
    render(<OccupancyBar filled={0} total={0} />)
    expect(screen.getByText(/vagas não definidas/i)).toBeInTheDocument()
  })
})
