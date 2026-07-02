import type { Metadata } from "next"
import { PageHeader } from "@/components/layouts/page-header"
import { getCurrentAgencyId } from "@/domains/_shared/current-agency"
import { selectInstallmentsForAgency } from "@/domains/payments/repositories/payment-installments"
import { selectWonSubmissionsWithoutActivePlan } from "@/domains/payments/repositories/payment-plans"
import { computeKpis } from "@/domains/payments/services/payments"
import { APP_TIME_ZONE, formatLocalDate } from "@/lib/format"
import { ReceivablesKpiCards } from "./_components/receivables-kpis"
import { ReceivablesList } from "./_components/receivables-list"
import { ReceivablesEmpty } from "./_components/receivables-empty"

export const metadata: Metadata = {
  title: "Recebíveis · TripKit",
}

export default async function ReceivablesPage() {
  const agencyId = await getCurrentAgencyId()
  if (!agencyId) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Recebíveis"
          description="Nenhuma agência ativa para esta conta."
        />
      </div>
    )
  }

  const today = new Date()
  const todayLocal = formatLocalDate(today, APP_TIME_ZONE)
  const [year, month] = todayLocal.split("-").map(Number)
  const monthStart = `${year}-${String(month).padStart(2, "0")}-01`
  // month here is 1..12; Date.UTC overflows to the next month and day=0
  // returns the last day of the desired month (e.g. month=6 → 2026-06-30).
  const monthEnd = formatLocalDate(
    new Date(Date.UTC(year, month, 0)),
    APP_TIME_ZONE
  )

  const [receivables, pendingWonLeads] = await Promise.all([
    selectInstallmentsForAgency(agencyId, {
      dateFrom: monthStart,
      dateTo: monthEnd,
    }),
    selectWonSubmissionsWithoutActivePlan(agencyId),
  ])

  const kpis = computeKpis(receivables, today)

  return (
    <div className="space-y-6 md:space-y-7">
      <PageHeader
        title="Recebíveis"
        description="Acompanhe datas, valores e status dos pagamentos confirmados."
        hidePrimaryAction
      />
      <div className="space-y-6">
        <ReceivablesKpiCards kpis={kpis} />
        {receivables.length === 0 ? (
          <ReceivablesEmpty kind="no-data" />
        ) : (
          <ReceivablesList
            receivables={receivables}
            pendingWonLeads={pendingWonLeads}
          />
        )}
      </div>
    </div>
  )
}
