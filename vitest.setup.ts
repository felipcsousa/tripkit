import "@testing-library/jest-dom/vitest"
import { expect, vi } from "vitest"
import { toHaveNoViolations } from "vitest-axe/dist/matchers.js"

// Globally stub `server-only` so any test that transitively imports a
// server-only module (every `import "server-only"` repository/service)
// can resolve it. The actual production boundary is enforced by Next
// at build time; tests run in Node where the package would otherwise
// throw an unresolvable-import error.
vi.mock("server-only", () => ({}))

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

// jsdom does not implement scrollIntoView. The form-field focus-on-error
// helper (`scrollAndFocusField`) calls it on a real DOM element, which
// would throw TypeError during validation-submit tests. Polyfill the
// missing method on every Element so the helper becomes a no-op in jsdom.
if (typeof Element !== "undefined" && !Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = function scrollIntoViewPolyfill() {}
}
