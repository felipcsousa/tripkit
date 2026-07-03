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

/**
 * Format a BRL amount expressed in REAIS (decimal currency, e.g.
 * `1234.56`) as a localized currency string (`R$ 1.234,56`).
 *
 * For the much more common case of formatting an integer-cents value
 * stored in the database, prefer `formatBRLFromCents` — it removes the
 * `/ 100` footgun that bit the dogfood session (bug #8: "2300" cents
 * displayed as R$ 23,00).
 *
 * @deprecated Prefer `formatBRLFromCents` when the input is cents.
 */
export function formatBRLFromReais(value: number): string {
  return ptBRL.format(value)
}

/**
 * Format an integer-cents BRL value as a localized currency string.
 * This is the canonical display helper for any monetary value that
 * comes from the database — every `*_cents` column and every
 * installment/quote/closed value uses cents.
 */
export function formatBRLFromCents(cents: number): string {
  return ptBRL.format(cents / 100)
}

/**
 * Split a cents value into a whole-reais display value and the trailing
 * `,cc` suffix, so the hero metric can render the decimals muted.
 *
 * Example: `48000000` → `{ value: "R$ 480.000", suffix: ",00" }`
 *
 * Uses manual integer/decimal split (not Intl currency format) so output
 * is stable in jsdom and other environments without full ICU data.
 */
export function formatBRLFromCentsParts(cents: number): { value: string; suffix: string } {
  const reais = cents / 100
  const integerPart = Math.floor(reais)
  const decimals = Math.round((reais - integerPart) * 100)
  return {
    value: `R$ ${integerPart.toLocaleString("pt-BR")}`,
    suffix: `,${String(decimals).padStart(2, "0")}`,
  }
}

/**
 * Compact currency for bar charts and inline labels: `R$ 800k` / `R$ 0`.
 * Rounds to the nearest thousand reais when ≥ R$ 1.000.
 */
export function formatBRLCompact(cents: number): string {
  const reais = cents / 100
  if (reais <= 0) return "R$ 0"
  if (reais >= 1000) return `R$ ${Math.round(reais / 1000)}k`
  return `R$ ${Math.round(reais)}`
}

/**
 * Backwards-compatible alias for `formatBRLFromReais`. Existing call
 * sites continue to work; new code should call the explicit
 * `formatBRLFromCents` / `formatBRLFromReais` variant.
 *
 * @deprecated Use `formatBRLFromCents` (cents) or `formatBRLFromReais` (reais).
 */
export const formatCurrency = formatBRLFromReais

const dateTimeFormatter = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
})

/** Format a date+time (ISO string or Date) in pt-BR `dd de MMM., HH:mm`. */
export function formatDateTime(d: string | Date): string {
  const date = typeof d === "string" ? new Date(d) : d
  return dateTimeFormatter.format(date)
}

const monthYearFormatter = new Intl.DateTimeFormat("pt-BR", {
  month: "long",
  year: "numeric",
})

/** Format a Date as pt-BR `month year` (long month, e.g. `outubro 2026`). */
export function formatMonthYear(d: Date): string {
  return monthYearFormatter.format(d)
}

/**
 * Default timezone used for month-boundary math (receivables KPIs, month
 * filters). Centralized so all "current month" calculations agree even when
 * the server's UTC clock and the user's local clock disagree.
 */
export const APP_TIME_ZONE = "America/Sao_Paulo"

const localDateFormatterCache = new Map<string, Intl.DateTimeFormat>()

/** Format a Date as a `YYYY-MM-DD` string in the given timezone (default APP_TIME_ZONE). */
export function formatLocalDate(
  d: Date,
  timeZone: string = APP_TIME_ZONE
): string {
  let fmt = localDateFormatterCache.get(timeZone)
  if (!fmt) {
    fmt = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    })
    localDateFormatterCache.set(timeZone, fmt)
  }
  return fmt.format(d)
}

/** Returns true if the given ISO date (YYYY-MM-DD) falls in the same YYYY-MM as the reference, in APP_TIME_ZONE. */
export function isSameMonthAs(
  isoDate: string,
  reference: Date
): boolean {
  if (typeof isoDate !== "string" || isoDate.length < 7) return false
  const refKey = formatLocalDate(reference).slice(0, 7)
  return isoDate.slice(0, 7) === refKey
}

/** Returns true if a date+time ISO string falls in the same YYYY-MM as the reference, in APP_TIME_ZONE. */
export function isSameMonthAsInstant(
  isoInstant: string,
  reference: Date
): boolean {
  const d = new Date(isoInstant)
  if (Number.isNaN(d.getTime())) return false
  return isSameMonthAs(formatLocalDate(d), reference)
}

const dateFormatter = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "short",
})

/**
 * Parse a `YYYY-MM-DD` string as a `Date` anchored at noon UTC. The
 * noon-UTC anchor is the safe choice across timezones: `00:00:00Z`
 * will roll back into the previous local day for anyone west of UTC
 * and forward into the next for anyone east, which surfaces as
 * off-by-one bugs the first time a São Paulo user selects "amanhã"
 * at 22:00 local. Noon UTC is past every timezone's midnight reset
 * window for the same calendar day.
 *
 * Returns `null` for mismatched-shape inputs (e.g. "15/07/2026") so
 * downstream code can render a localized placeholder instead of an
 * "Invalid Date" string slipping through to the user.
 */
export function parseLocalISODate(isoDate: string): Date | null {
  const isoMatch = /^\d{4}-\d{2}-\d{2}$/.test(isoDate)
  if (!isoMatch) return null
  return new Date(`${isoDate}T12:00:00.000Z`)
}

/**
 * Format an ISO date string (date-only or datetime) as `dd MMM yyyy`
 * in pt-BR. Both shapes are run through `parseLocalISODate` so the
 * rendered calendar day cannot drift across timezones — São Paulo
 * users see the same day a UTC-stored value originated on, instead of
 * yesterday or tomorrow at the day boundary. For ISO datetimes we
 * also drop the time portion; rendering an exact wall-clock time is
 * `formatDateTime`'s job, not this one's.
 *
 * Returns a localized em-dash for malformed input so a bad value
 * from upstream can never leak an "Invalid Date" string to the UI.
 */
export function formatDate(dateStr: string): string {
  const dateOnly = dateStr.substring(0, 10)
  const parsed = parseLocalISODate(dateOnly)
  return parsed ? dateFormatter.format(parsed) : "—"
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

const rtFormatter = new Intl.RelativeTimeFormat("pt-BR", { numeric: "auto" })

const RT_UNITS: Array<{ unit: Intl.RelativeTimeFormatUnit; seconds: number }> = [
  { unit: "year", seconds: 60 * 60 * 24 * 365 },
  { unit: "month", seconds: 60 * 60 * 24 * 30 },
  { unit: "week", seconds: 60 * 60 * 24 * 7 },
  { unit: "day", seconds: 60 * 60 * 24 },
  { unit: "hour", seconds: 60 * 60 },
  { unit: "minute", seconds: 60 },
]

/** Format an ISO timestamp as a Portuguese relative time (e.g. "há 2 dias"). */
export function formatRelativeTime(iso: string): string {
  const diffMs = new Date(iso).getTime() - Date.now()
  const diffSec = Math.round(diffMs / 1000)
  const absSec = Math.abs(diffSec)
  for (const { unit, seconds } of RT_UNITS) {
    if (absSec >= seconds || unit === "minute") {
      return rtFormatter.format(Math.round(diffSec / seconds), unit)
    }
  }
  return rtFormatter.format(diffSec, "second")
}

/** Format a BR phone (digits only or already formatted) as `(XX) XXXXX-XXXX` or `(XX) XXXX-XXXX`. */
export function formatPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "")
  if (digits.length === 11) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`
  }
  if (digits.length === 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`
  }
  return phone
}
