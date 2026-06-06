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
