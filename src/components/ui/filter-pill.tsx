import { cn } from "@/lib/utils"

interface FilterPillProps {
  active: boolean
  onClick: () => void
  children: React.ReactNode
  className?: string
}

/**
 * Minimal filter pill primitive. Outline at rest, foreground-active.
 *
 * Tokens: `border-border bg-card text-muted-foreground` (rest) ↔
 * `bg-foreground text-background` (active). The chip handles its own
 * 44x44 mobile touch target via `min-h-11 md:min-h-9` and shares the
 * design system's yellow focus ring (`focus-visible:ring-ring`).
 *
 * Use for grouped, mutually-exclusive filter affordances (Recebíveis
 * status chips, Interessados status/source chips).
 */
export function FilterPill({ active, onClick, children, className }: FilterPillProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 py-2 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:min-h-9 md:px-3 md:py-1",
        active
          ? "bg-foreground text-background"
          : "border border-border bg-card text-muted-foreground hover:border-foreground/40 hover:text-foreground",
        className
      )}
    >
      {children}
    </button>
  )
}