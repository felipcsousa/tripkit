"use server"

import { z } from "zod"
import {
  getCurrentAgencyId,
  UnauthenticatedError,
} from "@/domains/_shared/current-agency"
import type { ActionResult } from "@/domains/_shared/action-result"
import { trackEvent } from "@/lib/telemetry"
import {
  selectPublishedTemplates,
  templateExists,
} from "./repositories/message-templates"
import type { MessageTemplate } from "./types"

const STATIC_ERRORS = {
  unauthenticated: "Você precisa estar logado.",
  loadFailed:
    "Não foi possível carregar os modelos. Tente novamente em alguns instantes.",
  invalidTelemetry:
    "Pedido inválido. Atualize a página e tente novamente.",
} as const

const logInputSchema = z.object({
  // .max() before .regex() per AGENTS §Security (ReDoS); UUIDs are 36 chars.
  templateId: z.string().min(1).max(64),
  // Strict allowlist so spamming with unknown channels can't skew the metric.
  channel: z.enum(["whatsapp", "sms", "push", "email"]),
})

type LogTemplateComposedInput = z.input<typeof logInputSchema>

/**
 * Returns the current agencyId or null when the session is missing /
 * the user has no membership. Surfaces any *other* error to the caller
 * so DB outages are not silently swallowed as "no agency".
 */
async function currentAgencyIdOrNull(): Promise<string | null> {
  try {
    return await getCurrentAgencyId()
  } catch (err) {
    if (err instanceof UnauthenticatedError) return null
    throw err
  }
}

/**
 * Published built-in templates for the picker.
 *
 * Returns `ActionResult<MessageTemplate[]>` so the host can distinguish:
 *   - loading → action not called yet (caller's initial state);
 *   - `ok: true, data: []` → genuinely empty → picker shows empty state;
 *   - `ok: false, error` → unexpected failure (DB / network) → picker
 *     shows a real retryable error instead of hanging on a skeleton.
 *
 * Templates are system-wide (not agency-scoped), so this action does NOT
 * call `getCurrentAgencyId()`. Auth is therefore not enforced here — the
 * repository's RLS + `is_published = true` filter are the only gate.
 * If we ever add per-agency custom templates, the auth call returns.
 */
export async function listTemplatesAction(): Promise<ActionResult<MessageTemplate[]>> {
  try {
    const templates = await selectPublishedTemplates()
    return { ok: true, data: templates }
  } catch {
    return { ok: false, error: STATIC_ERRORS.loadFailed }
  }
}

/**
 * Fire-and-forget telemetry for the WhatsApp compose action. Fired when the
 * user clicks "Abrir no WhatsApp". The compose/preview themselves run pure
 * client-side (fast, no round-trip); this action exists only to emit a
 * server-side `template_composed` event with identifiers only (no PII, no
 * message body) — closing the validation measurement loop.
 *
 * The validation metric is agency-level, so only agencyId + templateId +
 * channel are emitted (no actorId — avoids a second `auth.getClaims()` call).
 *
 * The input is Zod-validated with a strict cap and channel allowlist so a
 * compromised client cannot skew the metric by spamming unknown channels
 * or arbitrarily-long IDs.
 */
export async function logTemplateComposedAction(
  input: z.input<typeof logInputSchema>
): Promise<ActionResult<{ logged: true }>> {
  const parsed = logInputSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, error: STATIC_ERRORS.invalidTelemetry }
  }

  const agencyId = await currentAgencyIdOrNull()
  if (!agencyId) {
    return { ok: false, error: STATIC_ERRORS.unauthenticated }
  }

  // Reject fabricated templateIds so a compromised client cannot skew
  // the per-template metric. Silently drop rather than error out —
  // telemetry is non-critical and the user already committed to the
  // wa.me click by the time this action runs.
  const known = await templateExists(parsed.data.templateId)
  if (!known) return { ok: true, data: { logged: true } }

  trackEvent({
    name: "template_composed",
    payload: {
      templateId: parsed.data.templateId,
      channel: parsed.data.channel,
      agencyId,
    },
  })

  return { ok: true, data: { logged: true } }
}
