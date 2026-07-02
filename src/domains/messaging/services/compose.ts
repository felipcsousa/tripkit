import {
  buildWhatsAppUrlStrict,
} from "@/lib/whatsapp-link"
import type { TemplateVariable } from "../types"
import { render } from "./render"

export interface ComposeWhatsAppInput {
  template: { body: string; variables: TemplateVariable[] }
  values: Record<string, unknown>
  phone: string
}

export type ComposeWhatsAppResult =
  | { ok: true; url: string; body: string }
  | { ok: false; reason: "missing_var" | "too_long" | "invalid_var" | "invalid_phone" }

/**
 * Pure seam between the render engine and the canonical WhatsApp deep-link
 * builder. Renders the template (placeholder mode — missing vars do not
 * block), then asks the canonical WhatsApp link helper for a validated URL.
 * The strict variant rejects malformed BR numbers (wa.me is not a validator
 * and the rendered body can carry PII), so callers get null instead of a
 * URL that delivers to the wrong recipient. The rendered `body` is returned
 * alongside the URL so callers can show a preview that is identical to the
 * sent text BY CONSTRUCTION (single render pass), not by coincidence.
 */
export function composeWhatsApp(input: ComposeWhatsAppInput): ComposeWhatsAppResult {
  const rendered = render({
    body: input.template.body,
    variables: input.template.variables,
    values: input.values,
    channel: "whatsapp",
    missingVarMode: "placeholder",
  })
  if (!rendered.ok) {
    return { ok: false, reason: rendered.kind }
  }

  const url = buildWhatsAppUrlStrict({ phone: input.phone, message: rendered.body })
  if (url === null) return { ok: false, reason: "invalid_phone" }

  return { ok: true, url, body: rendered.body }
}

