import { cn } from "@/lib/utils"
import type { ReactNode } from "react"

interface PanelProps {
  /**
   * Header title rendered as an `<h2>`. Optional.
   */
  title?: ReactNode
  /**
   * Inline counter rendered next to the title, e.g. a list count.
   */
  counter?: ReactNode
  /**
   * Header action slot. When the action is interactive, the caller MUST
   * pass a `PanelActionLink` (or a real `next/link` link) — never a raw
   * `href="#"` placeholder. If the destination is not yet implemented,
   * pass a `PanelActionLink` with `disabled` so it renders as a
   * non-interactive `<span aria-disabled="true">` with no href. Static
   * headers may pass a non-interactive node.
   */
  action?: ReactNode
  children: ReactNode
  className?: string
  bodyClassName?: string
}

export function Panel({ title, counter, action, children, className, bodyClassName }: PanelProps) {
  const hasHeader = title || counter || action
  return (
    <section
      className={cn(
        "rounded-2xl bg-card md:px-6",
        className
      )}
    >
      {hasHeader && (
        <header className="flex items-baseline justify-between border-b border-border-subtle px-5 py-3 md:px-0">
          <div className="flex items-baseline gap-2">
            {title && (
              <h2 className="text-[15px] font-semibold tracking-tight text-foreground">
                {title}
              </h2>
            )}
            {counter && (
              <span className="text-xs tabular-nums text-muted-foreground">{counter}</span>
            )}
          </div>
          {action && <div className="flex items-center gap-3">{action}</div>}
        </header>
      )}
      <div className={cn("px-5 py-4 md:px-0", bodyClassName)}>{children}</div>
    </section>
  )
}
