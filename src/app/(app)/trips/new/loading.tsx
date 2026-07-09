import Link from "next/link"
import { ChevronLeft } from "lucide-react"
import { Skeleton } from "@/components/ui/skeleton"

export default function NewTripLoading() {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link
        href="/trips"
        className="inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground md:min-h-9"
      >
        <ChevronLeft className="size-4" />
        Voltar para Viagens
      </Link>
      {/* PageHeader mirror: H1 (h-7) + description (h-4). Widths match
          the live "Criar viagem" H1 (w-36) and description (w-80). */}
      <div className="space-y-2">
        <Skeleton className="h-7 w-36" />
        <Skeleton className="h-4 w-80" />
      </div>
      {/* R3: flat form skeleton — no cardwall. The live `CreateTripForm`
          renders 6 fields + a 2-button footer as a flat `space-y-5`
          stack. Mirror that exactly: margin-based separation between
          rows, no `rounded-2xl border border-border bg-card p-5` shell.
          This is the contract design.md locks: hairline-not-cardwall,
          and the loading must mirror the page it replaces. */}
      <div className="space-y-5" data-testid="form-skeleton">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="space-y-2">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-10 w-full rounded-lg" />
          </div>
        ))}
        <div className="flex gap-2 pt-2">
          <Skeleton className="h-11 flex-1 rounded-lg" />
          <Skeleton className="h-11 flex-1 rounded-lg" />
        </div>
      </div>
    </div>
  )
}
