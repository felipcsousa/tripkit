// @vitest-environment jsdom

import { describe, it, expect, afterEach } from "vitest"
import { cleanup, render } from "@testing-library/react"

import { Skeleton } from "@/components/ui/skeleton"

describe("Skeleton — data-skeleton contract", () => {
  afterEach(cleanup)

  it("defaults the data-skeleton attribute to 'block' when no override is given", () => {
    const { container } = render(<Skeleton className="h-4 w-4" />)
    const el = container.firstElementChild
    expect(el).not.toBeNull()
    expect(el!.getAttribute("data-skeleton")).toBe("block")
  })

  it("lets callers override the data-skeleton attribute (e.g. 'callout')", () => {
    const { container } = render(
      <Skeleton className="h-4 w-4" data-skeleton="callout" />
    )
    const el = container.firstElementChild
    expect(el).not.toBeNull()
    expect(el!.getAttribute("data-skeleton")).toBe("callout")
  })

  it("does not duplicate the data-skeleton attribute when a caller overrides it", () => {
    const { container } = render(
      <Skeleton className="h-4 w-4" data-skeleton="metric" />
    )
    const el = container.firstElementChild
    expect(el).not.toBeNull()
    const matches = el!.getAttributeNames().filter((n) => n === "data-skeleton")
    expect(matches).toHaveLength(1)
  })

  it("preserves the data-slot='skeleton' attribute alongside data-skeleton", () => {
    const { container } = render(<Skeleton className="h-4 w-4" />)
    const el = container.firstElementChild
    expect(el).not.toBeNull()
    expect(el!.getAttribute("data-slot")).toBe("skeleton")
    expect(el!.getAttribute("data-skeleton")).toBe("block")
  })
})
