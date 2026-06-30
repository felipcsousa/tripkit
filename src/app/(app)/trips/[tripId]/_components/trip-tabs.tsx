import { NavTabs, type NavTabItem } from "@/components/ui/nav-tabs"

export function TripTabs({ tripId }: { tripId: string }) {
  const items: NavTabItem[] = [
    { href: `/trips/${tripId}`, label: "Resumo", exact: true },
    { href: `/trips/${tripId}/settings`, label: "Detalhes" },
    { href: `/trips/${tripId}/form`, label: "Formulário público" },
    { href: `/trips/${tripId}/submissions`, label: "Interessados" },
  ]

  return <NavTabs items={items} ariaLabel="Seções da viagem" layoutId="trip-tabs-active" />
}
