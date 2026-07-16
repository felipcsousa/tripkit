import type { Metadata } from "next"
import { z } from "zod"
import { PageHeader } from "@/components/layouts/page-header"
import { getCurrentAgencyId } from "@/domains/_shared/current-agency"
import {
  selectInstallmentsForAgency,
  selectOverdueTotalsForAgency,
  selectPaidInstallmentsForAgencyInMonth,
} from "@/domains/payments/repositories/payment-installments"
import { selectWonSubmissionsWithoutActivePlan } from "@/domains/payments/repositories/payment-plans"
import { getTravelerDisplayName } from "@/domains/travelers/server"
import { computeKpis } from "@/domains/payments/services/payments"
import type { ReceivableView } from "@/domains/payments/types"
import {
  RECEIVABLES_PERIOD_LABELS,
  RECEIVABLES_PERIODS,
  receivablesPeriodRange,
  type ReceivablesPeriod,
} from "@/domains/payments"
import {
  civilMonthBoundsInTimeZone,
  formatBRLFromCents,
  formatBRLFromCentsParts,
} from "@/lib/format"
import {
  ReceivablesHero,
  buildReceivablesHeroLabel,
} from "./_components/receivables-hero"
import {
  buildReceivablesHeroContext,
  buildReceivablesOverdueSub,
  sumPendingCents,
} from "./_components/receivables-hero-copy"
import { ReceivablesList } from "./_components/receivables-list"
import { ReceivablesEmpty } from "./_components/receivables-empty"
import { hasReceivablesWork } from "./_components/receivables-work-state"
import { TravelerFilterChip } from "./_components/traveler-filter-chip"

export const metadata: Metadata = {
  title: "Recebíveis · TripKit",
}

const monthNameFormatter = new Intl.DateTimeFormat("pt-BR", { month: "long" })

// UUID-shaped `?traveler=<id>`. Anything else (missing, multiple
// segments, non-UUID, non-string) → null → no traveler filter
// applied. Defense-in-depth on top of RLS — the page still queries
// with `payment_plans.agency_id`, so a forged id can't escape the
// agency boundary even if it's well-formed.
const travelerIdSchema = z.string().max(36).uuid()

function mergeById(rows: ReceivableView[]): ReceivableView[] {
  const map = new Map<string, ReceivableView>()
  for (const r of rows) map.set(r.id, r)
  return [...map.values()]
}

function sortCollection(rows: ReceivableView[]): ReceivableView[] {
  // Overdue first, then due_date ASC within each rank.
  return [...rows].sort((a, b) => {
    const rank = (s: ReceivableView["effective_status"]) =>
      s === "overdue" ? 0 : 1
    const d = rank(a.effective_status) - rank(b.effective_status)
    if (d !== 0) return d
    return a.due_date.localeCompare(b.due_date)
  })
}

function resolvePeriod(value: string | string[] | undefined): ReceivablesPeriod {
  if (typeof value !== "string") return "month"
  return RECEIVABLES_PERIODS.includes(value as ReceivablesPeriod)
    ? (value as ReceivablesPeriod)
    : "month"
}

/**
 * Coerce `?traveler` into a UUID string or null. Arrays use the
 * first segment so a tampered repeated param can't widen the
 * surface. Missing/non-string/non-UUID → null → filter disabled.
 */
function resolveTravelerId(
  raw: string | string[] | undefined
): string | null {
  const value = Array.isArray(raw) ? raw[0] : raw
  if (typeof value !== "string") return null
  const parsed = travelerIdSchema.safeParse(value)
  return parsed.success ? parsed.data : null
}

/**
 * Sum overdue amountCents and count from a list of overdue rows.
 * Used as the hero source when a traveler filter is active (the
 * agency-wide RPC `overdue_installment_totals` does not accept a
 * traveler_id parameter, so the page derives from the filtered rows
 * themselves to keep the hero honest about the active scope).
 */
function overdueTotalsFromRows(rows: ReceivableView[]): {
  count: number
  amountCents: number
} {
  let count = 0
  let amountCents = 0
  for (const r of rows) {
    if (r.effective_status === "overdue") {
      count += 1
      amountCents += r.amount_cents
    }
  }
  return { count, amountCents }
}

function toIsoDate(value: Date | undefined): string | undefined {
  return value?.toISOString().slice(0, 10)
}

function travelerClearHref(period: ReceivablesPeriod): string {
  // Always emit the active period on the clear href so the operator
  // never loses their date scope on the way out. `month` is the URL
  // default, but emitting it explicitly costs nothing and prevents
  // the "I clicked Limpar and my period disappeared" support ticket
  // reproduced in dogfood 2026-07-16 check 4.
  return `/receivables?period=${period}`
}

export default async function ReceivablesPage({
  searchParams,
}: {
  searchParams: Promise<{
    period?: string | string[]
    traveler?: string | string[]
  }>
}) {
  const { period: rawPeriod, traveler: rawTraveler } = await searchParams
  const period = resolvePeriod(rawPeriod)
  const travelerId = resolveTravelerId(rawTraveler)
  const agencyId = await getCurrentAgencyId()
  if (!agencyId) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Recebíveis"
          description="Nenhuma agência ativa para esta conta."
          editorial
          hidePrimaryAction
        />
      </div>
    )
  }

  const today = new Date()
  const { monthStart, monthEnd } = civilMonthBoundsInTimeZone(today)
  const periodRange = receivablesPeriodRange(period, today)

  // Bound the overdue list when the agency scope is the whole
  // tenant; under an active traveler filter we drop the limit so the
  // hero (which sums from these rows) reflects every overdue for
  // that person, not the first 50.
  const travelerFilter = travelerId ? { travelerId } : {}
  const overdueListArgs = travelerId
    ? { status: "overdue" as const, ...travelerFilter }
    : { status: "overdue" as const, limit: 50 }

  // Promise.all order matches destructuring below. The chip name
  // lookup shares the parallel batch with the installment reads —
  // it has no data dependency on them, so we kick it off at the
  // same time rather than serializing one round-trip ahead.
  const [
    overdue,
    overdueTotalsRpc,
    pendingPeriod,
    paidMonth,
    pendingWonLeads,
    travelerName,
  ] = await Promise.all([
    selectInstallmentsForAgency(agencyId, overdueListArgs),
    // Skip the agency-wide RPC when filtered — it doesn't support
    // traveler scope. We compute the hero values from `overdue`.
    travelerId
      ? Promise.resolve({ count: 0, amountCents: 0 })
      : selectOverdueTotalsForAgency(agencyId),
    selectInstallmentsForAgency(agencyId, {
      status: "pending",
      dateFrom: toIsoDate(periodRange.dateFrom),
      dateTo: toIsoDate(periodRange.dateTo),
      ...travelerFilter,
    }),
    selectPaidInstallmentsForAgencyInMonth(agencyId, {
      monthStart,
      monthEnd,
      ...travelerFilter,
    }),
    // This agency-wide query is capped. Customer 360 owns exact
    // won-without-plan routing while a traveler filter is active.
    travelerId
      ? Promise.resolve([])
      : selectWonSubmissionsWithoutActivePlan(agencyId),
    travelerId
      ? getTravelerDisplayName(agencyId, travelerId)
      : Promise.resolve(null),
  ])

  // Derive overdue totals from the filtered rows when a traveler
  // filter is active; the global RPC is unfiltered.
  const overdueTotals = travelerId
    ? overdueTotalsFromRows(overdue)
    : overdueTotalsRpc

  const collection = sortCollection(mergeById([...overdue, ...pendingPeriod]))
  // KPIs from pending-month + paid-month rows, then overlay full overdue
  // totals so a capped list does not under-count hero "Em atraso".
  const baseKpis = computeKpis(mergeById([...pendingPeriod, ...paidMonth]), today)
  const kpis = {
    ...baseKpis,
    overdueCents: overdueTotals.amountCents,
    overdueCount: overdueTotals.count,
  }
  const monthName = monthNameFormatter.format(
    new Date(`${monthStart}T00:00:00`)
  )
  const collectionLabel =
    period === "all"
      ? "Parcelas em atraso e todo o cronograma de vencimentos."
      : period === "month"
        ? `Parcelas em atraso e vencimentos de ${monthName}.`
        : `Parcelas em atraso e vencimentos dos ${RECEIVABLES_PERIOD_LABELS[period].toLowerCase()}.`

  const toReceiveCents = sumPendingCents(pendingPeriod)
  const toReceive = formatBRLFromCentsParts(toReceiveCents)
  const heroLabel = buildReceivablesHeroLabel(period, monthName)
  const pendingPeriodCount = pendingPeriod.filter(
    (r) => r.effective_status === "pending",
  ).length
  const heroContext = buildReceivablesHeroContext(
    pendingPeriodCount,
    overdueTotals.count,
    overdueTotals.amountCents,
  )
  const overdueSub = buildReceivablesOverdueSub(overdueTotals.count)

  const hasWork = hasReceivablesWork({
    collectionCount: collection.length,
    pendingWonCount: pendingWonLeads.length,
  })

  return (
    <div className="space-y-6 md:space-y-7">
      <PageHeader
        title="Recebíveis"
        description="Acompanhe datas, valores e status dos pagamentos confirmados."
        editorial
        hidePrimaryAction
      />
      {travelerId ? (
        <TravelerFilterChip
          travelerName={travelerName}
          fallbackLabel="Cliente não encontrado"
          clearHref={travelerClearHref(period)}
        />
      ) : null}
      <ReceivablesHero
        label={heroLabel}
        value={toReceive.value}
        valueSuffix={toReceive.suffix}
        muted={toReceiveCents === 0}
        context={heroContext}
        supportingStats={[
          {
            label: "Em atraso",
            value: formatBRLFromCents(kpis.overdueCents),
            sub: overdueSub,
          },
          {
            label: "Recebido este mês",
            value: formatBRLFromCents(kpis.receivedThisMonthCents),
            sub:
              kpis.receivedThisMonthCents === 0
                ? "Ainda sem confirmações"
                : "Confirmado em tempo real",
          },
        ]}
      />
      {!hasWork ? (
        <ReceivablesEmpty
          kind={travelerId ? "filtered-empty" : "no-work"}
        />
      ) : (
        // Panel-only and list both mount ReceivablesList so the
        // won-without-plan panel is never swallowed by an empty collection.
        // Paid-this-month alone is not hasWork (E1) — hero still shows Recebido.
        <ReceivablesList
          collection={collection}
          paidThisMonth={paidMonth}
          pendingWonLeads={pendingWonLeads}
          period={period}
          collectionLabel={collectionLabel}
        />
      )}
    </div>
  )
}
