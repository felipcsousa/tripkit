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

/* ---------- Composer-specific operations (Task 5) ---------- */

export type RenderTemplateResult =
  | { ok: true; body: string }
  | { ok: false; reason: "missing_var" | "invalid_var" | "too_long"; name?: string }

/**
 * Strict-mode template renderer for the editable composer. Unlike
 * `composeWhatsApp` (which uses placeholder mode so drafts can be
 * previewed), this function fails-fast on missing or invalid values:
 * the composer must never pre-fill the textarea with `[placeholder]`
 * text that the user could accidentally send.
 */
export function renderTemplateForContext(
  template: { body: string; variables: TemplateVariable[] },
  values: Record<string, unknown>,
): RenderTemplateResult {
  const rendered = render({
    body: template.body,
    variables: template.variables,
    values,
    channel: "whatsapp",
    missingVarMode: "error",
  })
  if (!rendered.ok) {
    return {
      ok: false,
      reason: rendered.kind,
      name: "name" in rendered ? rendered.name : undefined,
    }
  }
  return { ok: true, body: rendered.body }
}

export type ComposeEditedResult =
  | { ok: true; url: string }
  | {
      ok: false
      reason: "empty_message" | "residual_placeholder" | "too_long" | "invalid_phone"
    }

/**
 * Detects residual `{{placeholder}}` tokens in user-edited text. Mirrors
 * the regex the render engine uses (`/\{\{(\w+)\}\}/g`) so the editor
 * and the renderer agree on what counts as an unresolved variable. The
 * composer never opens WhatsApp while such tokens remain — the spec is
 * explicit: "O compositor nunca habilita a abertura do WhatsApp
 * enquanto houver variável sem valor" / "Bloqueio de placeholders
 * residuais".
 */
const RESIDUAL_PLACEHOLDER_RE = /\{\{(\w+)\}\}/

/**
 * Validates and builds the final wa.me URL from the **edited** message
 * text (not a template). The composer calls this after the user has
 * reviewed / modified the textarea. Validates phone strictness and
 * message length. Order of checks:
 *   1. empty_message — no wa.me URL with an empty body.
 *   2. residual_placeholder — `{{name}}` tokens must be resolved before
 *      send (the renderer's strict mode blocks them too; this catches
 *      text the user typed or pasted manually).
 *   3. too_long — WhatsApp's documented body cap.
 *   4. invalid_phone — strict BR format required by wa.me.
 */
export function composeEditedWhatsApp(input: {
  phone: string
  message: string
}): ComposeEditedResult {
  if (input.message.trim().length === 0) {
    return { ok: false, reason: "empty_message" }
  }
  if (RESIDUAL_PLACEHOLDER_RE.test(input.message)) {
    return { ok: false, reason: "residual_placeholder" }
  }
  if (input.message.length > 4096) {
    return { ok: false, reason: "too_long" }
  }
  const url = buildWhatsAppUrlStrict({
    phone: input.phone,
    message: input.message,
  })
  if (url === null) return { ok: false, reason: "invalid_phone" }
  return { ok: true, url }
}

