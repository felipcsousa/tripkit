"use client"

import { Input } from "@/components/ui/input"

export type ReceivableStatusFilter = "all" | "pending" | "overdue" | "paid"

export const RECEIVABLE_STATUS_FILTERS: ReadonlyArray<ReceivableStatusFilter> = [
  "all",
  "pending",
  "overdue",
  "paid",
]

export const RECEIVABLE_STATUS_LABELS: Record<ReceivableStatusFilter, string> = {
  all: "Todos",
  pending: "Pendentes",
  overdue: "Vencidos",
  paid: "Pagos",
}

interface ToolbarProps {
  query: string
  onQueryChange: (next: string) => void
  statusFilter: ReceivableStatusFilter
  onStatusFilterChange: (next: ReceivableStatusFilter) => void
  totalCount: number
}

/**
 * Search input + status chips for the receivables list. Rendered once on
 * desktop; on mobile, callers compose their own controls (drawer, etc).
 */
export function ReceivablesToolbar({
  query,
  onQueryChange,
  statusFilter,
  onStatusFilterChange,
  totalCount,
}: ToolbarProps) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Input
        value={query}
        onChange={(e) => onQueryChange(e.target.value)}
        placeholder="Buscar por cliente ou viagem"
        aria-label="Buscar recebíveis"
        compact
        className="md:w-64"
      />
      <div className="flex flex-wrap items-center gap-2">
        {RECEIVABLE_STATUS_FILTERS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => onStatusFilterChange(s)}
            className={`min-h-11 rounded-full px-4 py-2 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:min-h-9 md:px-3 md:py-1 ${
              statusFilter === s
                ? "bg-foreground text-background"
                : "bg-muted text-muted-foreground hover:bg-muted/70"
            }`}
            aria-pressed={statusFilter === s}
          >
            {s === "all"
              ? `${RECEIVABLE_STATUS_LABELS[s]} (${totalCount})`
              : RECEIVABLE_STATUS_LABELS[s]}
          </button>
        ))}
      </div>
    </div>
  )
}