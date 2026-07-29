import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextResponse } from "next/server"

const rejectUntrustedOriginMock = vi.fn()
const updateSessionMock = vi.fn()
const withSecurityHeadersMock = vi.fn((response: NextResponse) => {
  response.headers.set("Content-Security-Policy", "default-src 'self'")
  return response
})


vi.mock("@/integrations/supabase/middleware", () => ({
  rejectUntrustedOrigin: (...args: unknown[]) => rejectUntrustedOriginMock(...args),
  updateSession: (...args: unknown[]) => updateSessionMock(...args),
  withSecurityHeaders: (...args: [NextResponse]) => withSecurityHeadersMock(...args),
}))

import { config, proxy } from "../proxy"

describe("proxy origin authentication", () => {
  beforeEach(() => {
    rejectUntrustedOriginMock.mockReset()
    updateSessionMock.mockReset()
    withSecurityHeadersMock.mockClear()
  })

  it("runs the origin gate for static-origin paths before routing", async () => {
    const rejection = new NextResponse(null, { status: 403 })
    rejectUntrustedOriginMock.mockReturnValue(rejection)

    const response = await proxy({} as never)

    expect(response).toBe(rejection)
    expect(updateSessionMock).not.toHaveBeenCalled()
  })

  it("serves accepted static assets without invoking session refresh", async () => {
    rejectUntrustedOriginMock.mockReturnValue(null)

    const response = await proxy({
      nextUrl: new URL("https://www.sherdb.com/_next/static/chunks/app.js"),
    } as never)

    expect(response.status).toBe(200)
    expect(response.headers.get("Content-Security-Policy")).toBe("default-src 'self'")
    expect(withSecurityHeadersMock).toHaveBeenCalledOnce()
    expect(updateSessionMock).not.toHaveBeenCalled()
  })

  it.each([
    "/_next/flight-data",
    "/file.svg",
    "/robots.txt",
    "/sitemap.xml",
    "/manifest.webmanifest",
  ])("does not send accepted %s through session refresh", async (pathname) => {
    rejectUntrustedOriginMock.mockReturnValue(null)

    await proxy({ nextUrl: new URL(`https://www.sherdb.com${pathname}`) } as never)

    expect(updateSessionMock).not.toHaveBeenCalled()
  })

  it("does not treat an application route as static based on its suffix", async () => {
    rejectUntrustedOriginMock.mockReturnValue(null)
    updateSessionMock.mockResolvedValue(new NextResponse(null, { status: 200 }))

    await proxy({ nextUrl: new URL("https://www.sherdb.com/trips/report.svg") } as never)

    expect(updateSessionMock).toHaveBeenCalledOnce()
  })

  it("applies the proxy to every path so static assets cannot bypass the gate", () => {
    expect(config.matcher).toEqual(["/:path*"])
  })
})
