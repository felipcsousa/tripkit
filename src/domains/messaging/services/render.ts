import type {
  Channel,
  RenderFailure,
  RenderInput,
  RenderResult,
  TemplateVariable,
} from "../types"

/** Default body length cap in UTF-16 code units. Matches WhatsApp's documented limit. */
const DEFAULT_BODY_LIMIT = 4096

type CoerceResult = { ok: true; text: string } | { ok: false }

/**
 * Coerces a raw value to its rendered string according to the declared
 * variable type. SECURITY CONTRACT: values are never re-parsed as
 * templates (no recursion over `{{...}}`); String() is the only expansion.
 */
function coerceValue(variable: TemplateVariable, raw: unknown): CoerceResult {
  switch (variable.type) {
    case "string":
      return { ok: true, text: String(raw) }
    case "number": {
      if (typeof raw === "string" && raw.trim() === "") return { ok: false }
      const n = typeof raw === "number" ? raw : Number(raw)
      if (!Number.isFinite(n)) return { ok: false }
      return { ok: true, text: String(n) }
    }
    case "boolean": {
      if (typeof raw === "boolean") return { ok: true, text: String(raw) }
      if (raw === "true" || raw === "false") return { ok: true, text: raw }
      return { ok: false }
    }
    case "enum": {
      const opts = variable.options ?? []
      if (!opts.includes(String(raw))) return { ok: false }
      return { ok: true, text: String(raw) }
    }
    case "list": {
      if (!Array.isArray(raw)) return { ok: false }
      return { ok: true, text: raw.map(String).join(", ") }
    }
    case "date": {
      // Normalize to a single canonical form (ISO 8601 UTC) so the same
      // logical date renders the same string regardless of input shape
      // (Date instance vs ISO string). Strings that are not parseable
      // are rejected; valid strings are re-rendered from the Date so
      // the output is always ISO 8601.
      const d = raw instanceof Date ? raw : new Date(String(raw))
      if (Number.isNaN(d.getTime())) return { ok: false }
      return { ok: true, text: d.toISOString() }
    }
    default: {
      // Exhaustiveness guard: adding a new VarType without handling it
      // here fails compilation (variable.type is no longer `never`).
      const _exhaustive: never = variable.type
      void _exhaustive
      return { ok: false }
    }
  }
}

function substitute(
  text: string,
  varByName: Map<string, TemplateVariable>,
  values: Record<string, unknown>,
  mode: "error" | "placeholder"
): { text: string; error: RenderFailure | null } {
  const reportErrors = mode === "error"
  let firstError: RenderFailure | null = null
  const out = text.replace(/\{\{(\w+)\}\}/g, (match, name: string) => {
    const variable = varByName.get(name)
    if (!variable) return match
    const value = values[name]
    const placeholder = `[${name}]`
    if (value == null) {
      if (reportErrors && firstError === null) {
        firstError = { ok: false, kind: "missing_var", name }
      }
      return mode === "placeholder" ? placeholder : match
    }
    const coerced = coerceValue(variable, value)
    if (!coerced.ok) {
      if (reportErrors && firstError === null) {
        firstError = { ok: false, kind: "invalid_var", name, expected: variable.type }
      }
      return mode === "placeholder" ? placeholder : match
    }
    return coerced.text
  })
  return { text: out, error: firstError }
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
}

/**
 * Per-channel sanitization contract. WhatsApp/SMS/push are plain text;
 * email is HTML-escaped to prevent stored XSS when a custom template
 * injects markup through a variable value. (Spec §1 "Sanitização por canal".)
 */
function sanitizeChannel(text: string, channel: Channel): string {
  return channel === "email" ? escapeHtml(text) : text
}

export function render(input: RenderInput): RenderResult {
  const mode = input.missingVarMode ?? "error"
  const varByName = new Map(input.variables.map((v) => [v.name, v]))

  const bodySub = substitute(input.body, varByName, input.values, mode)
  if (bodySub.error) return bodySub.error

  let subjectText: string | null = null
  if (input.subject !== undefined) {
    const subjectSub = substitute(input.subject, varByName, input.values, mode)
    if (subjectSub.error) return subjectSub.error
    subjectText = sanitizeChannel(subjectSub.text, input.channel)
  }

  const body = sanitizeChannel(bodySub.text, input.channel)
  const limit = input.limit ?? DEFAULT_BODY_LIMIT
  if (body.length > limit) {
    return { ok: false, kind: "too_long", limit, actual: body.length }
  }

  return { ok: true, subject: subjectText, body }
}
