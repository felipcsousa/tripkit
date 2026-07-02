import "server-only"
import { createClient } from "@/integrations/supabase/server"
import type { Database } from "@/integrations/supabase/types"
import { z } from "zod"
import { variableSchema } from "../schemas/variable"
import type { MessageTemplate } from "../types"

export type MessageTemplateRow =
  Database["public"]["Tables"]["message_templates"]["Row"]

const variablesArraySchema = z.array(variableSchema)

/**
 * Converts a DB row to a domain MessageTemplate. Returns `null` when the
 * row's `variables` JSONB is malformed (schema mismatch), so one bad seed
 * or service-role insert cannot abort the entire gallery query.
 */
function toMessageTemplate(row: MessageTemplateRow): MessageTemplate | null {
  const parsed = variablesArraySchema.safeParse(row.variables)
  if (!parsed.success) return null
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    category: row.category,
    channel: row.channel,
    body: row.body,
    variables: parsed.data,
    sortOrder: row.sort_order,
    status: row.status,
    isSystem: row.is_system,
  }
}

/**
 * Returns system-wide published templates for the gallery. RLS already
 * restricts reads to authenticated users + published built-ins; the
 * `is_system` / `status` filters are defense-in-depth and keep the query
 * cheap (matches the partial policy).
 */
export async function selectPublishedTemplates(): Promise<MessageTemplate[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("message_templates")
    .select("*")
    .eq("is_system", true)
    .eq("status", "published")
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true })
  if (error) throw error
  return (data ?? [])
    .map(toMessageTemplate)
    .filter((t): t is MessageTemplate => t !== null)
}

/**
 * Existence check for a published system template. Used by the telemetry
 * path to gate fabricated `templateId` values. Not a security boundary
 * (RLS + the action's auth check are) — purely an anti-skew guard so a
 * compromised client cannot inflate per-template counters.
 */
export async function templateExists(templateId: string): Promise<boolean> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("message_templates")
    .select("id")
    .eq("id", templateId)
    .eq("is_system", true)
    .eq("status", "published")
    .maybeSingle()
  if (error) return false
  return data !== null
}
