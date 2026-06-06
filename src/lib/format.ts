/**
 * Cross-cutting formatting utilities (pt-BR).
 *
 * Kept dependency-free so it can be imported by both client and server
 * code, including the dashboard components that previously imported
 * from `@/lib/mock-data`.
 */

const ptBRL = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
})

/** Format a BRL amount (in REAIS, not cents) as a localized currency string. */
export function formatCurrency(value: number): string {
  return ptBRL.format(value)
}

/** Format an ISO date string (YYYY-MM-DD) as `dd MMM yyyy` in pt-BR. */
export function formatDate(dateStr: string): string {
  return new Date(dateStr + "T00:00:00").toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "short",
  })
}

/**
 * Format a date range compactly. Example: `2026-10-18` → `2026-10-21`
 * renders as `18-21 out 2026`.
 */
export function formatDateRange(start: string, end: string): string {
  const s = new Date(start + "T00:00:00")
  const e = new Date(end + "T00:00:00")
  const months = [
    "jan", "fev", "mar", "abr", "mai", "jun",
    "jul", "ago", "set", "out", "nov", "dez",
  ]
  return `${s.getDate()}\u2013${e.getDate()} ${months[e.getMonth()]} ${e.getFullYear()}`
}
