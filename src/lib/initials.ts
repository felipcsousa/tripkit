/**
 * Compute a two-letter (or one-letter) initial from a user's full name.
 * Returns undefined when the name is empty/whitespace so callers can
 * substitute a generic fallback ("U") at the render layer.
 *
 * Rules:
 *   "Tripkit Tester"  → "TT"  (first letter of first + last token)
 *   "Madonna"         → "M"   (single token)
 *   "Maria de Fatima" → "MF"  (first + last, ignoring middle)
 *   "  "              → undefined
 *   ""                → undefined
 */
export function computeInitials(fullName: string | null | undefined): string | undefined {
  if (!fullName) return undefined
  const trimmed = fullName.trim()
  if (!trimmed) return undefined
  const parts = trimmed.split(/\s+/)
  if (parts.length === 0) return undefined
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase()
  const first = parts[0].charAt(0)
  const last = parts[parts.length - 1].charAt(0)
  return (first + last).toUpperCase()
}

const AVATAR_COLORS = [
  "bg-amber-100 text-amber-800",
  "bg-rose-100 text-rose-800",
  "bg-emerald-100 text-emerald-800",
  "bg-sky-100 text-sky-800",
  "bg-violet-100 text-violet-800",
  "bg-orange-100 text-orange-800",
] as const

export function avatarColor(fullName: string | null | undefined): string {
  if (!fullName) return AVATAR_COLORS[0]
  let hash = 0
  for (let i = 0; i < fullName.length; i++) {
    hash = fullName.charCodeAt(i) + ((hash << 5) - hash)
  }
  // `>>> 0` coerces the signed 32-bit hash to an unsigned integer so
  // Math.abs(-2147483648) === -2147483648 cannot return undefined from
  // the AVATAR_COLORS lookup.
  return AVATAR_COLORS[(hash >>> 0) % AVATAR_COLORS.length]
}
