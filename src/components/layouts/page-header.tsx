import * as React from "react"

type PageHeaderProps = {
  title?: React.ReactNode
  description?: React.ReactNode
  primaryAction?: React.ReactNode
  secondaryAction?: React.ReactNode
  meta?: React.ReactNode
  hidePrimaryAction?: boolean
}

export function PageHeader({
  title,
  description,
  primaryAction,
  secondaryAction,
  meta,
  hidePrimaryAction = false,
}: PageHeaderProps) {
  const showPrimaryAction = !hidePrimaryAction && primaryAction !== undefined
  const hasActions = showPrimaryAction || secondaryAction !== undefined

  return (
    <header className="flex flex-wrap items-start justify-between gap-3 md:gap-4">
      <div className="min-w-0 flex-1">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {description !== undefined && (
          <p className="mt-1 text-sm text-muted-foreground max-w-2xl">{description}</p>
        )}
      </div>
      {hasActions && (
        <div className="flex flex-wrap items-center gap-2">
          {showPrimaryAction && primaryAction}
          {secondaryAction}
        </div>
      )}
      {meta !== undefined && <div className="mt-3 w-full">{meta}</div>}
    </header>
  )
}
