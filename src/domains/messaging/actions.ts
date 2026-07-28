"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import {
  getCurrentAgencyId,
  requireAgencyContext,
  UnauthenticatedError,
} from "@/domains/_shared/current-agency"
import { AgencyRoleError } from "@/domains/_shared/errors"
import type { ActionResult } from "@/domains/_shared/action-result"
import { runAction } from "@/domains/_shared/run-action"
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
} from "./repositories/message-templates"
import { messageTemplateInputSchema } from "./schemas/message-template"
import { templateVariablesFor } from "./services/template-context"
import type { MessageTemplate, MessageTemplateContext } from "./types"

const STATIC_ERRORS = {
  unauthenticated: "Você precisa estar logado.",
  loadFailed:
    "Não foi possível carregar os templates. Tente novamente em alguns instantes.",
  invalidTelemetry:
    "Pedido inválido. Atualize a página e tente novamente.",
  saveFailed:
    "Não foi possível salvar o template. Tente novamente em alguns instantes.",
  deleteFailed:
    "Não foi possível excluir o template. Tente novamente em alguns instantes.",
  invalidInput: "Dados inválidos. Verifique os campos e tente novamente.",
  // H5: messaging writes (create/update/duplicate/activate/delete)
  // require owner/admin. Members MUST see a clean "no permission"
  // message instead of the generic save/delete fallback, so the UI
  // can render an explanatory toast instead of a misleading retry.
  forbidden: "Sem permissão para gerenciar templates.",
} as const

const logInputSchema = z.object({
  templateId: z.string().min(1).max(64),
  channel: z.enum(["whatsapp", "sms", "push", "email"]),
  context: z.enum(["lead", "cobranca"]),
  isSystem: z.boolean(),
})

const idSchema = z.string().min(1).max(64)

const contextInputSchema = z.object({
  context: z.enum(["lead", "cobranca"]),
})

const toggleSchema = z.object({
  templateId: idSchema,
  active: z.boolean(),
})

const templateIdSchema = z.object({
  templateId: idSchema,
})

async function currentAgencyIdOrNull(): Promise<string | null> {
  try {
    return await getCurrentAgencyId()
  } catch (err) {
    if (err instanceof UnauthenticatedError) return null
    throw err
  }
}

export async function logTemplateComposedAction(
  input: z.input<typeof logInputSchema>
): Promise<ActionResult<{ logged: true }>> {
  const parsed = logInputSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, error: STATIC_ERRORS.invalidTelemetry }
  }

  // Telemetry must never break the caller: swallow unexpected failures as success.
  try {
    const agencyId = await currentAgencyIdOrNull()
    if (!agencyId) {
      return { ok: false, error: STATIC_ERRORS.unauthenticated }
    }

    const known = await templateExists(parsed.data.templateId)
    if (!known) return { ok: true, data: { logged: true } }

    trackEvent({
      name: "template_composed",
      payload: {
        templateId: parsed.data.templateId,
        channel: parsed.data.channel,
        context: parsed.data.context,
        isSystem: parsed.data.isSystem,
        agencyId,
      },
    })

    return { ok: true, data: { logged: true } }
  } catch {
    return { ok: true, data: { logged: true } }
  }
}

export async function listManageableTemplatesAction(): Promise<
  ActionResult<MessageTemplate[]>
> {
  let agencyId: string | null
  try {
    agencyId = await currentAgencyIdOrNull()
  } catch {
    return { ok: false, error: STATIC_ERRORS.loadFailed }
  }
  if (!agencyId) return { ok: false, error: STATIC_ERRORS.unauthenticated }

  return runAction(
    "listManageableTemplatesAction",
    async () => selectManageableTemplates(agencyId),
    { mapError: () => STATIC_ERRORS.loadFailed },
  )
}

export async function listTemplatesForContextAction(
  input: z.input<typeof contextInputSchema>
): Promise<ActionResult<MessageTemplate[]>> {
  const parsed = contextInputSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: STATIC_ERRORS.invalidInput }

  let agencyId: string | null
  try {
    agencyId = await currentAgencyIdOrNull()
  } catch {
    return { ok: false, error: STATIC_ERRORS.loadFailed }
  }
  if (!agencyId) return { ok: false, error: STATIC_ERRORS.unauthenticated }

  return runAction(
    "listTemplatesForContextAction",
    async () =>
      selectComposedTemplates(
        agencyId,
        parsed.data.context as MessageTemplateContext,
      ),
    { mapError: () => STATIC_ERRORS.loadFailed },
  )
}

export async function createTemplateAction(
  input: z.input<typeof messageTemplateInputSchema>
): Promise<ActionResult<MessageTemplate>> {
  const parsed = messageTemplateInputSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: STATIC_ERRORS.invalidInput }

  // H5: messaging writes require owner/admin. RLS is the backstop;
  // the JS check returns a clean localized "no permission" error
  // before the repo roundtrip.
  let agencyId: string
  try {
    const ctx = await requireAgencyContext(STATIC_ERRORS.forbidden)
    agencyId = ctx.agencyId
  } catch (err) {
    if (err instanceof AgencyRoleError) {
      return { ok: false, error: STATIC_ERRORS.forbidden }
    }
    return { ok: false, error: STATIC_ERRORS.saveFailed }
  }

  return runAction(
    "createTemplateAction",
    async () => {
      const variables = templateVariablesFor(parsed.data.context)
      const data = await insertTemplate(agencyId, { ...parsed.data, variables })
      revalidatePath("/settings/messages")
      return data
    },
    { mapError: () => STATIC_ERRORS.saveFailed },
  )
}

const updateInputSchema = messageTemplateInputSchema.extend({
  id: idSchema,
})

export async function updateTemplateAction(
  input: z.input<typeof updateInputSchema>
): Promise<ActionResult<MessageTemplate>> {
  const parsed = updateInputSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: STATIC_ERRORS.invalidInput }

  // H5: messaging writes require owner/admin.
  let agencyId: string
  try {
    const ctx = await requireAgencyContext(STATIC_ERRORS.forbidden)
    agencyId = ctx.agencyId
  } catch (err) {
    if (err instanceof AgencyRoleError) {
      return { ok: false, error: STATIC_ERRORS.forbidden }
    }
    return { ok: false, error: STATIC_ERRORS.saveFailed }
  }

  return runAction(
    "updateTemplateAction",
    async () => {
      const { id, ...rest } = parsed.data
      const variables = templateVariablesFor(parsed.data.context)
      const data = await updateTemplate(agencyId, id, { ...rest, variables })
      revalidatePath("/settings/messages")
      return data
    },
    { mapError: () => STATIC_ERRORS.saveFailed },
  )
}

export async function duplicateTemplateAction(
  input: z.input<typeof templateIdSchema>
): Promise<ActionResult<MessageTemplate>> {
  const parsed = templateIdSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: STATIC_ERRORS.invalidInput }

  // H5: messaging writes require owner/admin.
  let agencyId: string
  try {
    const ctx = await requireAgencyContext(STATIC_ERRORS.forbidden)
    agencyId = ctx.agencyId
  } catch (err) {
    if (err instanceof AgencyRoleError) {
      return { ok: false, error: STATIC_ERRORS.forbidden }
    }
    return { ok: false, error: STATIC_ERRORS.saveFailed }
  }

  return runAction(
    "duplicateTemplateAction",
    async () => {
      const data = await duplicateTemplate(agencyId, parsed.data.templateId)
      revalidatePath("/settings/messages")
      return data
    },
    { mapError: () => STATIC_ERRORS.saveFailed },
  )
}

export async function setTemplateActiveAction(
  input: z.input<typeof toggleSchema>
): Promise<ActionResult<true>> {
  const parsed = toggleSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: STATIC_ERRORS.invalidInput }

  // H5: messaging writes require owner/admin.
  let agencyId: string
  try {
    const ctx = await requireAgencyContext(STATIC_ERRORS.forbidden)
    agencyId = ctx.agencyId
  } catch (err) {
    if (err instanceof AgencyRoleError) {
      return { ok: false, error: STATIC_ERRORS.forbidden }
    }
    return { ok: false, error: STATIC_ERRORS.saveFailed }
  }

  return runAction(
    "setTemplateActiveAction",
    async () => {
      await setTemplateStatus(agencyId, parsed.data.templateId, parsed.data.active)
      revalidatePath("/settings/messages")
      return true as const
    },
    { mapError: () => STATIC_ERRORS.saveFailed },
  )
}

export async function deleteTemplateAction(
  input: z.input<typeof templateIdSchema>
): Promise<ActionResult<true>> {
  const parsed = templateIdSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: STATIC_ERRORS.invalidInput }

  // H5: messaging writes require owner/admin.
  let agencyId: string
  try {
    const ctx = await requireAgencyContext(STATIC_ERRORS.forbidden)
    agencyId = ctx.agencyId
  } catch (err) {
    if (err instanceof AgencyRoleError) {
      return { ok: false, error: STATIC_ERRORS.forbidden }
    }
    return { ok: false, error: STATIC_ERRORS.deleteFailed }
  }

  return runAction(
    "deleteTemplateAction",
    async () => {
      await deleteTemplate(agencyId, parsed.data.templateId)
      revalidatePath("/settings/messages")
      return true as const
    },
    { mapError: () => STATIC_ERRORS.deleteFailed },
  )
}