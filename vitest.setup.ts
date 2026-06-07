import "@testing-library/jest-dom/vitest"
import { expect } from "vitest"
import { toHaveNoViolations } from "vitest-axe/dist/matchers.js"

expect.extend({ toHaveNoViolations })

const placeholderEnv: Record<string, string> = {
  // Use the same variable names the production code reads. The
  // previous setup file declared ANON_KEY (legacy) and silently let
  // PUBLISHABLE_KEY stay undefined, which the old `process.env.X!`
  // pattern masked. The new typed env helper fails loudly when the
  // real name is missing — so the test placeholders must match.
  NEXT_PUBLIC_SUPABASE_URL: "https://placeholder.supabase.co",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "placeholder-publishable-key",
}

for (const [key, value] of Object.entries(placeholderEnv)) {
  process.env[key] ??= value
}

if (typeof globalThis.ResizeObserver === "undefined") {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver
}

if (typeof globalThis.matchMedia === "undefined") {
  globalThis.matchMedia = (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  })
}

if (typeof globalThis.IntersectionObserver === "undefined") {
  globalThis.IntersectionObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return []
    }
  } as unknown as typeof IntersectionObserver
}
