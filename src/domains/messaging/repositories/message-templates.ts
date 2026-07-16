import "server-only"
import { createClient } from "@/integrations/supabase/server"
import type { Database } from "@/integrations/supabase/types"
import { z } from "zod"
import { variableSchema } from "../schemas/variable"
import { messageTemplateInputSchema } from "../schemas/message-template"
import type { MessageTemplate, MessageTemplateContext, TemplateVariable } from "../types"

export type MessageTemplateRow =
  Database["public"]["Tables"]["message_templates"]["Row"]

const variablesArraySchema = z.array(variableSchema)

function toMessageTemplate(row: MessageTemplateRow): MessageTemplate | null {
  const parsed = variablesArraySchema.safeParse(row.variables)
  if (!parsed.success) return null
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    category: row.category,
    channel: row.channel,
    context: row.context,
    body: row.body,
    variables: parsed.data,
    sortOrder: row.sort_order,
    status: row.status,
    isSystem: row.is_system,
  }
}

export async function templateExists(templateId: string): Promise<boolean> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("message_templates")
    .select("id")
    .eq("id", templateId)
    .eq("status", "published")
    .maybeSingle()
  if (error) return false
  return data !== null
}

export async function selectManageableTemplates(
  agencyId: string,
): Promise<MessageTemplate[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("message_templates")
    .select("*")
    .or(`is_system.eq.true,agency_id.eq.${agencyId}`)
    .order("is_system", { ascending: false })
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true })
  if (error) throw error
  return (data ?? [])
    .map(toMessageTemplate)
    .filter((t): t is MessageTemplate => t !== null)
}

export async function selectComposedTemplates(
  agencyId: string,
  context: MessageTemplateContext,
): Promise<MessageTemplate[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("message_templates")
    .select("*")
    .eq("channel", "whatsapp")
    .eq("context", context)
    .eq("status", "published")
    .or(`is_system.eq.true,agency_id.eq.${agencyId}`)
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true })
  if (error) throw error
  return (data ?? [])
    .map(toMessageTemplate)
    .filter((t): t is MessageTemplate => t !== null)
}

export async function insertTemplate(
  agencyId: string,
  input: z.infer<typeof messageTemplateInputSchema> & { variables: TemplateVariable[] },
): Promise<MessageTemplate> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("message_templates")
    .insert({
      agency_id: agencyId,
      is_system: false,
      status: "published",
      name: input.name,
      description: input.description ?? null,
      category: input.category,
      channel: "whatsapp",
      context: input.context,
      body: input.body,
      variables: input.variables,
    })
    .select("*")
    .single()
  if (error) throw error
  const mapped = toMessageTemplate(data)
  if (!mapped) throw new Error("Failed to map inserted template")
  return mapped
}

export async function updateTemplate(
  agencyId: string,
  id: string,
  input: z.infer<typeof messageTemplateInputSchema> & { variables: TemplateVariable[] },
): Promise<MessageTemplate> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("message_templates")
    .update({
      name: input.name,
      description: input.description ?? null,
      category: input.category,
      context: input.context,
      body: input.body,
      variables: input.variables,
    })
    .eq("id", id)
    .eq("agency_id", agencyId)
    .eq("is_system", false)
    .select("*")
    .single()
  if (error) throw error
  const mapped = toMessageTemplate(data)
  if (!mapped) throw new Error("Failed to map updated template")
  return mapped
}

export async function duplicateTemplate(
  agencyId: string,
  sourceId: string,
): Promise<MessageTemplate> {
  const supabase = await createClient()
  const { data: source, error: readError } = await supabase
    .from("message_templates")
    .select("*")
    .eq("id", sourceId)
    .or(`is_system.eq.true,agency_id.eq.${agencyId}`)
    .maybeSingle()
  if (readError) throw readError
  if (!source) throw new Error("Template not found or not visible")

  const { data, error } = await supabase
    .from("message_templates")
    .insert({
      agency_id: agencyId,
      is_system: false,
      status: "published",
      name: `Cópia de ${source.name}`,
      description: source.description,
      category: source.category,
      channel: source.channel,
      context: source.context,
      body: source.body,
      variables: source.variables,
    })
    .select("*")
    .single()
  if (error) throw error
  const mapped = toMessageTemplate(data)
  if (!mapped) throw new Error("Failed to map duplicated template")
  return mapped
}

export async function setTemplateStatus(
  agencyId: string,
  id: string,
  active: boolean,
): Promise<MessageTemplate> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("message_templates")
    .update({ status: active ? "published" : "draft" })
    .eq("id", id)
    .eq("agency_id", agencyId)
    .eq("is_system", false)
    .select("*")
    .single()
  if (error) throw error
  const mapped = toMessageTemplate(data)
  if (!mapped) throw new Error("Failed to map updated template")
  return mapped
}

export async function deleteTemplate(
  agencyId: string,
  id: string,
): Promise<void> {
  const supabase = await createClient()
  const { error } = await supabase
    .from("message_templates")
    .delete()
    .eq("id", id)
    .eq("agency_id", agencyId)
    .eq("is_system", false)
  if (error) throw error
}
