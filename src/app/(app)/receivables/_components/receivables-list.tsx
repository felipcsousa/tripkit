"use client"

import { useMemo, useState } from "react"
import { Filter } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import type { ReceivableView, ReceivablesPeriod } from "@/domains/payments"
import type { WonWithoutPlanLead } from "./types"
import {
  ReceivablesToolbar,
  type ReceivableStatusFilter,
} from "./receivables-toolbar"
import { ReceivablesPeriodSelector } from "./receivables-period-selector"
import { ReceivablesCards } from "./receivables-cards"
import { ReceivablesEmpty } from "./receivables-empty"
import { ReceivablesTable } from "./receivables-table"
import { WonWithoutPlanPanel } from "./won-without-plan-panel"

interface ReceivablesListProps {
  /** Overdue ∪ pending-due-this-month — default "A cobrar" dataset. */
  collection: ReceivableView[]
  /** Paid with paid_at in the current month — chip "Pagos". */
  paidThisMonth?: ReceivableView[]
  pendingWonLeads: WonWithoutPlanLead[]
  period?: ReceivablesPeriod
  collectionLabel?: string
}

/**
 * Receivables list. Owns only the filter state and orchestrates three
 * subcomponents (toolbar, mobile drawer, body). On desktop the toolbar
 * renders inline; on mobile, it lives inside a bottom sheet.
 *
 * `pendingWonLeads` is required (not defaulted) so a missing prop
 * surfaces as a type error in the editor rather than silently
 * rendering an empty panel. The page already passes it.
 *
 * A1-cobrança: default chip is "A cobrar" (`collection`); "Pagos" swaps
 * the row source to `paidThisMonth`. Pendentes / Vencidos filter within
 * the collection queue only.
 */
export function ReceivablesList({
  collection,
  paidThisMonth = [],
  pendingWonLeads,
  period = "month",
  collectionLabel = "Parcelas em atraso e vencimentos do período selecionado.",
}: ReceivablesListProps) {
  const [statusFilter, setStatusFilter] =
    useState<ReceivableStatusFilter>("collection")
  const [query, setQuery] = useState("")
  const [filtersOpen, setFiltersOpen] = useState(false)

  const baseRows = useMemo(() => {
    if (statusFilter === "paid") return paidThisMonth
    if (statusFilter === "collection") return collection
    return collection.filter((r) => r.effective_status === statusFilter)
  }, [collection, paidThisMonth, statusFilter])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return baseRows
    return baseRows.filter((r) => {
      const name = r.payment_plans?.travelers?.full_name?.toLowerCase() ?? ""
      const trip = r.payment_plans?.trip_groups?.name?.toLowerCase() ?? ""
      return name.includes(q) || trip.includes(q)
    })
  }, [baseRows, query])

  const counts = useMemo(() => {
    let pending = 0
    let overdue = 0
    for (const r of collection) {
      if (r.effective_status === "pending") pending++
      else if (r.effective_status === "overdue") overdue++
    }
    return {
      collection: collection.length,
      pending,
      overdue,
      paid: paidThisMonth.length,
    }
  }, [collection, paidThisMonth])

  const toolbarProps = {
    query,
    onQueryChange: setQuery,
    statusFilter,
    onStatusFilterChange: setStatusFilter,
    counts,
  }

  // List UI when there is collection work or paid-this-month to reconcile.
  // Empty collection alone must still mount the won-without-plan panel (E1).
  const hasListData = collection.length > 0 || paidThisMonth.length > 0
  // Denominator matches the active chip's source (not always full collection).
  const listTotal = baseRows.length

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-4 border-t border-border-hairline pt-4">
        <div>
          <h2 className="text-sm font-semibold text-foreground">Cobrar agora</h2>
          <p className="mt-1 text-sm text-muted-foreground">{collectionLabel}</p>
        </div>
        <ReceivablesPeriodSelector active={period} />
      </div>
      <WonWithoutPlanPanel pendingLeads={pendingWonLeads} />

      {!hasListData && pendingWonLeads.length > 0 ? (
        <ReceivablesEmpty kind="queue-empty-with-panel" />
      ) : null}

      {hasListData ? (
        <>
          <div className="hidden md:block">
            <ReceivablesToolbar {...toolbarProps} />
          </div>

          <div className="flex items-center justify-between md:hidden">
            <p className="text-[13px] text-muted-foreground">
              {filtered.length} de {listTotal}
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setFiltersOpen(true)}
              aria-label="Abrir filtros"
            >
              <Filter className="size-3.5 stroke-[2]" />
              Filtros
            </Button>
          </div>

          <Sheet open={filtersOpen} onOpenChange={setFiltersOpen}>
            <SheetContent
              side="bottom"
              className="md:max-w-md md:left-1/2 md:-translate-x-1/2 md:bottom-auto md:top-1/2 md:-translate-y-1/2 md:rounded-2xl"
            >
              <SheetHeader>
                <SheetTitle>Filtros</SheetTitle>
              </SheetHeader>
              <div className="space-y-4 p-4">
                <ReceivablesToolbar {...toolbarProps} />
              </div>
              <SheetFooter className="px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
                <Button
                  variant="ghost"
                  onClick={() => setFiltersOpen(false)}
                  className="flex-1"
                >
                  Fechar
                </Button>
              </SheetFooter>
            </SheetContent>
          </Sheet>

          {filtered.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-surface-secondary p-6 text-center">
              <p className="text-sm text-muted-foreground">
                Nenhum recebível para os filtros selecionados.
              </p>
              {(query.trim().length > 0 || statusFilter !== "collection") && (
                <Button
                  type="button"
                  variant="link"
                  size="sm"
                  className="mt-2"
                  onClick={() => {
                    setQuery("")
                    setStatusFilter("collection")
                  }}
                >
                  Limpar busca e filtros
                </Button>
              )}
            </div>
          ) : (
            <>
              <ReceivablesCards receivables={filtered} />
              <ReceivablesTable receivables={filtered} />
            </>
          )}
        </>
      ) : null}
    </div>
  )
}
