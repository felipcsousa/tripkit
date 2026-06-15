import * as React from "react"
import Link from "next/link"

import { cn } from "@/lib/utils"

type PanelActionLinkProps = {
  href: string
  children: React.ReactNode
  disabled?: boolean
  className?: string
}

const baseClassName =
  "rounded-sm text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"

export function PanelActionLink({
  href,
  children,
  disabled = false,
  className,
}: PanelActionLinkProps) {
  if (disabled) {
    return (
      <span
        aria-disabled="true"
        tabIndex={-1}
        className={cn(baseClassName, "cursor-not-allowed", className)}
      >
        {children}
      </span>
    )
  }

  return (
    <Link href={href} className={cn(baseClassName, className)}>
      {children}
    </Link>
  )
}
