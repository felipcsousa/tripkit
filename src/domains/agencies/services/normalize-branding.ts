import type { Messages, PublicBranding } from "../schemas/branding"

function normalizeMessageField(value: string | null | undefined): string | null {
  if (value == null) return null
  const trimmed = value.trim()
  return trimmed.length === 0 ? null : trimmed
}

function normalizeCopy(copy: Messages | null | undefined): Messages | null {
  if (copy == null) return null
  return {
    success: normalizeMessageField(copy.success),
    closed: normalizeMessageField(copy.closed),
    deadline_passed: normalizeMessageField(copy.deadline_passed),
  }
}

export function normalizePublicBranding(input: PublicBranding): PublicBranding {
  return {
    ...input,
    copy: normalizeCopy(input.copy ?? null),
  }
}
