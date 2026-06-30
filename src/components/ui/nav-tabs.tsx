"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { motion, useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

export interface NavTabItem {
  href: string
  label: string
  /** When true, the tab is active only on an exact pathname match (use for index routes). */
  exact?: boolean
  icon?: React.ComponentType<{ className?: string }>
}

interface NavTabsProps {
  items: NavTabItem[]
  ariaLabel: string
  className?: string
  /** Shared layoutId for the sliding active indicator. Override when multiple NavTabs mount together. */
  layoutId?: string
}

/**
 * Route-based navigation tabs. Each tab is an anchor (deep-linkable, SSR-safe,
 * back-button friendly) using `aria-current="page"` — the correct semantics for
 * navigation, not `aria-selected` (which is for in-place tabpanels).
 *
 * The active indicator slides between tabs via a shared motion `layoutId`.
 * Under `prefers-reduced-motion`, the indicator renders without animation.
 */
export function NavTabs({ items, ariaLabel, className, layoutId = "nav-tabs-active" }: NavTabsProps) {
  const pathname = usePathname()
  const reduce = useReducedMotion()

  const isActive = (item: NavTabItem) =>
    item.exact
      ? pathname === item.href
      : pathname === item.href || pathname.startsWith(item.href + "/")

  return (
    <nav
      className={cn("-mx-1 flex gap-1 overflow-x-auto border-b border-border px-1", className)}
      aria-label={ariaLabel}
    >
      <ul className="flex gap-1">
        {items.map((item) => {
          const active = isActive(item)
          const Icon = item.icon
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative inline-flex h-10 items-center gap-1.5 rounded-t-lg border-b-2 px-3 text-sm font-medium transition-colors",
                  active
                    ? "border-primary text-foreground"
                    : "border-transparent text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                )}
              >
                {Icon && <Icon className="size-4" />}
                {item.label}
                {active && (
                  reduce ? (
                    <span className="absolute inset-x-0 bottom-0 h-0.5 bg-primary" />
                  ) : (
                    <motion.span
                      layoutId={layoutId}
                      className="absolute inset-x-0 bottom-0 h-0.5 bg-primary"
                      transition={{ type: "spring", stiffness: 400, damping: 30 }}
                    />
                  )
                )}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
