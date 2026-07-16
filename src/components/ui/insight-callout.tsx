import * as React from "react"
import { cn } from "@/lib/utils"

type InsightCalloutProps = {
  label: string
  headline: React.ReactNode
  children?: React.ReactNode
  action?: React.ReactNode
  className?: string
  "data-testid"?: string
}

export function InsightCallout({
  label,
  headline,
  children,
  action,
  className,
  "data-testid": dataTestId,
}: InsightCalloutProps) {
  return (
    <aside
      data-testid={dataTestId}
      className={cn(
        "bg-accent-terracota-soft p-5 md:p-6",
        className
      )}
    >
      <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-accent-terracota">
        {label}
      </div>
      <div className="font-display mt-2 text-xl font-normal leading-tight md:text-2xl">
        {headline}
      </div>
      {children !== undefined && (
        <div className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {children}
        </div>
      )}
      {action !== undefined && <div className="mt-4">{action}</div>}
    </aside>
  )
}
