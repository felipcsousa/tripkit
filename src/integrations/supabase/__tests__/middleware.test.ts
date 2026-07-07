import { describe, it, expect, vi, beforeEach } from "vitest"

const getClaimsMock = vi.fn()
const createServerClientMock = vi.fn()

vi.mock("@supabase/ssr", () => ({
  createServerClient: (...args: unknown[]) => createServerClientMock(...args),
}))

// Import after mocks so the middleware module picks up the mocked @supabase/ssr
import { updateSession } from "../middleware"

function makeRequest(pathname: string, cookies: Array<{ name: string; value: string }> = []) {
  // Use a real URL — NextResponse.redirect needs a working toString() / href.
  // The Next.js middleware does `request.nextUrl.clone()` to redirect, so
  // we shim `.clone()` on top of the WHATWG URL.
  const url = new URL(`http://localhost${pathname}`)
  const cloned: URL = new URL(url.toString())
  Object.defineProperty(url, "clone", { value: () => cloned, configurable: true })
  return {
    nextUrl: url,
    cookies: {
      getAll: () => cookies,
      set: () => {},
    },
  } as never
}

function expectedHeadersContain(headers: Headers): void {
  // Defense-in-depth: every response must ship the full header set,
  // not just some of them.
  expect(headers.get("Content-Security-Policy")).toMatch(/default-src 'self'/)
  expect(headers.get("Content-Security-Policy")).toMatch(/frame-ancestors 'none'/)
  expect(headers.get("Content-Security-Policy")).toMatch(/connect-src[^;]*supabase\.co/)
  expect(headers.get("X-Frame-Options")).toBe("DENY")
  expect(headers.get("X-Content-Type-Options")).toBe("nosniff")
  expect(headers.get("Referrer-Policy")).toBe("strict-origin-when-cross-origin")
  expect(headers.get("Permissions-Policy")).toMatch(/camera=\(\)/)
  expect(headers.get("Strict-Transport-Security")).toMatch(/max-age=63072000/)
}

describe("updateSession (proxy / middleware)", () => {
  beforeEach(() => {
    getClaimsMock.mockReset()
    createServerClientMock.mockReset()
  })

  it("passes the public form route /f/* through with security headers (no auth check)", async () => {
    const response = await updateSession(makeRequest("/f/minha-agencia/jalapao"))
    // Public route must NOT touch Supabase
    expect(createServerClientMock).not.toHaveBeenCalled()
    expectedHeadersContain(response.headers)
  })

  it("passes the marketing landing at / through with security headers (no auth check)", async () => {
    const response = await updateSession(makeRequest("/"))
    // Public route must NOT touch Supabase (landing renders for everyone;
    // the page itself decides whether to redirect authenticated users to /dashboard)
    expect(createServerClientMock).not.toHaveBeenCalled()
    expectedHeadersContain(response.headers)
  })

  it("passes the blog list route /blog through with security headers (no auth check)", async () => {
    const response = await updateSession(makeRequest("/blog"))
    expect(createServerClientMock).not.toHaveBeenCalled()
    expectedHeadersContain(response.headers)
  })

  it("passes a blog post route /blog/* through with security headers (no auth check)", async () => {
    const response = await updateSession(makeRequest("/blog/ferramentas-organizar-viagens-em-grupo"))
    expect(createServerClientMock).not.toHaveBeenCalled()
    expectedHeadersContain(response.headers)
  })

  it("redirects unauthenticated users from a protected route to /login (with security headers)", async () => {
    getClaimsMock.mockResolvedValue({ data: null })
    createServerClientMock.mockReturnValue({ auth: { getClaims: getClaimsMock } })
    const response = await updateSession(makeRequest("/dashboard"))
    expect(response.status).toBe(307)
    expect(response.headers.get("Location")).toMatch(/\/login$/)
    expectedHeadersContain(response.headers)
  })

  it("redirects authenticated users away from /login to /dashboard (with security headers)", async () => {
    getClaimsMock.mockResolvedValue({ data: { claims: { sub: "user-1" } } })
    createServerClientMock.mockReturnValue({ auth: { getClaims: getClaimsMock } })
    const response = await updateSession(makeRequest("/login"))
    expect(response.status).toBe(307)
    expect(response.headers.get("Location")).toMatch(/\/dashboard$/)
    expectedHeadersContain(response.headers)
  })

  it("lets authenticated users through on a protected route (with security headers)", async () => {
    getClaimsMock.mockResolvedValue({ data: { claims: { sub: "user-1" } } })
    createServerClientMock.mockReturnValue({ auth: { getClaims: getClaimsMock } })
    const response = await updateSession(makeRequest("/dashboard"))
    // 200 = NextResponse.next()
    expect(response.status).toBe(200)
    expectedHeadersContain(response.headers)
  })

  it("does NOT call getClaims for /f/* (public routes are cheap to serve)", async () => {
    createServerClientMock.mockReturnValue({ auth: { getClaims: getClaimsMock } })
    await updateSession(makeRequest("/f/agencia/trip"))
    expect(getClaimsMock).not.toHaveBeenCalled()
  })

  it("does NOT call getClaims for / (landing is a public route)", async () => {
    createServerClientMock.mockReturnValue({ auth: { getClaims: getClaimsMock } })
    await updateSession(makeRequest("/"))
    expect(getClaimsMock).not.toHaveBeenCalled()
  })
})

describe("updateSession CSP (regression: Codex P2 - allow configured Supabase origin)", () => {
  beforeEach(() => {
    getClaimsMock.mockReset()
    createServerClientMock.mockReset()
  })

  it("includes the configured NEXT_PUBLIC_SUPABASE_URL origin in connect-src (regression: Codex P2)", async () => {
    // The vitest.setup.ts placeholder is `https://placeholder.supabase.co`,
    // which is the configured origin. The CSP must include that exact
    // origin so a future local dev (http://127.0.0.1:54321) or
    // self-hosted Supabase on a custom domain is not blocked.
    const response = await updateSession(makeRequest("/f/agencia/trip"))
    const csp = response.headers.get("Content-Security-Policy") ?? ""
    expect(csp).toMatch(/connect-src[^;]*https:\/\/placeholder\.supabase\.co/)
    // And the wss counterpart for realtime subscriptions.
    expect(csp).toMatch(/connect-src[^;]*wss:\/\/placeholder\.supabase\.co/)
  })

  it("includes the wildcard supabase.co hosts as a safety net (regression: hosted case)", async () => {
    const response = await updateSession(makeRequest("/f/agencia/trip"))
    const csp = response.headers.get("Content-Security-Policy") ?? ""
    expect(csp).toMatch(/connect-src[^;]*https:\/\/\*\.supabase\.co/)
    expect(csp).toMatch(/connect-src[^;]*wss:\/\/\*\.supabase\.co/)
  })

  it("allows Adobe Typekit in font-src and style-src (suppresses browser-extension CSP noise)", async () => {
    // The app does not load anything from use.typekit.net, but browser
    // extensions and user-stylesheets sometimes do. The CSP must allow
    // it so the console stays clean and there is no functional impact.
    const response = await updateSession(makeRequest("/f/agencia/trip"))
    const csp = response.headers.get("Content-Security-Policy") ?? ""
    expect(csp).toMatch(/font-src[^;]*https:\/\/use\.typekit\.net/)
    expect(csp).toMatch(/style-src[^;]*https:\/\/use\.typekit\.net/)
  })
})
