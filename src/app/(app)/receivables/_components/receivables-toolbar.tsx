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

export type ReceivableStatusCounts = Record<ReceivableStatusFilter, number>

interface ToolbarProps {
  query: string
  onQueryChange: (next: string) => void
  statusFilter: ReceivableStatusFilter
  onStatusFilterChange: (next: ReceivableStatusFilter) => void
  counts: ReceivableStatusCounts
}

/**
 * Search input + status chips for the receivables list. Rendered once on
 * desktop; on mobile, callers compose their own controls (drawer, etc).
 *
 * The active chip is `bg-foreground text-background`; inactive chips are
 * outline. Every count renders in Geist Mono (console numerals).
 */
export function ReceivablesToolbar({
  query,
  onQueryChange,
  statusFilter,
  onStatusFilterChange,
  counts,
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
        {RECEIVABLE_STATUS_FILTERS.map((s) => {
          const isActive = statusFilter === s
          return (
            <button
              key={s}
              type="button"
              onClick={() => onStatusFilterChange(s)}
              className={`min-h-11 inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:min-h-9 md:px-3 md:py-1 ${
                isActive
                  ? "bg-foreground text-background"
                  : "border border-border bg-card text-muted-foreground hover:text-foreground hover:border-foreground/40"
              }`}
              aria-pressed={isActive}
            >
              {RECEIVABLE_STATUS_LABELS[s]}
              <span className="font-mono tabular-nums">{counts[s] ?? 0}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
