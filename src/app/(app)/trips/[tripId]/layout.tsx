import { notFound } from "next/navigation"
import { getTripGroup } from "@/domains/trips/services/trip-groups"
import { getStats } from "@/domains/leads/services/submissions"
import { NavTabs, type NavTabItem } from "@/components/ui/nav-tabs"
import { TripEditorialHeader } from "./_components/trip-editorial-header"

export default async function TripLayout({ children, params }: {
  children: React.ReactNode
  params: Promise<{ tripId: string }>
}) {
  const { tripId } = await params
  const trip = await getTripGroup(tripId)
  if (!trip) notFound()

  const stats = await getStats(tripId).catch(() => ({
    total: 0,
    won: 0,
    conversionRate: 0,
    partySizeSum: 0,
  }))

  const items: NavTabItem[] = [
    { href: `/trips/${tripId}`, label: "Resumo", exact: true },
    {
      href: `/trips/${tripId}/submissions`,
      label: "Interessados",
      // NavTabs owns the positive-display guard (`count > 0`); passing
      // the raw count keeps the call site free of redundant branches.
      count: stats.total,
    },
    { href: `/trips/${tripId}/form`, label: "Formulário público" },
    { href: `/trips/${tripId}/settings`, label: "Editar" },
  ]

  return (
    <div className="space-y-6">
      <TripEditorialHeader trip={trip} />
      <NavTabs items={items} ariaLabel="Seções da viagem" layoutId="trip-tabs-active" />
      {children}
    </div>
  )
}
