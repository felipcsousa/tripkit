import { describe, it, expect, vi, beforeEach } from "vitest"

const createClientMock = vi.fn()

vi.mock("server-only", () => ({}))
vi.mock("@/integrations/supabase/server", () => ({
  createClient: () => createClientMock(),
}))

interface Chain {
  select: ReturnType<typeof vi.fn>
  eq: ReturnType<typeof vi.fn>
  order: ReturnType<typeof vi.fn>
  maybeSingle: ReturnType<typeof vi.fn>
  then: <T>(
    resolve: (value: { data: unknown; error: unknown }) => T | PromiseLike<T>
  ) => PromiseLike<T>
}

function setupChain(result: { data: unknown; error: unknown }) {
  const selectCalls: string[] = []
  const eqCalls: Array<[string, unknown]> = []
  const orderCalls: Array<[string, { ascending: boolean }]> = []
  const chain: Partial<Chain> = {}
  chain.eq = vi.fn().mockImplementation((c: string, v: unknown) => {
    eqCalls.push([c, v])
    return chain
  })
  chain.order = vi.fn().mockImplementation((c: string, o: { ascending: boolean }) => {
    orderCalls.push([c, o])
    return chain
  })
  chain.select = vi.fn().mockImplementation((projection: string) => {
    selectCalls.push(projection)
    return chain
  })
  // `.maybeSingle()` ends the chain and returns a thenable — mirrors
  // the real Supabase client API used by `templateExists`.
  chain.maybeSingle = vi.fn().mockReturnValue({
    then: (resolve: (v: { data: unknown; error: unknown }) => unknown) =>
      Promise.resolve(result).then(resolve),
  })
  chain.then = (resolve) => Promise.resolve(result).then(resolve)
  createClientMock.mockResolvedValue({ from: vi.fn().mockReturnValue(chain) })
  return { chain: chain as Chain, selectCalls, eqCalls, orderCalls }
}

const sampleRow = {
  id: "t1",
  name: "Confirmação de inscrição",
  description: "desc",
  category: "inscricao",
  channel: "whatsapp",
  body: "Olá {{nome}}!",
  variables: [{ name: "nome", type: "string" }],
  sort_order: 10,
  status: "published",
  is_system: true,
}

import { selectPublishedTemplates, templateExists } from "../message-templates"

describe("selectPublishedTemplates", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("queries published system templates ordered by sort_order then name", async () => {
    const { eqCalls, orderCalls } = setupChain({ data: [sampleRow], error: null })

    const out = await selectPublishedTemplates()

    expect(eqCalls).toContainEqual(["is_system", true])
    expect(eqCalls).toContainEqual(["status", "published"])
    expect(orderCalls).toEqual([
      ["sort_order", { ascending: true }],
      ["name", { ascending: true }],
    ])
    expect(out).toHaveLength(1)
    expect(out[0]).toMatchObject({
      id: "t1",
      name: "Confirmação de inscrição",
      channel: "whatsapp",
      sortOrder: 10,
      status: "published",
      isSystem: true,
    })
    expect(out[0]?.variables).toEqual([{ name: "nome", type: "string" }])
  })

  it("skips rows with malformed variables instead of aborting the gallery", async () => {
    const goodRow = { ...sampleRow, id: "good" }
    const badRow = { ...sampleRow, id: "bad", variables: "not-an-array" }
    setupChain({ data: [goodRow, badRow], error: null })

    const out = await selectPublishedTemplates()

    expect(out).toHaveLength(1)
    expect(out[0]?.id).toBe("good")
  })

  it("returns an empty array when no rows are returned", async () => {
    setupChain({ data: null, error: null })

    const out = await selectPublishedTemplates()

    expect(out).toEqual([])
  })

  it("propagates query errors", async () => {
    setupChain({ data: null, error: { message: "boom" } })

    await expect(selectPublishedTemplates()).rejects.toEqual({ message: "boom" })
  })
})

describe("templateExists", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("returns true when a published system template matches the id", async () => {
    setupChain({ data: { id: "t1" }, error: null })

    const exists = await templateExists("t1")

    expect(exists).toBe(true)
  })

  it("returns false when no row matches (fabricated or unknown id)", async () => {
    setupChain({ data: null, error: null })

    const exists = await templateExists("fabricated-id")

    expect(exists).toBe(false)
  })

  it("returns false on DB error (telemetry is non-critical)", async () => {
    setupChain({ data: null, error: { message: "connection lost" } })

    const exists = await templateExists("t1")

    expect(exists).toBe(false)
  })
})
