export type ReceivablesPeriod = "next30" | "month" | "all"

export const RECEIVABLES_PERIODS: ReceivablesPeriod[] = ["next30", "month", "all"]

export const RECEIVABLES_PERIOD_LABELS: Record<ReceivablesPeriod, string> = {
  next30: "Próximos 30 dias",
  month: "Mês atual",
  all: "Todos",
}

/**
 * Date bounds for a receivables period preset. Returns `Date`s in UTC so the
 * caller can format them consistently for the repository's `dateFrom`/`dateTo`
 * (date-only `YYYY-MM-DD`) filters.
 *
 * - `next30` — today → today + 30 days (action-oriented default).
 * - `month`  — first → last day of the current month.
 * - `all`    — no bounds (undefined).
 */
export function receivablesPeriodRange(
  period: ReceivablesPeriod,
  today: Date = new Date()
): { dateFrom?: Date; dateTo?: Date } {
  if (period === "all") return {}

  const year = today.getUTCFullYear()
  const month = today.getUTCMonth()

  if (period === "month") {
    const dateFrom = new Date(Date.UTC(year, month, 1))
    const dateTo = new Date(Date.UTC(year, month + 1, 0))
    return { dateFrom, dateTo }
  }

  // next30
  const dateFrom = new Date(Date.UTC(year, month, today.getUTCDate()))
  const dateTo = new Date(dateFrom.getTime() + 30 * 24 * 60 * 60 * 1000)
  return { dateFrom, dateTo }
}
