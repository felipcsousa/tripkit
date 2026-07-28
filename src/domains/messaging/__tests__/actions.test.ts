import { describe, it, expect, vi, beforeEach } from "vitest"

vi.mock("server-only", () => ({}))
vi.mock("@/lib/telemetry", () => ({ trackEvent: vi.fn() }))
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }))
const requireAgencyContextMock = vi.fn()
vi.mock("@/domains/_shared/current-agency", async () => {
  const actual = await vi.importActual<typeof import("@/domains/_shared/current-agency")>(
    "@/domains/_shared/current-agency"
  )
  return {
    ...actual,
    getCurrentAgencyId: vi.fn(),
    requireAgencyContext: (...args: unknown[]) => requireAgencyContextMock(...args),
  }
})
vi.mock("@/domains/messaging/repositories/message-templates", () => ({
  selectManageableTemplates: vi.fn(),
  selectComposedTemplates: vi.fn(),
  insertTemplate: vi.fn(),
  updateTemplate: vi.fn(),
  duplicateTemplate: vi.fn(),
  setTemplateStatus: vi.fn(),
  deleteTemplate: vi.fn(),
  templateExists: vi.fn(),
}))

import {
  logTemplateComposedAction,
  listManageableTemplatesAction,
  listTemplatesForContextAction,
  createTemplateAction,
  updateTemplateAction,
  duplicateTemplateAction,
  setTemplateActiveAction,
  deleteTemplateAction,
} from "../actions"
import { trackEvent } from "@/lib/telemetry"
import {
  selectManageableTemplates,
  selectComposedTemplates,
  insertTemplate,
  updateTemplate,
  duplicateTemplate,
  setTemplateStatus,
  deleteTemplate,
  templateExists,
} from "@/domains/messaging/repositories/message-templates"
import { getCurrentAgencyId, UnauthenticatedError } from "@/domains/_shared/current-agency"
import type { MessageTemplate } from "../types"

const templateFixture: MessageTemplate = {
  id: "t1",
  name: "Confirmação",
  description: null,
  category: "inscricao",
  channel: "whatsapp",
  context: "lead",
  body: "Oi {{nome}}!",
  variables: [{ name: "nome", type: "string" }],
  sortOrder: 10,
  status: "published",
  isSystem: true,
}

const validInput = {
  name: "Meu template",
  description: "desc",
  category: "cobranca",
  context: "cobranca" as const,
  body: "Oi {{nome}}, {{valor}} vence {{vencimento}}.",
  channel: "whatsapp" as const,
}

describe("logTemplateComposedAction", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("emite template_composed com IDs, contexto e origem (sem PII, sem actorId)", async () => {
    vi.mocked(getCurrentAgencyId).mockResolvedValue("a1")
    vi.mocked(templateExists).mockResolvedValue(true)

    const res = await logTemplateComposedAction({
      templateId: "t1",
      channel: "whatsapp",
      context: "lead",
      isSystem: true,
    })

    expect(res).toEqual({ ok: true, data: { logged: true } })
    expect(trackEvent).toHaveBeenCalledWith({
      name: "template_composed",
      payload: {
        templateId: "t1",
        channel: "whatsapp",
        context: "lead",
        isSystem: true,
        agencyId: "a1",
      },
    })
  })

  it("descarta silenciosamente templateId fabricado (não emite evento)", async () => {
    vi.mocked(getCurrentAgencyId).mockResolvedValue("a1")
    vi.mocked(templateExists).mockResolvedValue(false)

    const res = await logTemplateComposedAction({
      templateId: "fabricated-id",
      channel: "whatsapp",
      context: "lead",
      isSystem: true,
    })

    expect(res).toEqual({ ok: true, data: { logged: true } })
    expect(trackEvent).not.toHaveBeenCalled()
  })

  it("rejeita usuário sem agência sem emitir evento", async () => {
    vi.mocked(getCurrentAgencyId).mockResolvedValue(null)

    const res = await logTemplateComposedAction({
      templateId: "t1",
      channel: "whatsapp",
      context: "lead",
      isSystem: true,
    })

    expect(res.ok).toBe(false)
    expect(trackEvent).not.toHaveBeenCalled()
  })

  it("rejeita quando a sessão lança UnauthenticatedError (sem emitir)", async () => {
    vi.mocked(getCurrentAgencyId).mockRejectedValue(
      new UnauthenticatedError()
    )

    const res = await logTemplateComposedAction({
      templateId: "t1",
      channel: "whatsapp",
      context: "lead",
      isSystem: true,
    })

    expect(res).toEqual({
      ok: false,
      error: "Você precisa estar logado.",
    })
    expect(trackEvent).not.toHaveBeenCalled()
  })

  it("não interrompe o fluxo quando a busca da agência falha", async () => {
    vi.mocked(getCurrentAgencyId).mockRejectedValue(
      new Error("connection terminated")
    )

    const res = await logTemplateComposedAction({
      templateId: "t1",
      channel: "whatsapp",
      context: "lead",
      isSystem: true,
    })

    expect(res).toEqual({ ok: true, data: { logged: true } })
    expect(trackEvent).not.toHaveBeenCalled()
  })
})

describe("agency lookup failures", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(getCurrentAgencyId).mockRejectedValue(
      new Error("connection terminated")
    )
  })

  it.each([
    [
      "listManageableTemplatesAction",
      () => listManageableTemplatesAction(),
      "Não foi possível carregar os templates. Tente novamente em alguns instantes.",
    ],
    [
      "listTemplatesForContextAction",
      () => listTemplatesForContextAction({ context: "lead" }),
      "Não foi possível carregar os templates. Tente novamente em alguns instantes.",
    ],
    [
      "createTemplateAction",
      () => createTemplateAction(validInput),
      "Não foi possível salvar o template. Tente novamente em alguns instantes.",
    ],
    [
      "updateTemplateAction",
      () => updateTemplateAction({ ...validInput, id: "t1" }),
      "Não foi possível salvar o template. Tente novamente em alguns instantes.",
    ],
    [
      "duplicateTemplateAction",
      () => duplicateTemplateAction({ templateId: "t1" }),
      "Não foi possível salvar o template. Tente novamente em alguns instantes.",
    ],
    [
      "setTemplateActiveAction",
      () => setTemplateActiveAction({ templateId: "t1", active: true }),
      "Não foi possível salvar o template. Tente novamente em alguns instantes.",
    ],
    [
      "deleteTemplateAction",
      () => deleteTemplateAction({ templateId: "t1" }),
      "Não foi possível excluir o template. Tente novamente em alguns instantes.",
    ],
  ])("sanitizes agency lookup errors in %s", async (_name, action, error) => {
    await expect(action()).resolves.toEqual({ ok: false, error })
  })
})

describe("listManageableTemplatesAction", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("retorna templates gerenciáveis quando autenticado", async () => {
    vi.mocked(getCurrentAgencyId).mockResolvedValue("a1")
    vi.mocked(selectManageableTemplates).mockResolvedValue([templateFixture])

    const res = await listManageableTemplatesAction()

    expect(res).toEqual({ ok: true, data: [templateFixture] })
    expect(selectManageableTemplates).toHaveBeenCalledWith("a1")
  })

  it("retorna erro de autenticação quando não há agência", async () => {
    vi.mocked(getCurrentAgencyId).mockResolvedValue(null)

    const res = await listManageableTemplatesAction()

    expect(res).toEqual({ ok: false, error: "Você precisa estar logado." })
  })

  it("retorna erro sanitizado quando o banco falha", async () => {
    vi.mocked(getCurrentAgencyId).mockResolvedValue("a1")
    vi.mocked(selectManageableTemplates).mockRejectedValue(new Error("boom"))

    const res = await listManageableTemplatesAction()

    expect(res.ok).toBe(false)
    expect(res).toEqual({
      ok: false,
      error:
        "Não foi possível carregar os templates. Tente novamente em alguns instantes.",
    })
  })
})

describe("listTemplatesForContextAction", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("retorna templates do contexto quando autenticado", async () => {
    vi.mocked(getCurrentAgencyId).mockResolvedValue("a1")
    vi.mocked(selectComposedTemplates).mockResolvedValue([templateFixture])

    const res = await listTemplatesForContextAction({ context: "lead" })

    expect(res).toEqual({ ok: true, data: [templateFixture] })
    expect(selectComposedTemplates).toHaveBeenCalledWith("a1", "lead")
  })

  it("rejeita contexto inválido", async () => {
    vi.mocked(getCurrentAgencyId).mockResolvedValue("a1")

    const res = await listTemplatesForContextAction({ context: "marketing" } as never)

    expect(res).toEqual({
      ok: false,
      error: "Dados inválidos. Verifique os campos e tente novamente.",
    })
  })

  it("retorna erro de autenticação quando não há agência", async () => {
    vi.mocked(getCurrentAgencyId).mockResolvedValue(null)

    const res = await listTemplatesForContextAction({ context: "lead" })

    expect(res).toEqual({ ok: false, error: "Você precisa estar logado." })
  })

  it("retorna erro sanitizado quando o banco falha", async () => {
    vi.mocked(getCurrentAgencyId).mockResolvedValue("a1")
    vi.mocked(selectComposedTemplates).mockRejectedValue(new Error("boom"))

    const res = await listTemplatesForContextAction({ context: "lead" })

    expect(res.ok).toBe(false)
  })
})

describe("createTemplateAction", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("cria template quando input é válido", async () => {
    vi.mocked(getCurrentAgencyId).mockResolvedValue("a1")
    requireAgencyContextMock.mockResolvedValue({
      userId: "u-1",
      agencyId: "a1",
      role: "owner",
    })
    vi.mocked(insertTemplate).mockResolvedValue(templateFixture)

    const res = await createTemplateAction(validInput)

    expect(res).toEqual({ ok: true, data: templateFixture })
    expect(insertTemplate).toHaveBeenCalledWith("a1", expect.objectContaining({
      name: validInput.name,
      context: "cobranca",
    }))
  })

  it("rejeita input inválido (body com variável desconhecida)", async () => {
    vi.mocked(getCurrentAgencyId).mockResolvedValue("a1")
    requireAgencyContextMock.mockResolvedValue({
      userId: "u-1",
      agencyId: "a1",
      role: "owner",
    })

    const res = await createTemplateAction({
      ...validInput,
      context: "lead",
      body: "Oi {{nome}}, {{valor}}",
    })

    expect(res).toEqual({
      ok: false,
      error: "Dados inválidos. Verifique os campos e tente novamente.",
    })
    expect(insertTemplate).not.toHaveBeenCalled()
  })

  it("retorna erro sanitizado quando a chamada de autenticação falha (H5)", async () => {
    vi.mocked(getCurrentAgencyId).mockResolvedValue(null)
    requireAgencyContextMock.mockRejectedValueOnce(
      new Error("connection terminated"),
    )

    const res = await createTemplateAction(validInput)

    // Unauthenticated/lookup failures fall through to the static
    // action-localized error. The raw error MUST NOT leak to the client.
    expect(res).toEqual({
      ok: false,
      error:
        "Não foi possível salvar o template. Tente novamente em alguns instantes.",
    })
    if (!res.ok) expect(res.error).not.toMatch(/connection|terminated/i)
  })

  it("retorna erro sanitizado quando o banco falha", async () => {
    vi.mocked(getCurrentAgencyId).mockResolvedValue("a1")
    requireAgencyContextMock.mockResolvedValue({
      userId: "u-1",
      agencyId: "a1",
      role: "owner",
    })
    vi.mocked(insertTemplate).mockRejectedValue(new Error("constraint"))

    const res = await createTemplateAction(validInput)

    expect(res).toEqual({
      ok: false,
      error:
        "Não foi possível salvar o template. Tente novamente em alguns instantes.",
    })
  })
})

describe("updateTemplateAction", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("atualiza template quando input é válido", async () => {
    vi.mocked(getCurrentAgencyId).mockResolvedValue("a1")
    requireAgencyContextMock.mockResolvedValue({
      userId: "u-1",
      agencyId: "a1",
      role: "owner",
    })
    vi.mocked(updateTemplate).mockResolvedValue(templateFixture)

    const res = await updateTemplateAction({ ...validInput, id: "t1" })

    expect(res).toEqual({ ok: true, data: templateFixture })
    expect(updateTemplate).toHaveBeenCalledWith(
      "a1",
      "t1",
      expect.objectContaining({ name: validInput.name }),
    )
  })

  it("rejeita input sem id", async () => {
    vi.mocked(getCurrentAgencyId).mockResolvedValue("a1")
    requireAgencyContextMock.mockResolvedValue({
      userId: "u-1",
      agencyId: "a1",
      role: "owner",
    })

    const res = await updateTemplateAction(validInput as never)

    expect(res.ok).toBe(false)
    expect(updateTemplate).not.toHaveBeenCalled()
  })

  it("retorna erro sanitizado quando o banco falha", async () => {
    vi.mocked(getCurrentAgencyId).mockResolvedValue("a1")
    requireAgencyContextMock.mockResolvedValue({
      userId: "u-1",
      agencyId: "a1",
      role: "owner",
    })
    vi.mocked(updateTemplate).mockRejectedValue(new Error("RLS denied"))

    const res = await updateTemplateAction({ ...validInput, id: "t1" })

    expect(res).toEqual({
      ok: false,
      error:
        "Não foi possível salvar o template. Tente novamente em alguns instantes.",
    })
  })
})

describe("duplicateTemplateAction", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("duplica template quando templateId é válido", async () => {
    vi.mocked(getCurrentAgencyId).mockResolvedValue("a1")
    requireAgencyContextMock.mockResolvedValue({
      userId: "u-1",
      agencyId: "a1",
      role: "owner",
    })
    vi.mocked(duplicateTemplate).mockResolvedValue(templateFixture)

    const res = await duplicateTemplateAction({ templateId: "t1" })

    expect(res).toEqual({ ok: true, data: templateFixture })
    expect(duplicateTemplate).toHaveBeenCalledWith("a1", "t1")
  })

  it("retorna erro sanitizado quando o banco falha", async () => {
    vi.mocked(getCurrentAgencyId).mockResolvedValue("a1")
    requireAgencyContextMock.mockResolvedValue({
      userId: "u-1",
      agencyId: "a1",
      role: "owner",
    })
    vi.mocked(duplicateTemplate).mockRejectedValue(new Error("not found"))

    const res = await duplicateTemplateAction({ templateId: "t1" })

    expect(res).toEqual({
      ok: false,
      error:
        "Não foi possível salvar o template. Tente novamente em alguns instantes.",
    })
  })
})

describe("setTemplateActiveAction", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("ativa template (active=true)", async () => {
    vi.mocked(getCurrentAgencyId).mockResolvedValue("a1")
    requireAgencyContextMock.mockResolvedValue({
      userId: "u-1",
      agencyId: "a1",
      role: "owner",
    })
    vi.mocked(setTemplateStatus).mockResolvedValue(templateFixture)

    const res = await setTemplateActiveAction({ templateId: "t1", active: true })

    expect(res).toEqual({ ok: true, data: true })
    expect(setTemplateStatus).toHaveBeenCalledWith("a1", "t1", true)
  })

  it("desativa template (active=false)", async () => {
    vi.mocked(getCurrentAgencyId).mockResolvedValue("a1")
    requireAgencyContextMock.mockResolvedValue({
      userId: "u-1",
      agencyId: "a1",
      role: "owner",
    })
    vi.mocked(setTemplateStatus).mockResolvedValue(templateFixture)

    await setTemplateActiveAction({ templateId: "t1", active: false })

    expect(setTemplateStatus).toHaveBeenCalledWith("a1", "t1", false)
  })

  it("retorna erro sanitizado quando o banco falha", async () => {
    vi.mocked(getCurrentAgencyId).mockResolvedValue("a1")
    requireAgencyContextMock.mockResolvedValue({
      userId: "u-1",
      agencyId: "a1",
      role: "owner",
    })
    vi.mocked(setTemplateStatus).mockRejectedValue(new Error("RLS"))

    const res = await setTemplateActiveAction({ templateId: "t1", active: true })

    expect(res).toEqual({
      ok: false,
      error:
        "Não foi possível salvar o template. Tente novamente em alguns instantes.",
    })
  })
})

describe("deleteTemplateAction", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("exclui template quando templateId é válido", async () => {
    vi.mocked(getCurrentAgencyId).mockResolvedValue("a1")
    requireAgencyContextMock.mockResolvedValue({
      userId: "u-1",
      agencyId: "a1",
      role: "owner",
    })
    vi.mocked(deleteTemplate).mockResolvedValue(undefined)

    const res = await deleteTemplateAction({ templateId: "t1" })

    expect(res).toEqual({ ok: true, data: true })
    expect(deleteTemplate).toHaveBeenCalledWith("a1", "t1")
  })

  it("retorna erro sanitizado quando o banco falha", async () => {
    vi.mocked(getCurrentAgencyId).mockResolvedValue("a1")
    requireAgencyContextMock.mockResolvedValue({
      userId: "u-1",
      agencyId: "a1",
      role: "owner",
    })
    vi.mocked(deleteTemplate).mockRejectedValue(new Error("permission denied"))

    const res = await deleteTemplateAction({ templateId: "t1" })

    expect(res).toEqual({
      ok: false,
      error:
        "Não foi possível excluir o template. Tente novamente em alguns instantes.",
    })
  })
})
