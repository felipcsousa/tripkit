/**
 * Canonical WhatsApp wa.me deep-link builder.
 *
 * Strips non-digit characters and normalizes the country code:
 * Brazilian numbers stored without a country code (<= 11 digits — a
 * 10-digit landline or 11-digit mobile) get the `55` prefix prepended.
 * Numbers already carrying a country code (e.g. stored as `+55...`,
 * yielding 12+ digits) are forwarded untouched so we never double-prefix.
 *
 * Returns `null` when the phone has no digits so callers can render the
 * CTA conditionally instead of producing a broken `<a href>`. The message
 * is percent-encoded so accented characters and spaces survive transit.
 */
export function buildWhatsAppUrl(args: {
  phone: string
  message: string
}): string | null {
  const digits = args.phone.replace(/\D/g, "")
  if (!digits) return null
  const normalized = digits.length <= 11 ? `55${digits}` : digits
  return `https://wa.me/${normalized}?text=${encodeURIComponent(args.message)}`
}
