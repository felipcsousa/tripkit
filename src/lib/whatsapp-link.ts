export type BuildWhatsAppUrlInput = { phone: string; message: string }

/**
 * Brazil-focused phone normalizer. Used by the messaging compose path;
 * intentionally stricter than `buildWhatsAppUrl` (which is a passthrough
 * digit-formatter). Exists in the canonical WhatsApp helper module so the
 * "BR mobile validation" policy is owned in one place and not duplicated
 * inside the messaging domain.
 *
 *   10 digits → BR landline → prefix "55".
 *   11 digits → BR mobile  → requires 3rd digit "9"; prefix "55".
 *   12–13 digits → already country-coded (BR or intl) → kept untouched.
 *   anything else → null (caller must disable the CTA).
 *
 * Returns the E.164-ish digit string (no "+"), or null.
 */
export function normalizeBrazilianPhone(phone: string): string | null {
  const digits = phone.replace(/\D/g, "")
  if (digits === "") return null
  const len = digits.length
  if (len === 10) return `55${digits}`
  if (len === 11) {
    if (digits[2] !== "9") return null
    return `55${digits}`
  }
  if (len === 12 || len === 13) return digits
  return null
}

function looseNormalize(phone: string): string | null {
  const digits = phone.replace(/\D/g, "")
  if (!digits) return null
  return digits.length <= 11 ? `55${digits}` : digits
}

function composeUrl(normalized: string, message: string): string {
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`
}

/**
 * Canonical WhatsApp wa.me deep-link builder.
 *
 * Loose strategy: strips non-digit characters and normalizes the country
 * code. Brazilian numbers stored without a country code (<= 11 digits)
 * get the `55` prefix prepended; numbers already carrying a country code
 * (e.g. `+55...`, yielding 12+ digits) are forwarded untouched so we
 * never double-prefix.
 *
 * Returns `null` when the phone has no digits so callers can render the
 * CTA conditionally instead of producing a broken `<a href>`. The message
 * is percent-encoded so accented characters and spaces survive transit.
 *
 * Used by 4 production flows: submission rows, the lead-drawer hero,
 * customer-contact-links, and the standalone WhatsApp button. Do not
 * tighten validation here without coordinated coverage on all four.
 */
export function buildWhatsAppUrl(
  args: BuildWhatsAppUrlInput
): string | null {
  const normalized = looseNormalize(args.phone)
  if (normalized === null) return null
  return composeUrl(normalized, args.message)
}

/**
 * Strict variant of `buildWhatsAppUrl`. Validates the phone as a plausible
 * BR landline/mobile (or any 12–13-digit country-coded number) before
 * generating the URL. Use this in flows where the rendered message carries
 * PII and a wrong recipient is a real risk — wa.me is not a validator and
 * will attempt delivery to whatever digits it receives.
 *
 * Returns `null` for malformed input so callers can disable the CTA.
 */
export function buildWhatsAppUrlStrict(
  args: BuildWhatsAppUrlInput
): string | null {
  const normalized = normalizeBrazilianPhone(args.phone)
  if (normalized === null) return null
  return composeUrl(normalized, args.message)
}
