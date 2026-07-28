import { describe, it, expect, vi, beforeEach } from "vitest"
import type * as CurrentAgency from "@/domains/_shared/current-agency"

const requireAgencyContextMock = vi.fn()

vi.mock("server-only", () => ({}))
vi.mock("@/lib/telemetry", () => ({ trackEvent: vi.fn() }))
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }))
vi.mock("@/domains/_shared/current-agency", async () => {
  const actual =
    await vi.importActual<typeof CurrentAgency>("@/domains/_shared/current-agency")
  return {
    ...actual,
    requireAgencyContext: (...args: unknown[]) =>
      requireAgencyContextMock(...args),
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

import { AgencyRoleError } from "@/domains/_shared/current-agency"
import {
  createTemplateAction,
  updateTemplateAction,
  duplicateTemplateAction,
  setTemplateActiveAction,
  deleteTemplateAction,
} from "../actions"

const STATIC_ERRORS = {
  saveFailed:
    "Não foi possível salvar o template. Tente novamente em alguns instantes.",
  deleteFailed:
    "Não foi possível excluir o template. Tente novamente em alguns instantes.",
} as const

const validInput = {
  name: "Meu template",
  description: "desc",
  category: "cobranca",
  context: "cobranca" as const,
  body: "Oi {{nome}}, {{valor}} vence {{vencimento}}.",
  channel: "whatsapp" as const,
}

const MEMBER_ERROR = "Sem permissão para gerenciar templates."

describe("messaging writes — H5/H6 authz", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    requireAgencyContextMock.mockResolvedValue({
      userId: "u-1",
      agencyId: "a1",
      role: "owner",
    })
  })

  it.each([
    [
      "createTemplateAction",
      () => createTemplateAction(validInput),
      "saveFailed",
    ],
    [
      "updateTemplateAction",
      () => updateTemplateAction({ ...validInput, id: "t1" }),
      "saveFailed",
    ],
    [
      "duplicateTemplateAction",
      () => duplicateTemplateAction({ templateId: "t1" }),
      "saveFailed",
    ],
    [
      "setTemplateActiveAction",
      () => setTemplateActiveAction({ templateId: "t1", active: true }),
      "saveFailed",
    ],
    [
      "deleteTemplateAction",
      () => deleteTemplateAction({ templateId: "t1" }),
      "deleteFailed",
    ],
  ])(
    "%s returns the localized forbidden error when the caller is a member (H5)",
    async (_name, action, errorKey) => {
      requireAgencyContextMock.mockRejectedValueOnce(
        new AgencyRoleError(MEMBER_ERROR),
      )
      const result = await action()
      expect(result.ok).toBe(false)
      if (!result.ok) {
        expect(result.error).toBe(MEMBER_ERROR)
        // Member refusal is reported with the per-action localized
        // template message (not the generic "saveFailed") so the UI
        // can render an explanatory toast.
        expect(result.error).not.toBe(STATIC_ERRORS[errorKey as keyof typeof STATIC_ERRORS])
      }
    },
  )

  it.each([
    [
      "createTemplateAction",
      () => createTemplateAction(validInput),
    ],
    [
      "updateTemplateAction",
      () => updateTemplateAction({ ...validInput, id: "t1" }),
    ],
    [
      "duplicateTemplateAction",
      () => duplicateTemplateAction({ templateId: "t1" }),
    ],
    [
      "setTemplateActiveAction",
      () => setTemplateActiveAction({ templateId: "t1", active: true }),
    ],
    [
      "deleteTemplateAction",
      () => deleteTemplateAction({ templateId: "t1" }),
    ],
  ])(
    "%s falls back to the static action-localized error when requireAgencyContext throws a non-AgencyRoleError (H5)",
    async (_name, action) => {
      requireAgencyContextMock.mockRejectedValueOnce(
        new Error("db down on membership lookup"),
      )
      const result = await action()
      expect(result.ok).toBe(false)
      if (!result.ok) {
        // Either saveFailed or deleteFailed is acceptable, depending on
        // the action. The key requirement is that the raw "db down"
        // string MUST NOT leak.
        expect(result.error).not.toMatch(/db down/i)
        expect(result.error).not.toMatch(/connection/i)
      }
    },
  )
})