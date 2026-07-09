import * as React from "react"
import { cn } from "@/lib/utils"

/**
 * Canonical directory-table chrome (docs/design.md + /trips list-row).
 * Hairline / flat on cream — never a card shell.
 */

export const directoryTableHeaderRowClassName =
  "grid items-center gap-3 border-b border-border-subtle px-4 py-2 text-xs font-medium uppercase tracking-wide text-muted-foreground"

export const directoryTableRowClassName =
  "grid items-center gap-3 rounded-md px-4 py-3 transition-colors hover:bg-row-hover focus-within:bg-row-hover"

/** Mobile stack: hairline separators instead of bg-card cards. */
export const directoryMobileStackClassName = "md:hidden"

export const directoryMobileItemClassName =
  "flex items-center gap-3 border-t border-border-hairline py-3.5 first:border-t-0 transition-colors hover:bg-row-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"

export type DirectoryColumn = {
  key: string
  label: string
  align?: "left" | "right"
  className?: string
}

type DirectoryTableProps = {
  "aria-label": string
  className?: string
  children: React.ReactNode
}

/**
 * Desktop directory table surface. Parent should apply `hidden md:block`
 * when pairing with a mobile stack.
 */
export function DirectoryTable({
  "aria-label": ariaLabel,
  className,
  children,
}: DirectoryTableProps) {
  return (
    <div
      role="table"
      aria-label={ariaLabel}
      className={cn("text-sm", className)}
    >
      {children}
    </div>
  )
}

type DirectoryTableHeaderProps = {
  columns: DirectoryColumn[]
  /** Tailwind grid-template-columns, e.g. grid-cols-[1.5fr_1fr_auto] */
  gridClassName: string
  className?: string
}

export function DirectoryTableHeader({
  columns,
  gridClassName,
  className,
}: DirectoryTableHeaderProps) {
  return (
    <div
      role="row"
      className={cn(directoryTableHeaderRowClassName, gridClassName, className)}
    >
      {columns.map((col) => (
        <div
          key={col.key}
          role="columnheader"
          className={cn(
            col.align === "right" && "text-right",
            col.className,
          )}
        >
          {col.label}
        </div>
      ))}
    </div>
  )
}

type DirectoryMobileStackProps = {
  className?: string
  children: React.ReactNode
}

export function DirectoryMobileStack({
  className,
  children,
}: DirectoryMobileStackProps) {
  return (
    <div className={cn(directoryMobileStackClassName, className)}>
      {children}
    </div>
  )
}

/**
 * Shared ActionList shell for dense CRM rows (submissions). Not a column
 * grid — same hairline rhythm and hover as directory rows so the product
 * feels one family.
 */
export const actionListClassName = "border-t border-border-hairline"

export const actionListRowClassName =
  "flex items-center gap-2 border-b border-border-hairline px-4 py-3 last:border-0 transition-colors hover:bg-row-hover"
