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

type SheetSide = "top" | "right" | "bottom" | "left"

interface ResponsiveSurfaceProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /**
   * Default chrome path. When provided, `ResponsiveSurface` renders a
   * `ResponsiveSurfaceHeader` (with the locked chrome divider) and a
   * `SheetTitle` inside it. This is the canonical header composition
   * — most callers should pass `title` and stop.
   *
   * Escape hatch: when omitted, callers can compose a fully custom
   * header by passing `<ResponsiveSurfaceHeader>` as a child and
   * including `<SheetTitle>` themselves (or choosing not to render
   * one, e.g. when the body already provides a heading). The
   * `ResponsiveSurfaceHeader` slot then gives access to the locked
   * chrome border token (`border-border-subtle`) without re-
   * implementing the divider. Use this path only when the surface
   * needs a non-trivial header (a custom icon row, a multi-line
   * description, an inline action, etc.).
   */
  title?: React.ReactNode
  description?: React.ReactNode
  showCloseButton?: boolean
  /**
   * Extra classes forwarded to `SheetContent`. The form-builder's
   * palettes rely on `p-0 gap-0` to control their own internal padding,
   * which is why this seam exists.
   */
  contentClassName?: string
  children: React.ReactNode
}

/**
 * Deep module that owns the mobile/desktop surface choice for any
 * drawer/sheet/modal interaction in the authenticated app. The single
 * source of truth: on mobile (or while `useIsMobile()` returns
 * `undefined` during SSR), the surface renders as a bottom sheet; on
 * desktop it renders as a right-side sheet. Callers never pick the
 * side themselves — that decision is centralized here so the IA
 * (mobile = bottom drawer, desktop = side panel) holds across the
 * whole tree.
 *
 * Two ways to compose the header (see `title` prop JSDoc for details):
 *   - Default: pass `title` and let ResponsiveSurface render the
 *     locked chrome header.
 *   - Escape hatch: omit `title`, render `<ResponsiveSurfaceHeader>`
 *     as a child for full header control.
 *
 * AGENTS.md "Mobile UX" requires a nullable mobile hook that returns
 * `undefined` during SSR to avoid hidden DOM bloat from `md:hidden`.
 * When the hook returns `undefined` we default to the mobile shape so
 * the page never flashes the desktop variant during hydration.
 */
export function ResponsiveSurface({
  open,
  onOpenChange,
  title,
  description,
  showCloseButton,
  contentClassName,
  children,
}: ResponsiveSurfaceProps) {
  const isMobile = useIsMobile()
  // `undefined` is treated like `true`: until hydration completes we
  // never want the desktop shell to flash. After hydration, the hook
  // resolves to a boolean.
  const computedSide: SheetSide = isMobile === false ? "right" : "bottom"
  return (
    <div data-slot="responsive-surface" data-side={computedSide}>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent
          side={computedSide}
          className={contentClassName}
          showCloseButton={showCloseButton}
        >
          {(title || description) && (
            <ResponsiveSurfaceHeader>
              {title ? <SheetTitle>{title}</SheetTitle> : null}
              {description ? <SheetDescription>{description}</SheetDescription> : null}
            </ResponsiveSurfaceHeader>
          )}
          {children}
        </SheetContent>
      </Sheet>
    </div>
  )
}

interface ResponsiveSurfaceSlotProps extends React.ComponentProps<"div"> {
  children: React.ReactNode
}

/**
 * Header band with the locked chrome separator. Defaults match
 * `SheetHeader` (padding 1rem, column gap) plus the Panel-header border
 * token (`border-b border-border-subtle`). The sheet header is chrome,
 * not an editorial content section, so it uses `-subtle` — `docs/design.md`
 * §6 reserves `-hairline` for editorial content sections only.
 *
 * Use this slot directly only when the surface needs a custom header
 * (icon row, inline action, multi-line description, etc.). For the
 * common case of a plain title, prefer the `title` prop on
 * `ResponsiveSurface` so the chrome header is built automatically.
 */
export function ResponsiveSurfaceHeader({
  className,
  children,
  ...props
}: ResponsiveSurfaceSlotProps) {
  return (
    <div
      data-slot="responsive-surface-header"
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
export function ResponsiveSurfaceBody({
  className,
  children,
  ...props
}: ResponsiveSurfaceSlotProps) {
  return (
    <div
      data-slot="responsive-surface-body"
      className={cn("px-4 pb-4", className)}
      {...props}
    >
      {children}
    </div>
  )
}

/**
 * Sticky footer reserved for sticky CTAs. Pins to the bottom of the
 * sheet (`mt-auto`), carries a top hairline divider, and adds safe-area
 * bottom inset so the CTA never sits underneath the iOS home indicator.
 */
export function ResponsiveSurfaceFooter({
  className,
  children,
  ...props
}: ResponsiveSurfaceSlotProps) {
  return (
    <div
      data-slot="responsive-surface-footer"
      className={cn(
        "mt-auto flex flex-col gap-2 border-t border-border bg-card/50 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  )
}
