import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextResponse } from "next/server"

const rejectUntrustedOriginMock = vi.fn()
const updateSessionMock = vi.fn()

vi.mock("@/integrations/supabase/middleware", () => ({
  rejectUntrustedOrigin: (...args: unknown[]) => rejectUntrustedOriginMock(...args),
  updateSession: (...args: unknown[]) => updateSessionMock(...args),
}))

import { config, proxy } from "../proxy"

describe("proxy origin authentication", () => {
  beforeEach(() => {
    rejectUntrustedOriginMock.mockReset()
    updateSessionMock.mockReset()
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
    expect(updateSessionMock).not.toHaveBeenCalled()
  })

  it("applies the proxy to every path so static assets cannot bypass the gate", () => {
    expect(config.matcher).toEqual(["/:path*"])
  })
})
