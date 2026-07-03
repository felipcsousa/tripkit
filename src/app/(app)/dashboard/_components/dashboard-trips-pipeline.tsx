import Link from "next/link"
import { cn } from "@/lib/utils"

export type TripRow = {
  id: string
  name: string
  destination: string
  departureDate: string
  slotsTotal: number
  slotsFilled: number
  revenue: number
  statusLabel: string
}

export type PipelineBar = {
  label: string
  value: string
  count?: string
  fillPercent: number
  fillClass: "foreground" | "terracota" | "muted"
}

type DashboardTripsPipelineProps = {
  trips: TripRow[]
  pipeline: PipelineBar[]
}

export function DashboardTripsPipeline({
  trips,
  pipeline,
}: DashboardTripsPipelineProps) {
  return (
    <section className="grid grid-cols-1 gap-8 border-t border-border-hairline py-8 md:grid-cols-[1.5fr_1fr] md:gap-12 md:py-10">
      <div>
        <div className="mb-4 flex items-baseline justify-between">
          <h2 className="font-display text-2xl font-normal">Suas viagens</h2>
          <Link
            href="/trips"
            className="text-xs text-foreground underline underline-offset-4"
          >
            Ver todas →
          </Link>
        </div>
        <div>
          {trips.map((trip, i) => {
            const letter = String.fromCharCode(65 + i)
            const pct =
              trip.slotsTotal > 0
                ? Math.round((trip.slotsFilled / trip.slotsTotal) * 100)
                : 0
            return (
              <Link
                key={trip.id}
                href={`/trips/${trip.id}`}
                className="flex items-center justify-between border-t border-border-hairline py-4 first:border-t-0"
              >
                <div className="flex gap-3.5">
                  <span className="font-mono text-xs text-muted-foreground">
                    {letter}
                  </span>
                  <div>
                    <div className="text-sm font-semibold">{trip.name}</div>
                    <div className="mt-0.5 text-xs text-muted-foreground">
                      {trip.destination} · {trip.slotsFilled}/{trip.slotsTotal}{" "}
                      vagas · {trip.statusLabel}
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-mono text-sm">
                    R$ {trip.revenue.toLocaleString("pt-BR")}
                  </div>
                  <div className="font-mono text-xs text-muted-foreground">
                    {pct}% ocupado
                  </div>
                </div>
              </Link>
            )
          })}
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
                    bar.fillClass === "muted" && "bg-muted-foreground/40"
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
