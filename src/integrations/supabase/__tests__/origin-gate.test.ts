import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("@supabase/ssr", () => ({
  createServerClient: vi.fn(),
}))

function makeRequest(headers: HeadersInit = {}) {
  const url = new URL("https://www.sherdb.com/")
  Object.defineProperty(url, "clone", { value: () => new URL(url), configurable: true })

  return {
    nextUrl: url,
    headers: new Headers(headers),
    cookies: { getAll: () => [], set: () => {} },
  } as never
}

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
})

describe("Cloudflare origin gate", () => {
  it("fails closed in production when the Cloudflare-injected secret is missing", async () => {
    vi.stubEnv("NODE_ENV", "production")
    vi.stubEnv("CF_ORIGIN_SECRET", "test-origin-secret")
    // Dynamic import is intentional: configuration is captured at edge-module load.
    const { updateSession } = await import("../middleware")

    const response = await updateSession(makeRequest())

    expect(response.status).toBe(403)
    expect(response.headers.get("Content-Security-Policy")).toMatch(/default-src 'self'/)
  })

  it("accepts the exact Cloudflare-injected origin secret in production", async () => {
    vi.stubEnv("NODE_ENV", "production")
    vi.stubEnv("CF_ORIGIN_SECRET", "test-origin-secret")
    // Dynamic import is intentional: configuration is captured at edge-module load.
    const { updateSession } = await import("../middleware")

    const response = await updateSession(
      makeRequest({ "X-Origin-Verify": "test-origin-secret" })
    )

    expect(response.status).toBe(200)
  })

  it("fails closed in production when the origin secret is not configured", async () => {
    vi.stubEnv("NODE_ENV", "production")
    vi.stubEnv("CF_ORIGIN_SECRET", "")
    // Dynamic import is intentional: configuration is captured at edge-module load.
    const { updateSession } = await import("../middleware")

    const response = await updateSession(makeRequest())

    expect(response.status).toBe(403)
  })
})
