/**
 * Build a wa.me deep link with a pre-filled greeting message.
 * Strips formatting from the phone, prepends 55 (BR country code), and URL-encodes the text.
 */
export function whatsappLink(phone: string, name: string): string {
  const digits = phone.replace(/\D/g, "")
  const firstName = name.split(" ")[0] ?? ""
  const text = `Oi ${firstName}, tudo bem?`
  return `https://wa.me/55${digits}?text=${encodeURIComponent(text)}`
}

/**
 * Progressive BR phone mask. The user types digits only; parens/dash/space
 * are inserted on the fly. Accepts 10-digit (landline) and 11-digit (mobile)
 * numbers. Shared between the public interest form and the manual lead
 * drawer (via `FormFieldInput`).
 */
export function formatPhoneBR(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 11)
  if (digits.length === 0) return ""
  if (digits.length <= 2) return `(${digits}`
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`
  if (digits.length <= 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`
}
