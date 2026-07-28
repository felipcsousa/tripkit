import { describe, it, expect, beforeEach, vi } from "vitest"

vi.mock("server-only", () => ({}))

import {
  checkRateLimit,
  _resetRateLimitStateForTests,
  trustedIpFromCf,
  type RateLimitBackend,
} from "../rate-limit"

beforeEach(() => {
  _resetRateLimitStateForTests()
})

const throughCf = {
  cfRay: "abc-SJC",
  cfConnectingIp: "203.0.113.10",
} as const

const originBypass = { cfRay: null, cfConnectingIp: null } as const

describe("checkRateLimit — production fail-closed without Cloudflare", () => {
  it("denies production traffic without CF-Ray (origin bypass)", async () => {
    const d = await checkRateLimit({
      preset: "public_form",
      key: "a@x.com",
      envOverride: "production",
      requestHeaders: originBypass,
      alsoLimitByIp: false,
    })
    expect(d.allowed).toBe(false)
  })

  it("denies auth_login in production without CF-Ray", async () => {
    const d = await checkRateLimit({
      preset: "auth_login",
      key: "a@x.com",
      envOverride: "production",
      requestHeaders: originBypass,
      alsoLimitByIp: false,
    })
    expect(d.allowed).toBe(false)
  })

  it("denies auth_signup in production without CF-Ray", async () => {
    const d = await checkRateLimit({
      preset: "auth_signup",
      key: "a@x.com",
      envOverride: "production",
      requestHeaders: originBypass,
      alsoLimitByIp: false,
    })
    expect(d.allowed).toBe(false)
  })
})

describe("checkRateLimit — production behind Cloudflare", () => {
  it("allows under the cap when CF-Ray is present", async () => {
    const d = await checkRateLimit({
      preset: "public_form",
      key: "a@x.com",
      envOverride: "production",
      requestHeaders: throughCf,
      alsoLimitByIp: false,
    })
    expect(d.allowed).toBe(true)
  })

  it("still enforces the app-layer cap behind CF", async () => {
    for (let i = 0; i < 5; i++) {
      await checkRateLimit({
        preset: "public_form",
        key: "burst@x.com",
        envOverride: "production",
        requestHeaders: throughCf,
        alsoLimitByIp: false,
      })
    }
    const denied = await checkRateLimit({
      preset: "public_form",
      key: "burst@x.com",
      envOverride: "production",
      requestHeaders: throughCf,
      alsoLimitByIp: false,
    })
    expect(denied.allowed).toBe(false)
  })

  it("denies when injected backend fails even behind CF", async () => {
    const backend: RateLimitBackend = { hit: () => ({ ok: false }) }
    const d = await checkRateLimit({
      preset: "auth_login",
      key: "x",
      envOverride: "production",
      requestHeaders: throughCf,
      backend,
      alsoLimitByIp: false,
    })
    expect(d.allowed).toBe(false)
  })
})

describe("checkRateLimit — dev/test memory path", () => {
  it("allows under the cap then denies without requiring CF", async () => {
    for (let i = 0; i < 5; i++) {
      const d = await checkRateLimit({
        preset: "public_form",
        key: "a@x.com",
        alsoLimitByIp: false,
      })
      expect(d.allowed).toBe(true)
    }
    const denied = await checkRateLimit({
      preset: "public_form",
      key: "a@x.com",
      alsoLimitByIp: false,
    })
    expect(denied.allowed).toBe(false)
  })

  it("isolates keys and presets", async () => {
    for (let i = 0; i < 5; i++) {
      await checkRateLimit({
        preset: "public_form",
        key: "a",
        alsoLimitByIp: false,
      })
    }
    expect(
      (
        await checkRateLimit({
          preset: "public_form",
          key: "b",
          alsoLimitByIp: false,
        })
      ).allowed,
    ).toBe(true)
    expect(
      (
        await checkRateLimit({
          preset: "auth_login",
          key: "a",
          alsoLimitByIp: false,
        })
      ).allowed,
    ).toBe(true)
  })
})

describe("checkRateLimit — public_form IP behind CF", () => {
  it("trustedIpFromCf requires CF-Ray", () => {
    expect(trustedIpFromCf({ cfRay: null, cfConnectingIp: "1.1.1.1" })).toBeNull()
    expect(
      trustedIpFromCf({ cfRay: "x", cfConnectingIp: "203.0.113.10" }),
    ).toBe("203.0.113.10")
  })

  it("denies when the same CF IP exceeds the IP cap with rotating emails", async () => {
    for (let i = 0; i < 30; i++) {
      const d = await checkRateLimit({
        preset: "public_form",
        key: `rotating-${i}@x.com`,
        envOverride: "production",
        requestHeaders: throughCf,
      })
      expect(d.allowed).toBe(true)
    }
    const denied = await checkRateLimit({
      preset: "public_form",
      key: "one-more@x.com",
      envOverride: "production",
      requestHeaders: throughCf,
    })
    expect(denied.allowed).toBe(false)
  })

  it("does not apply IP cap without CF-Connecting-IP even if CF-Ray present", async () => {
    for (let i = 0; i < 5; i++) {
      await checkRateLimit({
        preset: "public_form",
        key: `user-${i}@x.com`,
        envOverride: "production",
        requestHeaders: { cfRay: "1", cfConnectingIp: null },
      })
    }
    expect(
      (
        await checkRateLimit({
          preset: "public_form",
          key: "fresh@x.com",
          envOverride: "production",
          requestHeaders: { cfRay: "1", cfConnectingIp: null },
        })
      ).allowed,
    ).toBe(true)
  })
})
