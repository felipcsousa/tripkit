import Link from "next/link"
import { TripSummary } from "@/components/trips/trip-summary"
import type { TripSummaryView } from "@/components/trips/trip-summary-adapters"
import { cn } from "@/lib/utils"

export type PipelineBar = {
  label: string
  value: string
  count?: string
  fillPercent: number
  fillClass: "foreground" | "terracota" | "muted"
}

type DashboardTripsPipelineProps = {
  trips: TripSummaryView[]
  pipeline: PipelineBar[]
}

/**
 * Dashboard "Suas viagens" uses the shared TripSummary (dashboard-row)
 * so trip entity chrome matches /trips — AGENTS.md same-entity rule.
 */
export function DashboardTripsPipeline({
  trips,
  pipeline,
}: DashboardTripsPipelineProps) {
  return (
    <section className="grid grid-cols-1 gap-8 border-t border-border-hairline py-8 md:grid-cols-[1.5fr_1fr] md:gap-12 md:py-10">
      <div>
        <div className="mb-4 flex items-baseline justify-between">
          <h2 className="font-display text-xl font-normal">Suas viagens</h2>
          <Link
            href="/trips"
            className="text-xs text-foreground underline underline-offset-4"
          >
            Ver todas →
          </Link>
        </div>
        <div className="border-t border-border-hairline">
          {trips.map((trip) => (
            <div
              key={trip.id}
              className="border-t border-border-hairline first:border-t-0"
            >
              <TripSummary trip={trip} variant="dashboard-row" />
            </div>
          ))}
        </div>
      </div>
      <div>
        <h2 className="font-display mb-4 text-2xl font-normal">Pipeline</h2>
        <div className="flex flex-col gap-3.5">
          {pipeline.map((bar) => (
            <div key={bar.label}>
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>{bar.label}</span>
                <span className="font-mono">
                  {bar.value}
                  {bar.count ? ` · ${bar.count}` : ""}
                </span>
              </div>
              <div className="mt-1.5 h-1.5 bg-muted">
                <div
                  className={cn(
                    "h-full",
                    bar.fillClass === "foreground" && "bg-foreground",
                    bar.fillClass === "terracota" && "bg-accent-terracota",
                    bar.fillClass === "muted" && "bg-muted-foreground/40",
                  )}
                  style={{ width: `${bar.fillPercent}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
