// @vitest-environment node
//
// This test is a SOURCE-CODE lock for the responsive navigation classes.
// It reads the actual layout components and asserts that the Tailwind
// responsive utility classes are present. This protects against accidental
// removal of the `hidden md:flex` / `md:hidden` classes that would re-introduce
// dogfood bug #9 (sidebar visible on mobile, no bottom nav).

import { describe, it, expect } from "vitest"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"

// __tests__ lives at: src/components/layouts/__tests__/
// We need to go up 3 levels to reach src/
const SRC_DIR = resolve(__dirname, "../../..")

const readSource = (relativePath: string): string =>
  readFileSync(resolve(SRC_DIR, relativePath), "utf-8")

describe("Responsive navigation classes (regression: dogfood bug #9)", () => {
  it("sidebar uses 'hidden md:flex' so it hides on mobile and shows on desktop", () => {
    const source = readSource("components/layouts/sidebar.tsx")
    expect(source).toMatch(/<aside[^>]*className=/
)
    expect(source).toMatch(/className=[\s\S]*?hidden[\s\S]*?md:flex/)
  })

  it("bottom navigation uses 'md:hidden' so it shows on mobile and hides on desktop", () => {
    const source = readSource("components/layouts/bottom-navigation.tsx")
    expect(source).toMatch(/<nav[^>]*className=/
)
    expect(source).toMatch(/className=[\s\S]*?md:hidden/)
  })

  it("app layout main has bottom padding on mobile (pb-20) to clear the bottom nav", () => {
    const source = readSource("app/(app)/layout.tsx")
    expect(source).toMatch(/<main[^>]*className=[\s\S]*?pb-20[\s\S]*?md:pb-0/)
  })

  it("app layout main has left margin on desktop (md:ml-[248px]) to clear the sidebar", () => {
    const source = readSource("app/(app)/layout.tsx")
    expect(source).toMatch(/<main[^>]*className=[\s\S]*?md:ml-\[248px\]/)
  })

  it("mobile header buttons meet the 44px touch target minimum (regression: a11y audit)", () => {
    const source = readSource("app/(app)/layout.tsx")
    // The notification button in the mobile-only header was 36px (size-9);
    // AGENTS.md requires min-h-11/min-w-11 (44px) for mobile touch targets.
    expect(source).toMatch(/min-h-11[\s\S]*?min-w-11/)
  })
})
