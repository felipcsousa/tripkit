import { buildWhatsAppUrl } from "@/lib/whatsapp-link"
import type { CustomerView } from "@/domains/travelers"

/**
 * `mailto:` URL for the customer's email. Safe to set as an <a href> on
 * any surface that wants an email CTA.
 *
 * The address is validated by the Zod schema at ingest, so `@` and `.`
 * are used directly per RFC 6068. We percent-encode only the characters
 * that could break out of the addr portion: CR/LF (header injection)
 * and `?` (would start the mailto query section prematurely).
 */
export function buildMailHref(customer: CustomerView): string {
  const safe = customer.email.replace(/[<>\r\n?]/g, (ch) => encodeURIComponent(ch))
  return `mailto:${safe}`
}

/**
 * `tel:` URL with whitespace stripped (browsers tolerate embedded
 * whitespace, but stripping keeps hrefs deterministic for testing and
 * Open Graph). Returns null when phone is missing so callers can render
 * the CTA conditionally instead of producing a broken `<a href="tel:">`.
 */
export function buildTelHref(customer: CustomerView): string | null {
  if (!customer.phone) return null
  return `tel:${customer.phone.replace(/\s/g, "")}`
}

/**
 * wa.me URL with a localized first-name greeting. Delegates country-code
 * normalization to the canonical `buildWhatsAppUrl` helper so phone
 * handling is identical across every WhatsApp CTA in the app. Returns
 * null when phone has no digits — e.g. legacy rows with a non-numeric
 * placeholder.
 */
export function buildWhatsAppHref(customer: CustomerView): string | null {
  const firstName = customer.fullName.split(" ")[0] ?? customer.fullName
  return buildWhatsAppUrl({
    phone: customer.phone ?? "",
    message: `Olá ${firstName}, aqui é da agência.`,
  })
}