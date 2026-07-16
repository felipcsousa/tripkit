import type { ReactNode } from "react"
import { MonoText } from "@/components/ui/mono-text"

type CustomerPanelHeaderProps = {
  title: string
  /** Already-formatted counter label, e.g. "2 inscrições" or "2 interesses". Rendered mono. */
  counter?: string
  action?: ReactNode
}

/**
 * Shared section chrome for Customer 360 panels (title + mono counter + action).
 * Keeps hairline sections consistent without copy-pasted header markup.
 */
export function CustomerPanelHeader({
  title,
  counter,
  action,
}: CustomerPanelHeaderProps) {
  return (
    <header className="flex flex-wrap items-baseline justify-between gap-2">
      <div className="flex items-baseline gap-2">
        <h2 className="text-[15px] font-semibold tracking-tight text-foreground">
          {title}
        </h2>
        {counter !== undefined && (
          <MonoText
            data-testid="panel-counter"
            className="text-xs text-muted-foreground"
          >
            {counter}
          </MonoText>
        )}
      </div>
      {action}
    </header>
  )
}
