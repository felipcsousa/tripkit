"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import { useIsMobile } from "@/hooks/use-is-mobile"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog"

interface ResponsiveConfirmProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title?: React.ReactNode
  description?: React.ReactNode
  /**
   * Apply the destructive border (`border border-destructive/30`) to the
   * confirm surface. Reserving red borders for delete-class actions is
   * part of the One Voice Rule (`docs/design.md` §2): a reversible
   * action must not carry destructive chrome even when the surface
   * itself uses a confirm motif.
   */
  destructive?: boolean
  showCloseButton?: boolean
  /**
   * Extra classes forwarded to the underlying dialog/sheet surface.
   * Used sparingly — the primitive owns the placement and elevation.
   */
  contentClassName?: string
  /**
   * Scrim emphasis when this confirm stacks above another surface
   * (e.g. lead drawer). Prefer **dim** over blur: product register
   * treats blur as state, not glass decoration. `strong` = darker
   * veil, no extra blur.
   */
  scrim?: "default" | "strong"
  children: React.ReactNode
}

/** Stronger dim, kill glass blur — emphasis without glassmorphism. */
const STRONG_SCRIM =
  "bg-black/25 backdrop-blur-none supports-backdrop-filter:backdrop-blur-none"

/**
 * Deep module that owns the mobile/desktop surface choice for any
 * confirmation surface in the authenticated app. Single source of
 * truth: on mobile (or while `useIsMobile()` returns `undefined`
 * during SSR) the surface renders as a bottom sheet; on desktop it
 * renders as a centered dialog. Callers never pick the surface — that
 * decision is centralized so the IA (mobile = bottom drawer,
 * desktop = centered modal) holds across the whole tree.
 *
 * Built on the same Base UI Dialog primitive the existing Sheet
 * uses, just without side positioning. This replaces the old pattern
 * of hacking a Sheet's `md:!*` translate/translate classes to fake a
 * desktop dialog — that hack made ARIA semantics carry `role=dialog`
 * but produced desktop-only visual states that the Base UI engineers
 * never tested.
 *
 * Two ways to compose the header (mirrors `ResponsiveSurface`):
 *   - Default: pass `title`/`description` and ResponsiveConfirm
 *     renders the chrome header.
 *   - Escape hatch: omit the props, render
 *     `<ResponsiveConfirmHeader>` as a child for full header control.
 */
export function ResponsiveConfirm({
  open,
  onOpenChange,
  title,
  description,
  destructive = false,
  showCloseButton = true,
  contentClassName,
  scrim = "default",
  children,
}: ResponsiveConfirmProps) {
  const isMobile = useIsMobile()
  // `undefined` is treated like `true`: until hydration completes we
  // never want the desktop dialog to flash. After hydration the hook
  // resolves to a boolean.
  const isDesktop = isMobile === false
  const hasHeader = Boolean(title || description)
  const fullContentClassName = cn(
    contentClassName,
    destructive && "border border-destructive/30",
  )
  const overlayClassName = scrim === "strong" ? STRONG_SCRIM : undefined
  return (
    <div
      data-slot="responsive-confirm"
      data-destructive={destructive || undefined}
      data-scrim={scrim}
    >
      {isDesktop ? (
        <Dialog open={open} onOpenChange={onOpenChange}>
          <DialogContent
            className={fullContentClassName}
            showCloseButton={showCloseButton}
            overlayClassName={overlayClassName}
            {...(!hasHeader && { "aria-label": "Confirmação" })}
          >
            {(title || description) && (
              <ResponsiveConfirmHeader>
                {title ? <DialogTitle>{title}</DialogTitle> : null}
                {description ? (
                  <DialogDescription>{description}</DialogDescription>
                ) : null}
              </ResponsiveConfirmHeader>
            )}
            {children}
          </DialogContent>
        </Dialog>
      ) : (
        <Sheet open={open} onOpenChange={onOpenChange}>
          <SheetContent
            side="bottom"
            className={cn("rounded-t-2xl", fullContentClassName)}
            showCloseButton={showCloseButton}
            overlayClassName={overlayClassName}
            {...(!hasHeader && { "aria-label": "Confirmação" })}
          >
            {(title || description) && (
              <ResponsiveConfirmHeader>
                {title ? <SheetTitle>{title}</SheetTitle> : null}
                {description ? (
                  <SheetDescription>{description}</SheetDescription>
                ) : null}
              </ResponsiveConfirmHeader>
            )}
            {children}
          </SheetContent>
        </Sheet>
      )}
    </div>
  )
}

type ResponsiveConfirmSlotProps = React.ComponentProps<"div">

/**
 * Header band with the locked chrome separator. Matches the
 * responsive surface's Panel-header border token
 * (`border-b border-border-subtle`).
 *
 * Use this slot directly only when the confirm needs a custom header
 * (icon row, inline action, multi-line description, etc.). For the
 * common case of a plain title/description pair, prefer the `title`
 * and `description` props on `ResponsiveConfirm` so the chrome
 * header is built automatically.
 */
export function ResponsiveConfirmHeader({
  className,
  children,
  ...props
}: ResponsiveConfirmSlotProps) {
  return (
    <div
      data-slot="responsive-confirm-header"
      className={cn(
        "flex flex-col gap-0.5 border-b border-border-subtle p-4",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  )
}

/**
 * Body container. Defaults to horizontal padding 1rem and bottom
 * padding 1rem so consumers can drop content straight in. Use
 * `className` to override (e.g. when the consumer needs no padding).
 */
export function ResponsiveConfirmBody({
  className,
  children,
  ...props
}: ResponsiveConfirmSlotProps) {
  return (
    <div
      data-slot="responsive-confirm-body"
      className={cn("px-4 pb-4", className)}
      {...props}
    >
      {children}
    </div>
  )
}

/**
 * Sticky footer reserved for sticky CTAs. Pins to the bottom of the
 * surface (`mt-auto`) and adds safe-area bottom inset so the CTA
 * never sits underneath the iOS home indicator.
 *
 * Intentionally has NO `border-t` — `docs/design.md` §6 reserves
 * hairlines for editorial content sections only. Action footers
 * must use margin-based separation (`gap-2`) so destructive zones
 * and save bars don't flatten into the same visual language as
 * content sections.
 */
export function ResponsiveConfirmFooter({
  className,
  children,
  ...props
}: ResponsiveConfirmSlotProps) {
  return (
    <div
      data-slot="responsive-confirm-footer"
      className={cn(
        "mt-auto flex flex-col gap-2 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  )
}
