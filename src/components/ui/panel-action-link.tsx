import * as React from "react"
import Link from "next/link"

import { cn } from "@/lib/utils"

type PanelActionLinkProps = {
  href: string
  children: React.ReactNode
  disabled?: boolean
  className?: string
  /**
   * Stable `data-testid` forwarded onto the rendered link/span. Added
   * minimally to support the operational-onboarding panel (slice B);
   * existing callers do not pass it and are unaffected.
   */
  "data-testid"?: string
}

const baseClassName =
  "rounded-sm text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"

export function PanelActionLink({
  href,
  children,
  disabled = false,
  className,
  "data-testid": dataTestId,
}: PanelActionLinkProps) {
  if (disabled) {
    return (
      <span
        aria-disabled="true"
        tabIndex={-1}
        data-testid={dataTestId}
        className={cn(baseClassName, "cursor-not-allowed", className)}
      >
        {children}
      </span>
    )
  }

  return (
    <Link href={href} data-testid={dataTestId} className={cn(baseClassName, className)}>
      {children}
    </Link>
  )
}
