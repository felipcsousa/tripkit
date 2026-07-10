import type { Messages } from "../schemas/branding"

export function defaultSuccessMessage(agencyName: string): string {
  const name = agencyName.trim() || "a agência"
  return `Interesse enviado para ${name}.`
}

export function defaultClosedMessage(): string {
  return "As inscrições para esta viagem foram encerradas."
}

export function defaultDeadlinePassedMessage(): string {
  return "O prazo para manifestar interesse nesta viagem já passou."
}

export type MessageKey = keyof Messages

/**
 * Canonical public/settings message resolver (spec D1).
 * Empty and whitespace-only custom copy fall back to system defaults —
 * same phrase in preview and live traveler UI.
 */
export function resolveMessage(
  copy: Messages | null | undefined,
  key: MessageKey,
  agencyName: string
): string {
  const custom = copy?.[key]
  if (custom && custom.trim().length > 0) return custom
  if (key === "success") return defaultSuccessMessage(agencyName)
  if (key === "closed") return defaultClosedMessage()
  return defaultDeadlinePassedMessage()
}
