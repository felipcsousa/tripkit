import { describe, it, expect, beforeEach, afterEach } from "vitest"
import { _resetEnvCacheForTests, env } from "../env"

const ORIGINAL_URL = process.env.NEXT_PUBLIC_SUPABASE_URL
const ORIGINAL_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

function setEnv(url: string | undefined, key: string | undefined): void {
  if (url === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL
  else process.env.NEXT_PUBLIC_SUPABASE_URL = url
  if (key === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  else process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = key
}

beforeEach(() => {
  _resetEnvCacheForTests()
})

afterEach(() => {
  setEnv(ORIGINAL_URL, ORIGINAL_KEY)
  _resetEnvCacheForTests()
})

describe("env (typed public Supabase env helper)", () => {
  it("returns the URL and key when both are present and well-formed", () => {
    setEnv("https://abc.supabase.co", "publishable-key-12345")
    expect(env.NEXT_PUBLIC_SUPABASE_URL).toBe("https://abc.supabase.co")
    expect(env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY).toBe("publishable-key-12345")
  })

  it("throws a clear error listing every missing field when no env vars are set", () => {
    setEnv(undefined, undefined)
    expect(() => env.NEXT_PUBLIC_SUPABASE_URL).toThrow(/NEXT_PUBLIC_SUPABASE_URL/)
    expect(() => env.NEXT_PUBLIC_SUPABASE_URL).toThrow(/NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY/)
    // The user-facing message must include the "is required" wording so
    // a fresh checkout knows the env is missing, not malformed.
    expect(() => env.NEXT_PUBLIC_SUPABASE_URL).toThrow(/is required/i)
  })

  it("throws when only the URL is set (lists the missing field, not just a generic error)", () => {
    setEnv("https://abc.supabase.co", undefined)
    let caught: Error | null = null
    try {
      env.NEXT_PUBLIC_SUPABASE_URL
    } catch (e) {
      caught = e as Error
    }
    expect(caught).not.toBeNull()
    expect(caught!.message).toMatch(/NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY/)
    expect(caught!.message).toMatch(/Set NEXT_PUBLIC_SUPABASE_URL/)
  })

  it("throws when the URL is not a valid URL", () => {
    setEnv("not-a-url", "publishable-key-12345")
    expect(() => env.NEXT_PUBLIC_SUPABASE_URL).toThrow(/NEXT_PUBLIC_SUPABASE_URL/)
    expect(() => env.NEXT_PUBLIC_SUPABASE_URL).toThrow(/url/i)
  })

  it("throws when the publishable key is empty or absurdly short", () => {
    setEnv("https://abc.supabase.co", "")
    expect(() => env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY).toThrow(
      /NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY/
    )
  })

  it("only validates once per process — subsequent reads return the cached values", () => {
    setEnv("https://abc.supabase.co", "publishable-key-12345")
    const first = env.NEXT_PUBLIC_SUPABASE_URL
    // Mutate env after first read — the helper should NOT re-validate.
    delete process.env.NEXT_PUBLIC_SUPABASE_URL
    const second = env.NEXT_PUBLIC_SUPABASE_URL
    expect(second).toBe(first)
    // Reset for the afterEach cleanup.
    setEnv(ORIGINAL_URL, ORIGINAL_KEY)
  })

  it("re-validates after _resetEnvCacheForTests is called (test affordance)", () => {
    setEnv("https://first.supabase.co", "first-key-12345")
    expect(env.NEXT_PUBLIC_SUPABASE_URL).toBe("https://first.supabase.co")
    setEnv("https://second.supabase.co", "second-key-12345")
    _resetEnvCacheForTests()
    expect(env.NEXT_PUBLIC_SUPABASE_URL).toBe("https://second.supabase.co")
  })
})
