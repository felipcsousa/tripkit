# Messaging Domain Glossary

> Living document. Updated inline as terms are resolved.
> See `CONTEXT-MAP.md` at repo root for the index.

## Templates

### Template de mensagem

A reusable text body with named variable placeholders (`{{nome}}`,
`{{viagem}}`, etc.) that the rendering engine resolves against a context's
values at compose time. Stored in the `message_templates` table. Each
template belongs to exactly one `context` (`lead` or `cobranca`), has a
`channel` (currently only `whatsapp`), and carries the `variables` array
the engine uses to substitute placeholders. A template is either
`published` (reachable through the composer) or `draft` (hidden from the
picker).

### Template nativo

A built-in, system-wide template (`is_system = true`) shipped with the
product. Read-only for every agency — cannot be edited, deactivated, or
deleted. An agency can **duplicate** a native template into its own
custom copy and then freely modify the copy. Native templates seed the
library so every agency starts with a non-empty set of templates for
each context.

### Template da agência

A custom template created by an agency (`is_system = false`,
`agency_id` set). Fully owned by that agency: can be created, edited,
activated, deactivated, and deleted. Only the owning agency can see or
manage it; RLS prevents cross-agency access. When duplicated from a
native template, the copy starts as an agency template with the name
prefixed `Cópia de …`.

## Composition

### Contexto de composição

The discriminated union (`MessageComposeContext`) that drives which
templates are listed and which values are available for rendering. Two
variants exist today:

- **`lead`** — values: `nome`, `viagem`. Used when an agent opens the
  composer from a lead/submission.
- **`cobranca`** — values: `nome`, `viagem`, `valor`, `vencimento`.
  Used when an agent opens the composer from a pending or overdue
  installment.

The context determines the variable schema (`templateVariablesFor`),
the template set returned by `selectComposedTemplates`, and the shape
of `values` the render engine receives. Adding a new context means
extending the union, adding its variable list, and seeding compatible
templates.

### Mensagem composta

The final text the agent reviews and optionally edits before opening
WhatsApp. Produced by rendering a selected template against the
context's values (strict mode — unresolved variables block pre-fill),
then presented in an editable textarea. The agent can switch templates,
clear all text ("Começar sem template"), or type freely. The
**edited** text — not the original template body — is what
`composeEditedWhatsApp` validates (length, phone) and encodes into the
final `wa.me` URL. Telemetry logs which template was selected (if any),
not the message content.

## Boundaries

- **Public surface:** `src/domains/messaging/index.ts` — types, schemas,
  pure rendering/composition services, and variable catalog. No
  server-only modules re-exported.
- **Server-only:** `repositories/message-templates.ts` (Supabase access)
  and `actions.ts` (auth-gated server actions). Reached by other domains
  only through `@/domains/messaging/actions`.
- **Cross-domain handoff:** Leads → Messaging (lead context, values from
  the submission/traveler); Payments → Messaging (cobranca context,
  values from the installment and its plan).
