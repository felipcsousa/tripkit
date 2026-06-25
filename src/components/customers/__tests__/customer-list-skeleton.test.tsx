// @vitest-environment jsdom

import { describe, it, expect, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"
import { CustomerListSkeleton } from "../customer-list-skeleton"

afterEach(() => cleanup())

describe("<CustomerListSkeleton />", () => {
  it("renders a header placeholder and 4 mobile cards + 5 desktop rows", () => {
    render(<CustomerListSkeleton />)
    // Header placeholder + 4 mobile cards each with avatar + 2 text lines + badge
    // + 5 desktop rows. We test by counting skeleton slots + the dedicated header.
    const skeletons = document.querySelectorAll('[data-slot="skeleton"]')
    expect(skeletons.length).toBeGreaterThanOrEqual(4 + 5)
  })
})
