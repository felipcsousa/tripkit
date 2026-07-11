import { cn } from "@/lib/utils"
import type { ReactNode } from "react"

interface PanelProps {
  title?: ReactNode
  description?: ReactNode
  counter?: ReactNode
  action?: ReactNode
  children: ReactNode
  className?: string
  bodyClassName?: string
  flush?: boolean
}

export function Panel({ title, description, counter, action, children, className, bodyClassName, flush = false }: PanelProps) {
  const hasHeader = title || counter || action || description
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
            "flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-border-subtle px-5 py-3",
            !flush && "md:px-0"
          )}
        >
          <div className="flex min-w-0 items-baseline gap-2">
            {title && (
              <h2 className="text-[15px] font-semibold tracking-tight text-foreground">
                {title}
              </h2>
            )}
            {counter && (
              <span data-testid="panel-counter" className="text-xs tabular-nums text-muted-foreground">{counter}</span>
            )}
          </div>
          {action && (
            <div
              data-slot="panel-action"
              className="ml-auto flex shrink-0 items-center justify-end gap-3"
            >
              {action}
            </div>
          )}
          {description && (
            <p className="basis-full text-xs text-muted-foreground">{description}</p>
          )}
        </header>
      )}
      <div className={cn("px-5 py-4", !flush && "md:px-0", bodyClassName)}>{children}</div>
    </section>
  )
}
