export type Channel = "whatsapp" | "sms" | "push" | "email"
export type VarType = "string" | "number" | "date" | "boolean" | "enum" | "list"

export type MessageTemplateContext = "lead" | "cobranca"

/**
 * Human-readable labels for each `MessageTemplateContext`. Single source of
 * truth shared by every UI surface (template library list rows, editor
 * `<select>` options, etc.) so labels stay consistent across screens.
 */
export const CONTEXT_LABELS: Record<MessageTemplateContext, string> = {
  lead: "Captação",
  cobranca: "Cobrança",
}

export type MessageComposeContext =
  | {
      context: "lead"
      phone: string
      values: { nome: string; viagem: string }
    }
  | {
      context: "cobranca"
      phone: string
      values: {
        /**
         * `cobranca` allows `nome` and `viagem` to be `undefined` so the
         * strict renderer (`renderTemplateForContext` with
         * `missingVarMode: "error"`) emits `missing_var` and the
         * composer blocks the CTA. Inventing a textual fallback here
         * would let a "Viajante não identificado" literal reach the
         * recipient. The `lead` variant stays strict because the lead
         * drawer hero already disables the CTA when either value is
         * missing — the `cobranca` surface (a per-row trigger in a
         * table/card) cannot intercept the click before forwarding the
         * context, so it relies on the composer to enforce the rule.
         */
        nome: string | undefined
        viagem: string | undefined
        valor: string
        vencimento: string
      }
    }

export interface TemplateVariable {
  name: string
  type: VarType
  options?: string[]
}

export interface RenderInput {
  body: string
  variables: TemplateVariable[]
  values: Record<string, unknown>
  channel: Channel
  /**
   * Optional subject line (email channel only). Subject substitutions
   * honor the same `missingVarMode` as the body.
   */
  subject?: string
  /**
   * How the engine handles an unknown / null / non-coercible variable:
   *   - `"error"`     (default) — fail-fast with a `RenderFailure`.
   *   - `"placeholder"`        — emit `[name]` and continue rendering.
   * The compose layer always uses `"placeholder"` so a draft can be
   * previewed and sent even with incomplete values.
   */
  missingVarMode?: "error" | "placeholder"
  /**
   * Maximum body length in UTF-16 code units (i.e. `string.length`, not
   * bytes). Defaults to 4096 — WhatsApp's documented template body cap.
   * Mismatch with bytes is acceptable: the URL builder percent-encodes
   * to a string no longer than 4× this length, well under any practical
   * URL limit.
   */
  limit?: number
}

export type RenderSuccess = { ok: true; subject: string | null; body: string }
export type RenderFailure =
  | { ok: false; kind: "missing_var"; name: string }
  | { ok: false; kind: "too_long"; limit: number; actual: number }
  | { ok: false; kind: "invalid_var"; name: string; expected: VarType }
export type RenderResult = RenderSuccess | RenderFailure

export type MessageTemplateStatus = "draft" | "published"

export interface MessageTemplate {
  id: string
  name: string
  description: string | null
  category: string
  channel: Channel
  context: MessageTemplateContext
  body: string
  variables: TemplateVariable[]
  sortOrder: number
  /**
   * Lifecycle status of the row. Only `published` rows are reachable
   * through the picker; `draft` is reserved for future per-agency
   * templates (subsystem B) and for editor preview.
   */
  status: MessageTemplateStatus
  /**
   * `true` for system-wide built-in templates (read-only by every
   * agency). `false` is reserved for future per-agency custom
   * templates. The repository and RLS predicate branch on this.
   */
  isSystem: boolean
}
