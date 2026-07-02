import { describe, it, expect, vi, beforeEach } from "vitest"

vi.mock("server-only", () => ({}))
vi.mock("@/lib/telemetry", () => ({ trackEvent: vi.fn() }))
vi.mock("@/domains/_shared/current-agency", async () => {
  const actual = await vi.importActual<typeof import("@/domains/_shared/current-agency")>(
    "@/domains/_shared/current-agency"
  )
  return {
    ...actual,
    getCurrentAgencyId: vi.fn(),
  }
})
vi.mock("@/domains/messaging/repositories/message-templates", () => ({
  selectPublishedTemplates: vi.fn(),
  templateExists: vi.fn(),
}))

import { logTemplateComposedAction, listTemplatesAction } from "../actions"
import { trackEvent } from "@/lib/telemetry"
import {
  selectPublishedTemplates,
  templateExists,
} from "@/domains/messaging/repositories/message-templates"
import { getCurrentAgencyId, UnauthenticatedError } from "@/domains/_shared/current-agency"

describe("logTemplateComposedAction", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("emite template_composed com somente IDs (sem PII, sem actorId)", async () => {
    vi.mocked(getCurrentAgencyId).mockResolvedValue("a1")
    vi.mocked(templateExists).mockResolvedValue(true)

    const res = await logTemplateComposedAction({
      templateId: "t1",
      channel: "whatsapp",
    })

    expect(res).toEqual({ ok: true, data: { logged: true } })
    expect(trackEvent).toHaveBeenCalledWith({
      name: "template_composed",
      payload: { templateId: "t1", channel: "whatsapp", agencyId: "a1" },
    })
  })

  it("descarta silenciosamente templateId fabricado (não emite evento)", async () => {
    // A compromised client could submit a fake `templateId` to skew
    // per-template analytics. The action calls `templateExists` and
    // silently no-ops if the row is not a published system template.
    vi.mocked(getCurrentAgencyId).mockResolvedValue("a1")
    vi.mocked(templateExists).mockResolvedValue(false)

    const res = await logTemplateComposedAction({
      templateId: "fabricated-id",
      channel: "whatsapp",
    })

    expect(res).toEqual({ ok: true, data: { logged: true } })
    expect(trackEvent).not.toHaveBeenCalled()
  })

  it("rejeita usuário sem agência sem emitir evento", async () => {
    vi.mocked(getCurrentAgencyId).mockResolvedValue(null)

    const res = await logTemplateComposedAction({
      templateId: "t1",
      channel: "whatsapp",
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
    })

    expect(res).toEqual({
      ok: false,
      error: "Você precisa estar logado.",
    })
    expect(trackEvent).not.toHaveBeenCalled()
  })

  it("propaga outros erros de getCurrentAgencyId (DB outage não é silencioso)", async () => {
    // Only `UnauthenticatedError` is swallowed. Any other error (e.g. a
    // DB outage during the membership lookup) propagates so the caller
    // can surface it. Without this, a membership-table outage would be
    // misclassified as "unauthenticated" and the telemetry path would
    // fail to distinguish outages from real auth failures.
    vi.mocked(getCurrentAgencyId).mockRejectedValue(
      new Error("connection terminated")
    )

    await expect(
      logTemplateComposedAction({ templateId: "t1", channel: "whatsapp" })
    ).rejects.toThrow("connection terminated")
    expect(trackEvent).not.toHaveBeenCalled()
  })
})

describe("listTemplatesAction", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("retorna templates publicados quando autenticado", async () => {
    vi.mocked(getCurrentAgencyId).mockResolvedValue("a1")
    vi.mocked(selectPublishedTemplates).mockResolvedValue([
      {
        id: "t1",
        name: "Confirmação",
        description: null,
        category: "inscricao",
        channel: "whatsapp",
        body: "Oi",
        variables: [],
        sortOrder: 10,
        status: "published",
        isSystem: true,
      },
    ])

    const res = await listTemplatesAction()

    expect(res.ok).toBe(true)
    expect(res).toEqual({
      ok: true,
      data: [
        {
          id: "t1",
          name: "Confirmação",
          description: null,
          category: "inscricao",
          channel: "whatsapp",
          body: "Oi",
          variables: [],
          sortOrder: 10,
          status: "published",
          isSystem: true,
        },
      ],
    })
  })

  it("retorna { ok: false, error } (sanitizado) quando o banco falha", async () => {
    vi.mocked(selectPublishedTemplates).mockRejectedValue(
      new Error("permission denied for table message_templates")
    )

    const res = await listTemplatesAction()

    // Lock in the exact sanitized string so future re-throws fail loudly.
    expect(res).toEqual({
      ok: false,
      error:
        "Não foi possível carregar os modelos. Tente novamente em alguns instantes.",
    })
  })
})
