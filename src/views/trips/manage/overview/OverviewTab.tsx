import Link from "next/link"
import type { TripGroupRow } from "@/domains/trips/repositories/trip-groups"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"

function brl(cents: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100)
}
function fmt(d: string) {
  return new Date(d + "T00:00:00").toLocaleDateString("pt-BR")
}

export function OverviewTab({ trip }: { trip: TripGroupRow }) {
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-2">
        <div className="rounded-lg border border-border bg-card p-5">
          <h2 className="text-sm font-semibold">Próximos passos</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            {trip.status === "draft"
              ? "Adicione campos personalizados ao formulário público e clique em Publicar quando estiver pronto."
              : "Sua viagem está captando. Compartilhe o link público para receber manifestações de interesse."}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              href={`/trips/${trip.id}?tab=form`}
              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
            >
              Configurar formulário
            </Link>
            <a
              href={`/f/${trip.agency_id}/${trip.slug}`}
              target="_blank"
              rel="noreferrer"
              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
            >
              Ver formulário
            </a>
          </div>
        </div>
      </div>
      <div className="rounded-lg border border-border bg-card p-5">
        <h2 className="text-sm font-semibold">Detalhes</h2>
        <dl className="mt-3 space-y-2 text-sm">
          <div><dt className="text-muted-foreground">Destino</dt><dd className="font-medium">{trip.destination}</dd></div>
          <div><dt className="text-muted-foreground">Ida</dt><dd className="font-medium">{fmt(trip.departure_date)}</dd></div>
          <div><dt className="text-muted-foreground">Volta</dt><dd className="font-medium">{fmt(trip.return_date)}</dd></div>
          <div><dt className="text-muted-foreground">Vagas</dt><dd className="font-medium">{trip.total_spots}</dd></div>
          <div><dt className="text-muted-foreground">Valor por pessoa</dt><dd className="font-medium">{brl(trip.price_per_person_cents)}</dd></div>
          <div><dt className="text-muted-foreground">Slug</dt><dd className="font-mono text-xs">{trip.slug}</dd></div>
        </dl>
      </div>
    </div>
  )
}
