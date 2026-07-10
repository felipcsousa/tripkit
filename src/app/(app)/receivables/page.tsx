import type { Metadata } from "next"
import { PageHeader } from "@/components/layouts/page-header"
import { getCurrentAgencyId } from "@/domains/_shared/current-agency"
import {
  selectInstallmentsForAgency,
  selectOverdueTotalsForAgency,
  selectPaidInstallmentsForAgencyInMonth,
} from "@/domains/payments/repositories/payment-installments"
import { selectWonSubmissionsWithoutActivePlan } from "@/domains/payments/repositories/payment-plans"
import { computeKpis } from "@/domains/payments/services/payments"
import type { ReceivableView } from "@/domains/payments/types"
import {
  civilMonthBoundsInTimeZone,
  formatBRLFromCents,
  formatBRLFromCentsParts,
} from "@/lib/format"
import { ReceivablesHero } from "./_components/receivables-hero"
import {
  buildReceivablesHeroContext,
  buildReceivablesOverdueSub,
} from "./_components/receivables-hero-copy"
import { ReceivablesList } from "./_components/receivables-list"
import { ReceivablesEmpty } from "./_components/receivables-empty"
import { hasReceivablesWork } from "./_components/receivables-work-state"

export const metadata: Metadata = {
  title: "Recebíveis · TripKit",
}

const monthNameFormatter = new Intl.DateTimeFormat("pt-BR", { month: "long" })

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

export default async function ReceivablesPage() {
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

  // Bound the overdue list payload (oldest due first); full overdue
  // totals still drive hero/KPI chips via a light aggregate query.
  const OVERDUE_LIST_LIMIT = 50
  const [overdue, overdueTotals, pendingMonth, paidMonth, pendingWonLeads] =
    await Promise.all([
      selectInstallmentsForAgency(agencyId, {
        status: "overdue",
        limit: OVERDUE_LIST_LIMIT,
      }),
      selectOverdueTotalsForAgency(agencyId),
      selectInstallmentsForAgency(agencyId, {
        status: "pending",
        dateFrom: monthStart,
        dateTo: monthEnd,
      }),
      selectPaidInstallmentsForAgencyInMonth(agencyId, { monthStart, monthEnd }),
      selectWonSubmissionsWithoutActivePlan(agencyId),
    ])

  const collection = sortCollection(mergeById([...overdue, ...pendingMonth]))
  // KPIs from pending-month + paid-month rows, then overlay full overdue
  // totals so a capped list does not under-count hero "Em atraso".
  const baseKpis = computeKpis(mergeById([...pendingMonth, ...paidMonth]), today)
  const kpis = {
    ...baseKpis,
    overdueCents: overdueTotals.amountCents,
    overdueCount: overdueTotals.count,
  }
  const monthName = monthNameFormatter.format(
    new Date(`${monthStart}T00:00:00`)
  )

  const toReceive = formatBRLFromCentsParts(kpis.toReceiveThisMonthCents)
  const heroContext = buildReceivablesHeroContext(kpis)
  const overdueSub = buildReceivablesOverdueSub(kpis.overdueCount)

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
      <ReceivablesHero
        label={`A receber este mês · ${monthName}`}
        value={toReceive.value}
        valueSuffix={toReceive.suffix}
        muted={kpis.toReceiveThisMonthCents === 0}
        context={heroContext}
        supportingStats={[
          {
            label: "Em atraso",
            value:
              kpis.overdueCents === 0
                ? "R$ 0"
                : formatBRLFromCents(kpis.overdueCents),
            sub: overdueSub,
          },
          {
            label: "Recebido este mês",
            value:
              kpis.receivedThisMonthCents === 0
                ? "R$ 0"
                : formatBRLFromCents(kpis.receivedThisMonthCents),
            sub:
              kpis.receivedThisMonthCents === 0
                ? "Ainda sem confirmações"
                : "Confirmado em tempo real",
          },
        ]}
      />
      {!hasWork ? (
        <ReceivablesEmpty kind="no-work" />
      ) : (
        // Panel-only and list both mount ReceivablesList so the
        // won-without-plan panel is never swallowed by an empty collection.
        // Paid-this-month alone is not hasWork (E1) — hero still shows Recebido.
        <ReceivablesList
          collection={collection}
          paidThisMonth={paidMonth}
          pendingWonLeads={pendingWonLeads}
        />
      )}
    </div>
  )
}
