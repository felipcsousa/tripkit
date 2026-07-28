"use client"

import { useState, useId } from "react"
import { PanelActionLink } from "@/components/ui/panel-action-link"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { MonoText } from "@/components/ui/mono-text"
import { formatBRLFromCents, formatDate } from "@/lib/format"
import { CustomerPanelHeader } from "./customer-panel-header"
import type { CustomerDetail360ViewModel } from "./customer-detail-adapters"
import type { InstallmentListItem } from "@/domains/payments/schemas/installment"

interface CustomerPaymentsPanelProps {
  model: CustomerDetail360ViewModel
}

function KpiChip({
  label,
  cents,
}: {
  label: string
  cents: number
}) {
  return (
    <div className="flex flex-col">
      <span className="text-sm font-medium text-muted-foreground">{label}</span>
      <MonoText className="mt-0.5 text-sm font-semibold text-foreground">
        {formatBRLFromCents(cents)}
      </MonoText>
    </div>
  )
}

export function CustomerPaymentsPanel({ model }: CustomerPaymentsPanelProps) {
  const items = model.upcomingInstallments
  const isCollecting = model.nextAction?.kind === "collect"
  const overdueCount = model.stats.overdueInstallmentsCount
  const overdueAmountCents = model.stats.overdueAmountCents
  const next = items[0]
  const hasFinancialActivity =
    model.stats.lifetimeRevenueCents > 0 ||
    model.stats.unpaidAmountCents > 0 ||
    items.length > 0

  return (
    <section
      aria-label="Pagamentos"
      className="border-t border-border-hairline pt-6 md:pt-8"
    >
      <CustomerPanelHeader
        title="Pagamentos"
        counter={`${items.length} ${items.length === 1 ? "parcela" : "parcelas"}`}
        action={
          <PanelActionLink href={`/receivables?traveler=${model.customer.id}`}>
            Ver recebíveis
          </PanelActionLink>
        }
      />
      {!isCollecting && hasFinancialActivity && (
        <div
          role="group"
          aria-label="Indicadores financeiros"
          className="mt-5 flex flex-wrap items-start gap-x-8 gap-y-3 border-t border-border-subtle pt-4"
        >
          <KpiChip label="A receber" cents={model.stats.unpaidAmountCents} />
          <KpiChip label="Em atraso" cents={overdueAmountCents} />
          <KpiChip label="Recebido" cents={model.stats.lifetimeRevenueCents} />
          {overdueCount > 0 && (
            <div className="ml-auto self-center">
              <Badge
                variant="outline"
                aria-label={`${overdueCount} parcelas em atraso`}
                className="border-accent-terracota-line bg-accent-terracota-soft text-accent-terracota"
              >
                <span className="font-mono">{overdueCount}</span> em atraso
              </Badge>
            </div>
          )}
        </div>
      )}
      <div className="mt-5">
        {items.length === 0 ? (
          <p className="font-mono text-sm text-muted-foreground">
            {hasFinancialActivity
              ? "Nenhuma parcela pendente."
              : "Sem pagamentos registrados."}
          </p>
        ) : (
          <div className="space-y-4">
            {next && <NextInstallmentCard installment={next} />}
            <InstallmentsList installments={items.slice(1, 5)} />
          </div>
        )}
        {model.hasMoreInstallments && (
          <p className="mt-4 text-xs text-muted-foreground">
            Mostrando as mais recentes
          </p>
        )}
      </div>
    </section>
  )
}

function NextInstallmentCard({ installment }: { installment: InstallmentListItem }) {
  const isOverdue = installment.effectiveStatus === "overdue"

  return (
    <section
      aria-labelledby="next-installment-title"
      className="rounded-lg bg-warm-muted p-4"
    >
      <p
        id="next-installment-title"
        className={
          isOverdue
            ? "text-sm font-medium text-accent-terracota"
            : "text-sm font-medium text-muted-foreground"
        }
      >
        {isOverdue ? "Parcela em atraso" : "Próxima parcela"}
      </p>
      <div className="mt-1 flex items-center justify-between gap-3">
        <span className="font-mono text-base font-semibold text-foreground">
          {formatBRLFromCents(installment.amountCents)}
        </span>
        <span className="font-mono text-sm text-muted-foreground">
          {isOverdue ? "venceu em" : "vence em"} {formatDate(installment.dueDate)}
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
            className="flex min-h-11 items-center justify-between gap-2 border-b border-border-subtle px-1 py-2 text-sm md:min-h-0"
          >
            <span className="flex min-w-0 items-center gap-2">
              <span className="truncate">{i.tripName}</span>
              {i.effectiveStatus === "overdue" && (
                <Badge
                  variant="outline"
                  size="sm"
                  className="border-accent-terracota-line bg-accent-terracota-soft text-accent-terracota"
                >
                  Atrasada
                </Badge>
              )}
            </span>
            <span className="font-mono text-xs text-muted-foreground">
              {formatDate(i.dueDate)}
            </span>
            <span className="font-mono text-sm font-semibold text-foreground">
              {formatBRLFromCents(i.amountCents)}
            </span>
          </li>
        ))}
      </ul>
      {installments.length > 3 && (
        <Button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          aria-controls={listId}
          variant="ghost"
          size="sm"
          className="min-h-11 md:min-h-9"
        >
          {expanded ? "Ocultar histórico" : "Ver histórico"}
        </Button>
      )}
    </div>
  )
}
