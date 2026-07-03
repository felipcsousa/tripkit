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
import type { ReceivableView } from "@/domains/payments"
import type { WonWithoutPlanLead } from "./types"
import {
  ReceivablesToolbar,
  type ReceivableStatusFilter,
} from "./receivables-toolbar"
import { ReceivablesCards } from "./receivables-cards"
import { ReceivablesTable } from "./receivables-table"
import { WonWithoutPlanPanel } from "./won-without-plan-panel"

interface ReceivablesListProps {
  receivables: ReceivableView[]
  pendingWonLeads: WonWithoutPlanLead[]
}

/**
 * Receivables list. Owns only the filter state and orchestrates three
 * subcomponents (toolbar, mobile drawer, body). On desktop the toolbar
 * renders inline; on mobile, it lives inside a bottom sheet.
 *
 * `pendingWonLeads` is required (not defaulted) so a missing prop
 * surfaces as a type error in the editor rather than silently
 * rendering an empty panel. The page already passes it.
 */
export function ReceivablesList({
  receivables,
  pendingWonLeads,
}: ReceivablesListProps) {
  const [statusFilter, setStatusFilter] = useState<ReceivableStatusFilter>("all")
  const [query, setQuery] = useState("")
  const [filtersOpen, setFiltersOpen] = useState(false)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return receivables.filter((r) => {
      if (statusFilter !== "all" && r.effective_status !== statusFilter) return false
      if (q) {
        const name = r.payment_plans?.travelers?.full_name?.toLowerCase() ?? ""
        const trip = r.payment_plans?.trip_groups?.name?.toLowerCase() ?? ""
        if (!name.includes(q) && !trip.includes(q)) return false
      }
      return true
    })
  }, [receivables, statusFilter, query])

  const counts = useMemo(() => {
    let pending = 0
    let overdue = 0
    let paid = 0
    for (const r of receivables) {
      if (r.effective_status === "pending") pending++
      else if (r.effective_status === "overdue") overdue++
      else if (r.effective_status === "paid") paid++
    }
    return {
      all: receivables.length,
      pending,
      overdue,
      paid,
    }
  }, [receivables])

  if (receivables.length === 0) return null

  const toolbarProps = {
    query,
    onQueryChange: setQuery,
    statusFilter,
    onStatusFilterChange: setStatusFilter,
    counts,
  }

  return (
    <div className="space-y-3">
      <WonWithoutPlanPanel pendingLeads={pendingWonLeads} query={query} />
      <div className="hidden md:block">
        <ReceivablesToolbar {...toolbarProps} />
      </div>

      <div className="flex items-center justify-between md:hidden">
        <p className="text-[13px] text-muted-foreground">
          {filtered.length} de {receivables.length}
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
        <p className="rounded-xl border border-dashed border-border bg-surface-secondary p-6 text-center text-sm text-muted-foreground">
          Nenhum recebível para os filtros selecionados.
        </p>
      ) : (
        <>
          <ReceivablesCards receivables={filtered} />
          <ReceivablesTable receivables={filtered} />
        </>
      )}
    </div>
  )
}