import Link from "next/link"
import { cn } from "@/lib/utils"
import {
  RECEIVABLES_PERIODS,
  RECEIVABLES_PERIOD_LABELS,
  type ReceivablesPeriod,
} from "@/domains/payments/services/receivables-period"

interface ReceivablesPeriodSelectorProps {
  active: ReceivablesPeriod
  basePath?: string
}

/**
 * Period preset selector for the receivables page. Each preset is a link that
 * writes `?period=` to the URL — deep-linkable, SSR-friendly, no client state.
 * The receivables page reads `searchParams.period` and maps it to a date range.
 */
export function ReceivablesPeriodSelector({
  active,
  basePath = "/receivables",
}: ReceivablesPeriodSelectorProps) {
  return (
    <div
      className="flex flex-wrap gap-1"
      role="group"
      aria-label="Período dos recebíveis"
    >
      {RECEIVABLES_PERIODS.map((p) => {
        const isActive = p === active
        return (
          <Link
            key={p}
            href={`${basePath}?period=${p}`}
            aria-current={isActive ? "true" : undefined}
            className={cn(
              "inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium transition-colors md:min-h-9",
              isActive
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            )}
          >
            {RECEIVABLES_PERIOD_LABELS[p]}
          </Link>
        )
      })}
    </div>
  )
}
