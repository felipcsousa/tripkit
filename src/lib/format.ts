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
 * Short Portuguese month names (no period, no "de"). Used by the
 * canonical `formatDate` / `formatDateRange` helpers below — `Intl`
 * would give us `de jun.` for pt-BR short months, which reads as
 * noise in chrome. Centralizing the array keeps the dt and range
 * helpers from drifting apart.
 */
const MONTHS_PT_SHORT = [
  "jan", "fev", "mar", "abr", "mai", "jun",
  "jul", "ago", "set", "out", "nov", "dez",
] as const

const dateTimeFormatter = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
})

/**
 * Format a date+time (ISO string or Date) as `dd MMM, HH:mm` in pt-BR
 * (e.g. `25 jun, 16:39`). Returns a localized em-dash for malformed
 * input so an "Invalid Date" string can't leak through to the UI.
 */
export function formatDateTime(d: string | Date): string {
  const date = typeof d === "string" ? new Date(d) : d
  if (!date || Number.isNaN(date.getTime())) return "—"
  const parts = dateTimeFormatter.formatToParts(date)
  const day = parts.find((p) => p.type === "day")?.value ?? ""
  // Intl gives us `jun.` (trailing period) for pt-BR short month. Strip
  // the period so the chrome reads `25 jun, 16:39`, not `25 jun., 16:39`.
  const month = (parts.find((p) => p.type === "month")?.value ?? "").replace(/\.$/, "")
  const hour = parts.find((p) => p.type === "hour")?.value ?? ""
  const minute = parts.find((p) => p.type === "minute")?.value ?? ""
  return `${day} ${month}, ${hour}:${minute}`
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

/**
 * Civil calendar month bounds for `today` in `timeZone` as `YYYY-MM-DD`.
 *
 * Month-end uses a noon-UTC anchor so west-of-UTC zones (e.g. America/Sao_Paulo)
 * do not roll midnight UTC on the last day back into the previous civil day.
 */
export function civilMonthBoundsInTimeZone(
  today: Date,
  timeZone: string = APP_TIME_ZONE,
): { monthStart: string; monthEnd: string } {
  const todayLocal = formatLocalDate(today, timeZone)
  const [year, month] = todayLocal.split("-").map(Number)
  const monthStart = `${year}-${String(month).padStart(2, "0")}-01`
  // `month` is 1..12; Date.UTC month is 0-indexed, day 0 → last day of prior month.
  const monthEnd = formatLocalDate(
    new Date(Date.UTC(year, month, 0, 12)),
    timeZone,
  )
  return { monthStart, monthEnd }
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
 * Cycle 1 — T9: strict calendar-only validation. Accepts the
 * `YYYY-MM-DD` shape and rejects impossible dates like `2026-02-31`
 * by round-tripping through `Date` and comparing the read-back
 * year/month/day to the original.
 *
 * Why round-trip: `new Date("2026-02-31T12:00:00.000Z")` silently
 * rolls to March 3 in JavaScript (JS Date is forgiving about
 * overflow days). The round-trip catches that roll: we read back
 * the UTC year/month/day and assert they match the input.
 *
 * Returns the input string unchanged when valid, `null` when invalid.
 * The caller decides how to surface the error (Zod refinement,
 * form-level error message, etc.). Mirrors `parseLocalISODate`'s
 * "return null for malformed input" contract so the two helpers
 * can be composed without type mismatch surprises.
 */
export function validateStrictISODate(isoDate: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return null
  const parsed = new Date(`${isoDate}T12:00:00.000Z`)
  if (Number.isNaN(parsed.getTime())) return null
  const year = parsed.getUTCFullYear()
  const month = String(parsed.getUTCMonth() + 1).padStart(2, "0")
  const day = String(parsed.getUTCDate()).padStart(2, "0")
  const reconstructed = `${year}-${month}-${day}`
  return reconstructed === isoDate ? isoDate : null
}

/**
 * Add `days` to a Date. Returns a fresh Date (does not mutate input).
 */
export function addDays(d: Date, days: number): Date {
  return new Date(d.getTime() + days * 24 * 60 * 60 * 1000)
}

/**
 * Format an ISO date string (date-only or datetime) as `dd MMM` in
 * pt-BR (e.g. `07 jun`). Year is intentionally dropped — dates
 * inside a trip page or receivables row already live in the current
 * year's context, and the year adds noise. If a year is ever needed,
 * it's a different helper (`formatMonthYear`).
 *
 * Both shapes are run through `parseLocalISODate` so the rendered
 * calendar day cannot drift across timezones, then read back via UTC
 * accessors so the output is deterministic regardless of where the
 * function is called.
 *
 * Returns a localized em-dash for malformed input so a bad value
 * from upstream can never leak an "Invalid Date" string to the UI.
 */
export function formatDate(dateStr: string): string {
  const dateOnly = dateStr.substring(0, 10)
  const parsed = parseLocalISODate(dateOnly)
  if (!parsed) return "—"
  const day = String(parsed.getUTCDate()).padStart(2, "0")
  const month = MONTHS_PT_SHORT[parsed.getUTCMonth()]
  return `${day} ${month}`
}

/**
 * Format a date range compactly. The format branches on year:
 *
 * - Same year: `DD–DD MMM` (e.g. `7–13 jun`). Year is dropped — the
 *   range lives inside the current-trip context.
 * - Different years: `DD MMM – DD MMM YY` (e.g. `28 dez – 3 jan 27`).
 *   Both months and a 2-digit end year are needed to disambiguate
 *   the window.
 *
 * Returns a localized em-dash if either date fails to parse so a
 * bad value from upstream can't leak an "Invalid Date" string to the UI.
 */
export function formatDateRange(start: string, end: string): string {
  const s = parseLocalISODate(start.substring(0, 10))
  const e = parseLocalISODate(end.substring(0, 10))
  if (!s || !e) return "—"
  const sDay = s.getUTCDate()
  const eDay = e.getUTCDate()
  const sMonth = MONTHS_PT_SHORT[s.getUTCMonth()]
  const eMonth = MONTHS_PT_SHORT[e.getUTCMonth()]
  if (s.getUTCFullYear() === e.getUTCFullYear()) {
    return `${sDay}\u2013${eDay} ${eMonth}`
  }
  const eYearShort = String(e.getUTCFullYear()).slice(-2)
  return `${sDay} ${sMonth} \u2013 ${eDay} ${eMonth} ${eYearShort}`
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

/**
 * Build a `tel:` href that respects an already-E.164-prefixed phone.
 *
 * The previous implementation hardcoded the Brazil country code (`+55`)
 * for every number, which double-prefixed international leads and broke
 * the dialer for anyone outside Brazil. Now:
 *   - If the stored phone already starts with `+` and has 11+ digits, it
 *     is treated as E.164 and forwarded untouched.
 *   - Otherwise we default to the Brazil prefix (the product's primary
 *     market) so legacy BR numbers without a country code still dial
 *     correctly.
 */
export function telHref(phone: string): string {
  const digits = phone.replace(/\D/g, "")
  if (phone.trim().startsWith("+") && digits.length >= 11) {
    return `tel:+${digits}`
  }
  return `tel:+55${digits}`
}
