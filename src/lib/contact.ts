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
