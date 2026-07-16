import type { MessageTemplateContext, TemplateVariable } from "../types"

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

const CONTEXT_VARS: Record<MessageTemplateContext, readonly TemplateVariable[]> = {
  lead: LEAD_VARS,
  cobranca: COBRANCA_VARS,
}

export function templateVariablesFor(
  context: MessageTemplateContext,
): TemplateVariable[] {
  return CONTEXT_VARS[context].map((v) => ({ ...v }))
}

export type ValidateTemplateBodyResult =
  | { ok: true }
  | { ok: false; unknownVariables: string[] }

const TOKEN_RE = /\{\{(\w+)\}\}/g

export function validateTemplateBody(
  context: MessageTemplateContext,
  body: string,
): ValidateTemplateBodyResult {
  const allowed = new Set(CONTEXT_VARS[context].map((v) => v.name))
  const unknown: string[] = []
  const seen = new Set<string>()

  for (const match of body.matchAll(TOKEN_RE)) {
    const name = match[1]
    if (allowed.has(name) || seen.has(name)) continue
    seen.add(name)
    unknown.push(name)
  }

  return unknown.length === 0
    ? { ok: true }
    : { ok: false, unknownVariables: unknown }
}
