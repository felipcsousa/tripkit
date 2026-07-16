/**
 * Messaging domain — client-safe public surface.
 *
 * Pure rendering engine + variable schema. No server-only modules, no
 * Supabase clients, no server actions: those live in `repositories/` /
 * `actions.ts` and are never re-exported here.
 *
 * Phone normalization is intentionally NOT re-exported here. The strict
 * BR policy lives in the canonical WhatsApp link helper (`@/lib/whatsapp-
 * link`) so it can be reused without scattering the rule across domains.
 */
export type {
  Channel,
  VarType,
  TemplateVariable,
  MessageTemplate,
  MessageTemplateStatus,
  MessageTemplateContext,
  MessageComposeContext,
  RenderInput,
  RenderResult,
  RenderSuccess,
  RenderFailure,
} from "./types"
export { CONTEXT_LABELS } from "./types"
export { render } from "./services/render"
export {
  composeWhatsApp,
  type ComposeWhatsAppInput,
  type ComposeWhatsAppResult,
  renderTemplateForContext,
  type RenderTemplateResult,
  composeEditedWhatsApp,
  type ComposeEditedResult,
} from "./services/compose"
export {
  groupTemplatesByCategory,
  type TemplateGroup,
} from "./services/group-templates"
export { variableSchema, type VariableInput } from "./schemas/variable"
export {
  messageTemplateInputSchema,
  type MessageTemplateInput,
} from "./schemas/message-template"
export {
  templateVariablesFor,
  validateTemplateBody,
  type ValidateTemplateBodyResult,
} from "./services/template-context"
/**
 * Placeholder regex — single source of truth for the `{{name}}` syntax.
 * Re-exported here so client UI (e.g. the composer footer) can extract
 * residual placeholder names from the user's edited text without
 * reaching into domain internals.
 */
export { PLACEHOLDER_RE } from "./schemas/template-context"
