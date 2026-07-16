"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import {
  getCurrentAgencyId,
  UnauthenticatedError,
} from "@/domains/_shared/current-agency"
import type { ActionResult } from "@/domains/_shared/action-result"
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

async function runMessagingAction<TInput, TOut>(
  opts: {
    input: TInput
    schema: { safeParse: (i: TInput) => { success: true; data: TInput } | { success: false } }
    errorKey: "loadFailed" | "saveFailed" | "deleteFailed"
    revalidate?: string
    run: (data: TInput, agencyId: string) => Promise<TOut>
  }
): Promise<ActionResult<TOut>> {
  const parsed = opts.schema.safeParse(opts.input)
  if (!parsed.success) return { ok: false, error: STATIC_ERRORS.invalidInput }
  try {
    const agencyId = await currentAgencyIdOrNull()
    if (!agencyId) return { ok: false, error: STATIC_ERRORS.unauthenticated }
    const data = await opts.run(parsed.data, agencyId)
    if (opts.revalidate) revalidatePath(opts.revalidate)
    return { ok: true, data }
  } catch {
    return { ok: false, error: STATIC_ERRORS[opts.errorKey] }
  }
}

export async function logTemplateComposedAction(
  input: z.input<typeof logInputSchema>
): Promise<ActionResult<{ logged: true }>> {
  const parsed = logInputSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, error: STATIC_ERRORS.invalidTelemetry }
  }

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

export async function listManageableTemplatesAction(): Promise<ActionResult<MessageTemplate[]>> {
  try {
    const agencyId = await currentAgencyIdOrNull()
    if (!agencyId) {
      return { ok: false, error: STATIC_ERRORS.unauthenticated }
    }

    const templates = await selectManageableTemplates(agencyId)
    return { ok: true, data: templates }
  } catch {
    return { ok: false, error: STATIC_ERRORS.loadFailed }
  }
}

export async function listTemplatesForContextAction(
  input: z.input<typeof contextInputSchema>
): Promise<ActionResult<MessageTemplate[]>> {
  return runMessagingAction({
    input,
    schema: contextInputSchema,
    errorKey: "loadFailed",
    run: async (data, agencyId) =>
      selectComposedTemplates(agencyId, data.context as MessageTemplateContext),
  })
}

export async function createTemplateAction(
  input: z.input<typeof messageTemplateInputSchema>
): Promise<ActionResult<MessageTemplate>> {
  return runMessagingAction({
    input,
    schema: messageTemplateInputSchema,
    errorKey: "saveFailed",
    revalidate: "/settings/messages",
    run: async (data, agencyId) => {
      const variables = templateVariablesFor(data.context)
      return insertTemplate(agencyId, { ...data, variables })
    },
  })
}

const updateInputSchema = messageTemplateInputSchema.extend({
  id: idSchema,
})

export async function updateTemplateAction(
  input: z.input<typeof updateInputSchema>
): Promise<ActionResult<MessageTemplate>> {
  return runMessagingAction({
    input,
    schema: updateInputSchema,
    errorKey: "saveFailed",
    revalidate: "/settings/messages",
    run: async (data, agencyId) => {
      const { id, ...rest } = data
      const variables = templateVariablesFor(data.context)
      return updateTemplate(agencyId, id, { ...rest, variables })
    },
  })
}

export async function duplicateTemplateAction(
  input: z.input<typeof templateIdSchema>
): Promise<ActionResult<MessageTemplate>> {
  return runMessagingAction({
    input,
    schema: templateIdSchema,
    errorKey: "saveFailed",
    revalidate: "/settings/messages",
    run: async (data, agencyId) =>
      duplicateTemplate(agencyId, data.templateId),
  })
}

export async function setTemplateActiveAction(
  input: z.input<typeof toggleSchema>
): Promise<ActionResult<true>> {
  return runMessagingAction({
    input,
    schema: toggleSchema,
    errorKey: "saveFailed",
    revalidate: "/settings/messages",
    run: async (data, agencyId) => {
      await setTemplateStatus(agencyId, data.templateId, data.active)
      return true as const
    },
  })
}

export async function deleteTemplateAction(
  input: z.input<typeof templateIdSchema>
): Promise<ActionResult<true>> {
  return runMessagingAction({
    input,
    schema: templateIdSchema,
    errorKey: "deleteFailed",
    revalidate: "/settings/messages",
    run: async (data, agencyId) => {
      await deleteTemplate(agencyId, data.templateId)
      return true as const
    },
  })
}