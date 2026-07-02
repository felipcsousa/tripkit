import { describe, it, expect, vi, beforeEach } from "vitest"

// Regression test for the critical bug fixed in cycle 4:
// `selectSubmissionsForTraveler` and `selectUnpaidInstallmentsForTraveler`
// previously wrapped their Supabase query in `unstable_cache(...)`, but
// the cached callback called `createClient()` which reads Next.js
// `cookies()`. Reading dynamic data sources inside a cache scope is
// forbidden in Next.js 16, so every navigation to /travelers/[id] threw:
//
//   Route /travelers/[id] used `cookies()` inside a function cached
//   with `unstable_cache()`.
//
// The fix removed the `unstable_cache` wrapping entirely (per-request
// queries with RLS enforcement are inherently scoped). This test
// guards against re-introduction by mocking `next/cache` so that
// `unstable_cache` throws if it is ever called, and then asserting
// both repo functions still execute successfully end-to-end.

const unstableCacheSpy = vi.fn(() => {
  throw new Error(
    "unstable_cache must not be used inside traveler-scoped repository queries " +
      "(see docs: cookies()/headers() are forbidden inside cache scopes in Next.js 16)"
  )
})

vi.mock("server-only", () => ({}))
vi.mock("next/cache", () => ({
  unstable_cache: unstableCacheSpy,
  revalidateTag: vi.fn(),
  revalidatePath: vi.fn(),
}))

const createClientMock = vi.fn()

vi.mock("@/integrations/supabase/server", () => ({
  createClient: () => createClientMock(),
}))

function setupStubQuery() {
  const chain = {
    select: vi.fn(),
    eq: vi.fn(),
    is: vi.fn(),
    in: vi.fn(),
    order: vi.fn(),
    limit: vi.fn(),
  }
  chain.select.mockReturnValue(chain)
  chain.eq.mockReturnValue(chain)
  chain.is.mockReturnValue(chain)
  chain.in.mockReturnValue(chain)
  chain.order.mockReturnValue(chain)
  chain.limit.mockResolvedValue({ data: [], error: null })
  createClientMock.mockResolvedValue({ from: vi.fn(() => chain) })
  return chain
}

beforeEach(() => {
  vi.clearAllMocks()
  unstableCacheSpy.mockClear()
})

describe("traveler-scoped repository queries do not use unstable_cache", () => {
  it("selectSubmissionsForTraveler executes without invoking unstable_cache", async () => {
    setupStubQuery()
    const { selectSubmissionsForTraveler } = await import(
      "@/domains/leads/repositories/submissions"
    )
    await expect(
      selectSubmissionsForTraveler("agency-1", "traveler-1"),
    ).resolves.toEqual([])
    expect(unstableCacheSpy).not.toHaveBeenCalled()
  })

  it("selectUnpaidInstallmentsForTraveler executes without invoking unstable_cache", async () => {
    setupStubQuery()
    const { selectUnpaidInstallmentsForTraveler } = await import(
      "@/domains/payments/repositories/payment-installments"
    )
    await expect(
      selectUnpaidInstallmentsForTraveler("agency-1", "traveler-1"),
    ).resolves.toEqual([])
    expect(unstableCacheSpy).not.toHaveBeenCalled()
  })
})