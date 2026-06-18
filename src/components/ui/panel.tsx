import { cn } from "@/lib/utils"
import type { ReactNode } from "react"

interface PanelProps {
  title?: ReactNode
  counter?: ReactNode
  action?: ReactNode
  children: ReactNode
  className?: string
  bodyClassName?: string
  flush?: boolean
}

export function Panel({ title, counter, action, children, className, bodyClassName, flush = false }: PanelProps) {
  const hasHeader = title || counter || action
  return (
    <section
      className={cn(
        "rounded-2xl bg-card",
        !flush && "md:px-6",
        className
      )}
    >
      {hasHeader && (
        <header
          className={cn(
            "flex items-baseline justify-between border-b border-border-subtle px-5 py-3",
            !flush && "md:px-0"
          )}
        >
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
      <div className={cn("px-5 py-4", !flush && "md:px-0", bodyClassName)}>{children}</div>
    </section>
  )
}
