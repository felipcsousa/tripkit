"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"

type TabItem = {
  href: string
  label: string
  exact?: boolean
  count?: number
}

export function TripTabs({
  tripId,
  interessadosCount,
}: {
  tripId: string
  interessadosCount?: number
}) {
  const pathname = usePathname()

  const items: TabItem[] = [
    { href: `/trips/${tripId}`, label: "Resumo", exact: true },
    { href: `/trips/${tripId}/settings`, label: "Detalhes" },
    { href: `/trips/${tripId}/form`, label: "Formulário público" },
    { href: `/trips/${tripId}/submissions`, label: "Interessados", count: interessadosCount },
  ]

  const isActive = (item: TabItem) =>
    item.exact
      ? pathname === item.href
      : pathname === item.href || pathname.startsWith(item.href + "/")

  return (
    <nav
      className="-mx-1 flex gap-1 overflow-x-auto border-b border-border-hairline px-1"
      aria-label="Seções da viagem"
    >
      <ul className="flex gap-1">
        {items.map((item) => {
          const active = isActive(item)
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative inline-flex h-10 items-center gap-1.5 border-b-2 px-3 text-sm transition-colors",
                  active
                    ? "border-foreground font-semibold text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                )}
              >
                {item.label}
                {item.count !== undefined && item.count > 0 && (
                  <span className="font-mono text-xs text-muted-foreground">
                    · {item.count}
                  </span>
                )}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
