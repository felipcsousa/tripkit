import Link from "next/link"
import { notFound } from "next/navigation"
import { getTripGroup } from "@/domains/trips/services/trip-groups"
import { TripHeader } from "@/components/trips/trip-header"
import { cn } from "@/lib/utils"

export default async function TripLayout({ children, params }: {
  children: React.ReactNode
  params: Promise<{ tripId: string }>
}) {
  const { tripId } = await params
  const trip = await getTripGroup(tripId)
  if (!trip) notFound()

  return (
    <div className="space-y-6">
      <TripHeader trip={trip} />
      <nav className="-mx-1 flex gap-1 overflow-x-auto border-b border-border px-1">
        {[
          { href: `/trips/${tripId}`, label: "Resumo" },
          { href: `/trips/${tripId}?tab=form`, label: "Formulário público" },
          { href: `/trips/${tripId}?tab=submissions`, label: "Submissões" },
          { href: `/trips/${tripId}?tab=settings`, label: "Configurações" },
        ].map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "inline-flex h-10 items-center rounded-t-md px-3 text-sm font-medium transition-colors",
              "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
            )}
          >
            {item.label}
          </Link>
        ))}
      </nav>
      {children}
    </div>
  )
}
