import type { MessageTemplateContext, TemplateVariable } from "../types"

/**
 * Single source of truth for the `{{name}}` placeholder syntax used by
 * the template engine, the editor's residual-placeholder detector, and
 * the save-time body validator. Schemas layer — owned by the validation
 * boundary, not by services.
 */
const LEAD_VARS: readonly TemplateVariable[] = [
  { name: "nome", type: "string" },
  { name: "viagem", type: "string" },
]

const COBRANCA_VARS: readonly TemplateVariable[] = [
  { name: "nome", type: "string" },
  { name: "viagem", type: "string" },
  { name: "valor", type: "string" },
  { name: "vencimento", type: "string" },
]

/**
 * Variable catalog per context. Mirrored by `templateVariablesFor` in
 * `services/template-context.ts`, which copies the entry so callers
 * cannot mutate the canonical list.
 */
export const CONTEXT_VARS: Record<MessageTemplateContext, readonly TemplateVariable[]> = {
  lead: LEAD_VARS,
  cobranca: COBRANCA_VARS,
}

/**
 * Global form for iteration (`matchAll`, `replace`). Use when you need
 * every placeholder in the string, in order.
 */
export const PLACEHOLDER_RE = /\{\{(\w+)\}\}/g

/**
 * Existence check. Uses a fresh non-global regex so callers never have
 * to think about `lastIndex` state between successive `.test()` calls.
 */
export function hasPlaceholder(text: string): boolean {
  return /\{\{(\w+)\}\}/.test(text)
}

export type ValidateTemplateBodyResult =
  | { ok: true }
  | { ok: false; unknownVariables: string[] }

/**
 * Save-time validator for template bodies. Walks every `{{name}}` token
 * and reports any that are not declared for the chosen context. Deduplicates
 * and preserves first-appearance order so the error message stays stable.
 */
export function validateTemplateBody(
  context: MessageTemplateContext,
  body: string,
): ValidateTemplateBodyResult {
  const allowed = new Set(CONTEXT_VARS[context].map((v) => v.name))
  const unknown: string[] = []
  const seen = new Set<string>()

  for (const match of body.matchAll(PLACEHOLDER_RE)) {
    const name = match[1]
    if (allowed.has(name) || seen.has(name)) continue
    seen.add(name)
    unknown.push(name)
  }

  return unknown.length === 0
    ? { ok: true }
    : { ok: false, unknownVariables: unknown }
}