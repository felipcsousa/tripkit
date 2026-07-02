"use client"

import { useState, useId } from "react"
import { Panel } from "@/components/ui/panel"
import { PanelActionLink } from "@/components/ui/panel-action-link"
import { Badge } from "@/components/ui/badge"
import { formatBRLFromCents, formatDate } from "@/lib/format"
import type { CustomerDetail360ViewModel } from "./customer-detail-adapters"
import type { InstallmentListItem } from "@/domains/payments/schemas/installment"

interface CustomerPaymentsPanelProps {
  model: CustomerDetail360ViewModel
}

function KpiChip({
  label,
  cents,
  display,
}: {
  label: string
  cents: number
  display?: string
}) {
  return (
    <div className="flex flex-col items-end">
      <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </span>
      <span className="text-sm font-semibold tabular-nums">
        {display ?? formatBRLFromCents(cents)}
      </span>
    </div>
  )
}

export function CustomerPaymentsPanel({ model }: CustomerPaymentsPanelProps) {
  const items = model.upcomingInstallments
  const overdueCount = model.stats.overdueInstallmentsCount
  const overdueAmountCents = model.stats.overdueAmountCents
  const next = items[0]
  const hasFinancialActivity =
    model.stats.lifetimeRevenueCents > 0 ||
    model.stats.unpaidAmountCents > 0 ||
    items.length > 0

  return (
    <Panel
      title="Pagamentos"
      action={
        <PanelActionLink href={`/receivables?traveler=${model.customer.id}`}>
          Ver recebíveis
        </PanelActionLink>
      }
    >
      {hasFinancialActivity && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <KpiChip label="A receber" cents={model.stats.unpaidAmountCents} />
            <KpiChip
              label="Em atraso"
              cents={overdueAmountCents}
              display={overdueAmountCents === 0 ? "—" : undefined}
            />
            <KpiChip label="Recebido" cents={model.stats.lifetimeRevenueCents} />
          </div>
          {overdueCount > 0 && (
            <Badge variant="destructive" aria-label={`${overdueCount} parcelas em atraso`}>
              {overdueCount} em atraso
            </Badge>
          )}
        </div>
      )}
      {items.length === 0 ? (
        <p className="py-2 text-sm text-muted-foreground">
          {hasFinancialActivity
            ? "Nenhuma parcela pendente."
            : "Sem pagamentos registrados."}
        </p>
      ) : (
        <div className="space-y-4">
          {next && <NextInstallmentCard installment={next} />}
          {/* Skip index 0: it's already rendered as the "Próxima parcela" card above.
              Slicing from 1 keeps the list to a max of 4 rows on desktop. */}
          <InstallmentsList installments={items.slice(1, 5)} />
        </div>
      )}
      {model.hasMoreInstallments && (
        <p className="mt-3 text-xs text-muted-foreground">
          Mostrando as mais recentes
        </p>
      )}
    </Panel>
  )
}

function NextInstallmentCard({ installment }: { installment: InstallmentListItem }) {
  return (
    <section
      aria-labelledby="next-installment-title"
      className="rounded-xl border border-border bg-surface-secondary p-4"
    >
      <p id="next-installment-title" className="text-xs uppercase tracking-wide text-muted-foreground">
        Próxima parcela
      </p>
      <div className="mt-1 flex items-center justify-between gap-3">
        <span className="text-base font-semibold tabular-nums">{formatBRLFromCents(installment.amountCents)}</span>
        <span className="text-sm text-muted-foreground">
          vence em {formatDate(installment.dueDate)}
        </span>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">{installment.tripName}</p>
    </section>
  )
}

function InstallmentsList({ installments }: { installments: InstallmentListItem[] }) {
  const [expanded, setExpanded] = useState(false)
  const listId = useId()
  if (installments.length === 0) return null
  const visible = expanded ? installments : installments.slice(0, 3)
  return (
    <div className="space-y-2">
      <ul id={listId} className="space-y-1">
        {visible.map((i) => (
          <li
            key={i.id}
            className="flex min-h-11 items-center justify-between gap-2 rounded-md border border-border-subtle px-3 py-2 text-sm md:min-h-0"
          >
            <span className="truncate">{i.tripName}</span>
            <span className="text-xs text-muted-foreground tabular-nums">
              {formatDate(i.dueDate)}
            </span>
            <span className="text-sm font-semibold tabular-nums">{formatBRLFromCents(i.amountCents)}</span>
          </li>
        ))}
      </ul>
      {installments.length > 3 && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          aria-controls={listId}
          className="flex min-h-11 items-center rounded-sm px-3 text-xs text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:hidden"
        >
          {expanded ? "Ocultar histórico" : "Ver histórico"}
        </button>
      )}
    </div>
  )
}
