import { describe, it, expect, vi, beforeEach } from "vitest"
import type { Call } from "@/test/supabase-mock"
import type { TemplateVariable } from "../../types"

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
  context: "lead",
  body: "Olá {{nome}}!",
  variables: [{ name: "nome", type: "string" }],
  sort_order: 10,
  status: "published",
  is_system: true,
}

import {
  templateExists,
  selectManageableTemplates,
  selectComposedTemplates,
  insertTemplate,
  updateTemplate,
  duplicateTemplate,
  setTemplateStatus,
  deleteTemplate,
} from "../message-templates"

// ============================================================================
// Chain helpers for the new CRUD-style tests.
// Extends the existing thenable chain with insert/update/delete/or/single.
// A single mock handles `await chain` AND `await chain.single()` via the
// `terminator` argument: "then" (await the chain itself) or "single"/
// "maybeSingle" (await the terminal method).
// ============================================================================

interface ExtendedChain {
  select: ReturnType<typeof vi.fn>
  eq: ReturnType<typeof vi.fn>
  order: ReturnType<typeof vi.fn>
  maybeSingle: ReturnType<typeof vi.fn>
  insert: ReturnType<typeof vi.fn>
  update: ReturnType<typeof vi.fn>
  delete: ReturnType<typeof vi.fn>
  or: ReturnType<typeof vi.fn>
  single: ReturnType<typeof vi.fn>
  then: <T>(
    resolve: (value: { data: unknown; error: unknown }) => T | PromiseLike<T>
  ) => PromiseLike<T>
}

function setupExtendedChain(opts: {
  result: { data: unknown; error: unknown }
  terminator?: "then" | "single" | "maybeSingle"
}) {
  const result = opts.result
  const terminator = opts.terminator ?? "then"
  const calls: Call[] = []
  const chain: Partial<ExtendedChain> = {}
  const record = (method: string) =>
    vi.fn((...args: unknown[]) => {
      calls.push({ method, args })
      if (method === "single") {
        return Promise.resolve(result)
      }
      if (method === "maybeSingle") {
        return {
          then: (
            resolve: (v: { data: unknown; error: unknown }) => unknown
          ) => Promise.resolve(result).then(resolve),
        }
      }
      if (method === terminator && method === "then") {
        // Awaiting the chain itself resolves to the configured result.
        return undefined
      }
      return chain
    })
  for (const m of [
    "select",
    "eq",
    "order",
    "insert",
    "update",
    "delete",
    "or",
    "single",
    "maybeSingle",
  ]) {
    chain[m as keyof ExtendedChain] = record(m) as never
  }
  chain.then = (resolve) => Promise.resolve(result).then(resolve)
  createClientMock.mockResolvedValue({ from: vi.fn().mockReturnValue(chain) })
  return { chain: chain as ExtendedChain, calls }
}

// ============================================================================
// Existing tests — preserved verbatim.
// ============================================================================

describe("templateExists", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("returns true when a published system template matches the id", async () => {
    setupChain({ data: { id: "t1" }, error: null })

    const exists = await templateExists("t1")

    expect(exists).toBe(true)
  })

  it("returns true when a published agency template matches the id", async () => {
    // RLS already filters by agency; the repository no longer hardcodes
    // `is_system = true` so the telemetry path accepts agency-owned
    // templates too. Without this, a fabricated agency templateId would
    // be silently dropped from `template_composed` even when valid.
    setupChain({ data: { id: "t-agency" }, error: null })

    const exists = await templateExists("t-agency")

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

  it("does NOT filter by is_system — accepts both system and agency rows", async () => {
    const { eqCalls } = setupChain({ data: { id: "t1" }, error: null })

    await templateExists("t1")

    // Defense-in-depth: the existence check now relies on RLS to scope
    // to the caller's agency, so the predicate should not include
    // `is_system` (that would silently reject agency templates).
    expect(eqCalls.some(([c]) => c === "is_system")).toBe(false)
    expect(eqCalls).toContainEqual(["status", "published"])
    expect(eqCalls).toContainEqual(["id", "t1"])
  })
})

// ============================================================================
// New tests — agency template CRUD (Task 3).
// ============================================================================

const AGENCY_ID = "00000000-0000-4000-8000-000000000a01"

// Variables are precomputed by the action layer (templateVariablesFor) and
// forwarded to the repository. The repository now treats them as data:
// whatever the caller passes is what gets persisted.
const cobrancaVars: TemplateVariable[] = [
  { name: "nome", type: "string" },
  { name: "viagem", type: "string" },
  { name: "valor", type: "string" },
  { name: "vencimento", type: "string" },
]

const leadVars: TemplateVariable[] = [
  { name: "nome", type: "string" },
  { name: "viagem", type: "string" },
]

const baseInput = {
  name: "Meu template",
  description: "desc",
  category: "cobranca",
  context: "cobranca" as const,
  body: "Oi {{nome}}, {{valor}} vence {{vencimento}}.",
  channel: "whatsapp" as const,
  variables: cobrancaVars,
}

describe("selectManageableTemplates", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("retorna templates do sistema + da própria agência com isSystem distinto", async () => {
    const systemRow = { ...sampleRow, id: "sys-1", is_system: true, agency_id: null }
    const agencyRow = {
      ...sampleRow,
      id: "ag-1",
      name: "Template da agência",
      is_system: false,
      agency_id: AGENCY_ID,
    }
    const { calls } = setupExtendedChain({
      result: { data: [systemRow, agencyRow], error: null },
    })

    const out = await selectManageableTemplates(AGENCY_ID)

    expect(out).toHaveLength(2)
    const systemOut = out.find((t) => t.id === "sys-1")
    const agencyOut = out.find((t) => t.id === "ag-1")
    expect(systemOut?.isSystem).toBe(true)
    expect(agencyOut?.isSystem).toBe(false)
    // The `.or()` filter scopes to "system OR own-agency".
    expect(calls.some((c) => c.method === "or")).toBe(true)
    const orCall = calls.find((c) => c.method === "or")
    expect(orCall?.args[0]).toContain("is_system.eq.true")
    expect(orCall?.args[0]).toContain(`agency_id.eq.${AGENCY_ID}`)
  })

  it("apenas templates do sistema quando a agência não tem templates próprios", async () => {
    setupExtendedChain({ result: { data: [sampleRow], error: null } })

    const out = await selectManageableTemplates(AGENCY_ID)

    expect(out).toHaveLength(1)
    expect(out[0]?.isSystem).toBe(true)
  })

  it("retorna array vazio quando o banco devolve null", async () => {
    setupExtendedChain({ result: { data: null, error: null } })

    const out = await selectManageableTemplates(AGENCY_ID)

    expect(out).toEqual([])
  })

  it("descarta linhas com variáveis malformadas", async () => {
    const goodRow = { ...sampleRow, id: "good" }
    const badRow = { ...sampleRow, id: "bad", variables: "not-an-array" }
    setupExtendedChain({ result: { data: [goodRow, badRow], error: null } })

    const out = await selectManageableTemplates(AGENCY_ID)

    expect(out).toHaveLength(1)
    expect(out[0]?.id).toBe("good")
  })

  it("propaga erros do banco", async () => {
    setupExtendedChain({
      result: { data: null, error: { message: "db down" } },
    })

    await expect(selectManageableTemplates(AGENCY_ID)).rejects.toEqual({
      message: "db down",
    })
  })
})

describe("selectComposedTemplates", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("filtra por channel=whatsapp, context, status=published e or(is_system, agency_id)", async () => {
    const { calls } = setupExtendedChain({
      result: { data: [sampleRow], error: null },
    })

    await selectComposedTemplates(AGENCY_ID, "lead")

    // The three eq filters + the .or() clause.
    expect(calls.some((c) => c.method === "eq" && c.args[0] === "channel" && c.args[1] === "whatsapp")).toBe(true)
    expect(calls.some((c) => c.method === "eq" && c.args[0] === "context" && c.args[1] === "lead")).toBe(true)
    expect(calls.some((c) => c.method === "eq" && c.args[0] === "status" && c.args[1] === "published")).toBe(true)
    const orCall = calls.find((c) => c.method === "or")
    expect(orCall?.args[0]).toContain("is_system.eq.true")
    expect(orCall?.args[0]).toContain(`agency_id.eq.${AGENCY_ID}`)
  })

  it("retorna templates publicados do sistema + da agência para o contexto", async () => {
    const systemRow = { ...sampleRow, id: "sys-1", is_system: true }
    const agencyRow = { ...sampleRow, id: "ag-1", is_system: false, agency_id: AGENCY_ID }
    setupExtendedChain({
      result: { data: [systemRow, agencyRow], error: null },
    })

    const out = await selectComposedTemplates(AGENCY_ID, "lead")

    expect(out).toHaveLength(2)
    expect(out.map((t) => t.id).sort()).toEqual(["ag-1", "sys-1"])
  })

  it("retorna array vazio quando o banco devolve null", async () => {
    setupExtendedChain({ result: { data: null, error: null } })

    const out = await selectComposedTemplates(AGENCY_ID, "lead")

    expect(out).toEqual([])
  })

  it("propaga erros do banco", async () => {
    setupExtendedChain({
      result: { data: null, error: { message: "boom" } },
    })

    await expect(selectComposedTemplates(AGENCY_ID, "lead")).rejects.toEqual({
      message: "boom",
    })
  })
})

describe("insertTemplate", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("força agency_id (servidor), is_system=false, status=published e persiste variables recebidas", async () => {
    const insertedRow = {
      id: "new-1",
      agency_id: AGENCY_ID,
      name: baseInput.name,
      description: baseInput.description,
      category: baseInput.category,
      channel: "whatsapp",
      context: "cobranca",
      body: baseInput.body,
      variables: cobrancaVars,
      sort_order: 0,
      status: "published",
      is_system: false,
    }
    const { calls } = setupExtendedChain({
      result: { data: insertedRow, error: null },
      terminator: "single",
    })

    const out = await insertTemplate(AGENCY_ID, baseInput)

    const insertCall = calls.find((c) => c.method === "insert")
    const inserted = insertCall?.args[0] as Record<string, unknown>
    expect(inserted).toMatchObject({
      agency_id: AGENCY_ID,
      is_system: false,
      status: "published",
      channel: "whatsapp",
      context: "cobranca",
      name: baseInput.name,
      body: baseInput.body,
    })
    // Variables: whatever the caller passed in is what gets persisted.
    expect(inserted.variables).toEqual(cobrancaVars)
    // select().single() to return the inserted row.
    expect(calls.some((c) => c.method === "select")).toBe(true)
    expect(calls.some((c) => c.method === "single")).toBe(true)
    expect(out.id).toBe("new-1")
    expect(out.isSystem).toBe(false)
    expect(out.status).toBe("published")
  })

  it("persiste as variables do contexto que o caller passou (lead → 2 vars)", async () => {
    const insertedRow = {
      ...sampleRow,
      id: "new-lead",
      is_system: false,
      agency_id: AGENCY_ID,
    }
    const { calls } = setupExtendedChain({
      result: { data: insertedRow, error: null },
      terminator: "single",
    })

    await insertTemplate(AGENCY_ID, {
      ...baseInput,
      context: "lead",
      body: "Oi {{nome}} sobre {{viagem}}",
      variables: leadVars,
    })

    const insertCall = calls.find((c) => c.method === "insert")
    const inserted = insertCall?.args[0] as Record<string, unknown>
    expect(inserted.variables).toEqual(leadVars)
  })

  it("não mistura variables — usa exatamente o que veio no input (responsabilidade do caller)", async () => {
    const insertedRow = {
      ...sampleRow,
      id: "new-x",
      is_system: false,
      agency_id: AGENCY_ID,
    }
    const { calls } = setupExtendedChain({
      result: { data: insertedRow, error: null },
      terminator: "single",
    })

    // The repository trusts what the action layer passes in. Defense against
    // attacker-supplied `variables` lives at the action+schema boundary
    // (the input schema strips unknown fields and the action overwrites
    // with `templateVariablesFor(context)`), not at the repository.
    const attackerVars: TemplateVariable[] = [
      { name: "ataque", type: "string" },
    ]
    await insertTemplate(AGENCY_ID, { ...baseInput, variables: attackerVars })

    const insertCall = calls.find((c) => c.method === "insert")
    const inserted = insertCall?.args[0] as Record<string, unknown>
    expect(inserted.variables).toEqual(attackerVars)
  })

  it("propaga erro do banco", async () => {
    setupExtendedChain({
      result: { data: null, error: { message: "constraint violation" } },
      terminator: "single",
    })

    await expect(insertTemplate(AGENCY_ID, baseInput)).rejects.toEqual({
      message: "constraint violation",
    })
  })
})

describe("updateTemplate", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  const TEMPLATE_ID = "00000000-0000-4000-8000-0000000000b1"

  it("filtra por id + agency_id + is_system=false e atualiza apenas campos editáveis", async () => {
    const updatedRow = {
      id: TEMPLATE_ID,
      agency_id: AGENCY_ID,
      name: "Nome atualizado",
      description: "d2",
      category: "cobranca",
      channel: "whatsapp",
      context: "cobranca",
      body: "Oi {{nome}}!",
      variables: [
        { name: "nome", type: "string" },
        { name: "viagem", type: "string" },
        { name: "valor", type: "string" },
        { name: "vencimento", type: "string" },
      ],
      sort_order: 0,
      status: "published",
      is_system: false,
    }
    const { calls } = setupExtendedChain({
      result: { data: updatedRow, error: null },
      terminator: "single",
    })

    const out = await updateTemplate(AGENCY_ID, TEMPLATE_ID, {
      ...baseInput,
      name: "Nome atualizado",
      description: "d2",
    })

    // Filters in this order.
    const eqCalls = calls.filter((c) => c.method === "eq").map((c) => c.args)
    expect(eqCalls).toContainEqual(["id", TEMPLATE_ID])
    expect(eqCalls).toContainEqual(["agency_id", AGENCY_ID])
    expect(eqCalls).toContainEqual(["is_system", false])
    const updateCall = calls.find((c) => c.method === "update")
    const payload = updateCall?.args[0] as Record<string, unknown>
    expect(payload).toMatchObject({
      name: "Nome atualizado",
      description: "d2",
      category: baseInput.category,
      context: baseInput.context,
      body: baseInput.body,
    })
    // Server-side fields must NEVER be settable from input.
    expect(payload).not.toHaveProperty("is_system")
    expect(payload).not.toHaveProperty("agency_id")
    expect(out.id).toBe(TEMPLATE_ID)
    expect(out.name).toBe("Nome atualizado")
  })

  it("persiste as variables que o caller passou quando o context muda (lead → 2 vars)", async () => {
    const updatedRow = {
      ...sampleRow,
      id: TEMPLATE_ID,
      is_system: false,
      agency_id: AGENCY_ID,
      context: "lead",
    }
    const { calls } = setupExtendedChain({
      result: { data: updatedRow, error: null },
      terminator: "single",
    })

    await updateTemplate(AGENCY_ID, TEMPLATE_ID, {
      ...baseInput,
      context: "lead",
      body: "Oi {{nome}} {{viagem}}",
      variables: leadVars,
    })

    const updateCall = calls.find((c) => c.method === "update")
    const payload = updateCall?.args[0] as Record<string, unknown>
    expect(payload.variables).toEqual(leadVars)
  })

  it("propaga erro do banco", async () => {
    setupExtendedChain({
      result: { data: null, error: { message: "RLS denied" } },
      terminator: "single",
    })

    await expect(
      updateTemplate(AGENCY_ID, TEMPLATE_ID, baseInput)
    ).rejects.toEqual({ message: "RLS denied" })
  })
})

describe("duplicateTemplate", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("lê template visível (sistema ou agência) e cria cópia como published com prefixo 'Cópia de '", async () => {
    const sourceRow = {
      ...sampleRow,
      id: "source-1",
      name: "Confirmação de inscrição",
      description: "orig",
      category: "inscricao",
      context: "lead",
      is_system: true,
      agency_id: null,
    }
    const copyRow = {
      ...sourceRow,
      id: "copy-1",
      agency_id: AGENCY_ID,
      is_system: false,
      status: "published",
      name: "Cópia de Confirmação de inscrição",
    }
    // Stage 1: read source via maybeSingle. Stage 2: insert copy via single.
    const calls: Call[] = []
    const stages = [
      { data: sourceRow, error: null },
      { data: copyRow, error: null },
    ]
    const builder: Record<string, ReturnType<typeof vi.fn>> = {}
    const record = (method: string) =>
      vi.fn((...args: unknown[]) => {
        calls.push({ method, args })
        if (method === "maybeSingle") {
          return {
            then: (
              resolve: (v: { data: unknown; error: unknown }) => unknown
            ) => Promise.resolve(stages[0]).then(resolve),
          }
        }
        if (method === "single") {
          return Promise.resolve(stages[1])
        }
        return builder
      })
    for (const m of [
      "select",
      "eq",
      "or",
      "insert",
      "single",
      "maybeSingle",
    ]) {
      builder[m] = record(m)
    }
    createClientMock.mockResolvedValue({ from: vi.fn(() => builder) })

    const out = await duplicateTemplate(AGENCY_ID, "source-1")

    // Stage 1: read source by id.
    expect(calls.some(
      (c) => c.method === "eq" && c.args[0] === "id" && c.args[1] === "source-1"
    )).toBe(true)
    expect(calls.some(
      (c) =>
        c.method === "or" &&
        c.args[0] === `is_system.eq.true,agency_id.eq.${AGENCY_ID}`
    )).toBe(true)
    // Stage 2: insert the copy as agency-owned published.
    const insertCall = calls.find((c) => c.method === "insert")
    const payload = insertCall?.args[0] as Record<string, unknown>
    expect(payload).toMatchObject({
      agency_id: AGENCY_ID,
      is_system: false,
      status: "published",
      channel: sourceRow.channel,
      context: sourceRow.context,
      body: sourceRow.body,
      name: "Cópia de Confirmação de inscrição",
      category: sourceRow.category,
    })
    expect(payload.variables).toEqual(sourceRow.variables)
    expect(out.id).toBe("copy-1")
    expect(out.isSystem).toBe(false)
    expect(out.status).toBe("published")
  })

  it("lança erro quando o template fonte não é visível (não pertence à agência e não é sistema)", async () => {
    // maybeSingle devolve null quando o RLS filtra o row para fora.
    const builder: Record<string, ReturnType<typeof vi.fn>> = {}
    builder.select = vi.fn(() => builder)
    builder.eq = vi.fn(() => builder)
    builder.maybeSingle = vi.fn(() => ({
      then: (
        resolve: (v: { data: unknown; error: unknown }) => unknown
      ) => Promise.resolve({ data: null, error: null }).then(resolve),
    }))
    createClientMock.mockResolvedValue({ from: vi.fn(() => builder) })

    await expect(
      duplicateTemplate(AGENCY_ID, "fabricated-id")
    ).rejects.toThrow()
  })
})

describe("setTemplateStatus", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  const TEMPLATE_ID = "00000000-0000-4000-8000-0000000000c1"

  it("publica (active=true → published) filtrando por id + agency_id + is_system=false", async () => {
    const updatedRow = {
      ...sampleRow,
      id: TEMPLATE_ID,
      agency_id: AGENCY_ID,
      is_system: false,
      status: "published",
    }
    const { calls } = setupExtendedChain({
      result: { data: updatedRow, error: null },
    })

    const out = await setTemplateStatus(AGENCY_ID, TEMPLATE_ID, true)

    const eqCalls = calls.filter((c) => c.method === "eq").map((c) => c.args)
    expect(eqCalls).toContainEqual(["id", TEMPLATE_ID])
    expect(eqCalls).toContainEqual(["agency_id", AGENCY_ID])
    expect(eqCalls).toContainEqual(["is_system", false])
    const updateCall = calls.find((c) => c.method === "update")
    expect(updateCall?.args[0]).toEqual({ status: "published" })
    expect(out.status).toBe("published")
  })

  it("despublica (active=false → draft) filtrando por id + agency_id + is_system=false", async () => {
    const updatedRow = {
      ...sampleRow,
      id: TEMPLATE_ID,
      agency_id: AGENCY_ID,
      is_system: false,
      status: "draft",
    }
    const { calls } = setupExtendedChain({
      result: { data: updatedRow, error: null },
    })

    const out = await setTemplateStatus(AGENCY_ID, TEMPLATE_ID, false)

    const updateCall = calls.find((c) => c.method === "update")
    expect(updateCall?.args[0]).toEqual({ status: "draft" })
    expect(out.status).toBe("draft")
  })

  it("propaga erro do banco", async () => {
    setupExtendedChain({
      result: { data: null, error: { message: "RLS denied" } },
    })

    await expect(
      setTemplateStatus(AGENCY_ID, TEMPLATE_ID, true)
    ).rejects.toEqual({ message: "RLS denied" })
  })
})

describe("deleteTemplate", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  const TEMPLATE_ID = "00000000-0000-4000-8000-0000000000d1"

  it("deleta filtrando por id + agency_id + is_system=false", async () => {
    const { calls } = setupExtendedChain({
      result: { data: null, error: null },
    })

    await deleteTemplate(AGENCY_ID, TEMPLATE_ID)

    expect(calls.some((c) => c.method === "delete")).toBe(true)
    const eqCalls = calls.filter((c) => c.method === "eq").map((c) => c.args)
    expect(eqCalls).toContainEqual(["id", TEMPLATE_ID])
    expect(eqCalls).toContainEqual(["agency_id", AGENCY_ID])
    expect(eqCalls).toContainEqual(["is_system", false])
  })

  it("propaga erro do banco", async () => {
    setupExtendedChain({
      result: { data: null, error: { message: "permission denied" } },
    })

    await expect(deleteTemplate(AGENCY_ID, TEMPLATE_ID)).rejects.toEqual({
      message: "permission denied",
    })
  })
})