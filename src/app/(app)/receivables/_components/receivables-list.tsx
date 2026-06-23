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
import { ReceivableRow } from "./receivable-row"

export type ReceivableStatusFilter = "all" | "pending" | "overdue" | "paid"

const STATUS_LABELS: Record<ReceivableStatusFilter, string> = {
  all: "Todos",
  pending: "Pendentes",
  overdue: "Vencidos",
  paid: "Pagos",
}

const FILTERS: ReadonlyArray<ReceivableStatusFilter> = ["all", "pending", "overdue", "paid"]

interface ReceivablesListProps {
  receivables: ReceivableView[]
}

export function ReceivablesList({ receivables }: ReceivablesListProps) {
  const [statusFilter, setStatusFilter] = useState<ReceivableStatusFilter>("all")
  const [filtersOpen, setFiltersOpen] = useState(false)

  const filtered = useMemo(() => {
    if (statusFilter === "all") return receivables
    return receivables.filter((r) => r.effective_status === statusFilter)
  }, [receivables, statusFilter])

  if (receivables.length === 0) return null

  const filterControls = (
    <div className="flex flex-wrap items-center gap-2">
      {FILTERS.map((s) => (
        <button
          key={s}
          type="button"
          onClick={() => setStatusFilter(s)}
          className={`min-h-11 rounded-full px-4 py-2 text-[13px] font-medium transition-colors md:min-h-9 md:px-3 md:py-1 ${
            statusFilter === s
              ? "bg-foreground text-background"
              : "bg-muted text-muted-foreground hover:bg-muted/70"
          }`}
          aria-pressed={statusFilter === s}
        >
          {s === "all"
            ? `${STATUS_LABELS[s]} (${receivables.length})`
            : STATUS_LABELS[s]}
        </button>
      ))}
    </div>
  )

  const filterSheet = (
    <Sheet open={filtersOpen} onOpenChange={setFiltersOpen}>
      <SheetContent
        side="bottom"
        className="md:max-w-md md:left-1/2 md:-translate-x-1/2 md:bottom-auto md:top-1/2 md:-translate-y-1/2 md:rounded-2xl"
      >
        <SheetHeader>
          <SheetTitle>Filtros</SheetTitle>
        </SheetHeader>
        <div className="p-4">{filterControls}</div>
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
  )

  return (
    <div className="space-y-3">
      <div className="hidden items-center justify-between md:flex">
        {filterControls}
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
      {filterSheet}

      {filtered.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border bg-surface-secondary p-6 text-center text-sm text-muted-foreground">
          Nenhum recebível para os filtros selecionados.
        </p>
      ) : (
        <>
          <div className="space-y-3 md:hidden">
            {filtered.map((r) => (
              <div
                key={r.id}
                className="rounded-xl border border-border bg-card p-4"
              >
                <ReceivableRow receivable={r} />
              </div>
            ))}
          </div>
          <div className="hidden overflow-hidden rounded-lg border border-border bg-card md:block">
            <div
              role="table"
              aria-label="Lista de recebíveis"
              className="text-sm"
            >
              <div
                role="row"
                className="grid grid-cols-[1fr_1fr_1fr_auto_auto] items-center gap-4 border-b border-border-subtle px-4 py-2 text-xs font-medium uppercase tracking-wide text-muted-foreground"
              >
                <div role="columnheader">Vencimento</div>
                <div role="columnheader">Cliente</div>
                <div role="columnheader">Viagem</div>
                <div role="columnheader" className="text-right">
                  Valor
                </div>
                <div role="columnheader" className="text-right">
                  Status
                </div>
              </div>
              {filtered.map((r) => (
                <ReceivableRow key={r.id} receivable={r} variant="table" />
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
