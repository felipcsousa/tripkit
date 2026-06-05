import Link from "next/link"
import { ChevronRight, MapPin } from "lucide-react"
import { mockGroups, formatCurrency, formatDateRange, type GroupStatus } from "@/lib/mock-data"
import { cn } from "@/lib/utils"

const statusConfig: Record<GroupStatus, { label: string; dot: string; pill: string }> = {
  capturing: { label: "Captando interesse", dot: "bg-success", pill: "text-success" },
  negotiating: { label: "Em negociação", dot: "bg-warning", pill: "text-warning" },
  attention: { label: "Atenção necessária", dot: "bg-destructive", pill: "text-destructive" },
  confirmed: { label: "Confirmada", dot: "bg-success", pill: "text-success" },
  draft: { label: "Rascunho", dot: "bg-muted-foreground/50", pill: "text-muted-foreground" },
  closed: { label: "Encerrada", dot: "bg-muted-foreground/50", pill: "text-muted-foreground" },
}

export function GroupsTable() {
  return (
    <ul>
      {mockGroups.map((group) => {
        const config = statusConfig[group.status]
        const spotsPercent = Math.round((group.filledSpots / group.totalSpots) * 100)
        return (
          <li key={group.id} className="border-b border-border-subtle last:border-b-0">
            <Link
              href={`/grupos/${group.id}`}
              className="group/row -mx-2 grid grid-cols-[1fr_auto] items-center gap-3 rounded-md px-2 py-3.5 transition-colors hover:bg-row-hover md:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)_minmax(0,.55fr)_minmax(0,.7fr)_minmax(0,.7fr)_auto] md:gap-6"
            >
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-[13px] font-semibold text-foreground">
                  {group.name[0]}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-foreground">{group.name}</p>
                  <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted-foreground">
                    <MapPin className="size-3 stroke-[2]" />
                    {formatDateRange(group.departureDate, group.returnDate)} &middot; {group.totalSpots} vagas
                  </p>
                </div>
              </div>
              <div className="hidden md:flex md:items-center">
                <span className={cn("inline-flex items-center gap-1.5 text-xs font-medium", config.pill)}>
                  <span className={cn("size-1.5 rounded-full", config.dot)} />
                  {config.label}
                </span>
              </div>
              <div className="hidden text-right md:block">
                <span className="text-sm tabular-nums text-foreground">{group.interestedCount}</span>
              </div>
              <div className="hidden md:block">
                <div className="flex items-center justify-end gap-3">
                  <span className="text-sm tabular-nums text-foreground">
                    {group.filledSpots}/{group.totalSpots}
                  </span>
                  <div className="h-1.5 w-12 overflow-hidden rounded-full bg-progress-track">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${spotsPercent}%` }} />
                  </div>
                </div>
              </div>
              <div className="text-right">
                <span className="text-sm font-semibold tabular-nums text-foreground">
                  {formatCurrency(group.revenue)}
                </span>
              </div>
              <ChevronRight className="hidden size-4 text-muted-foreground/0 transition-colors group-hover/row:text-muted-foreground md:block" />
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
