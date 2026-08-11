import * as React from "react"

type HeadingTag = "h1" | "h2"

/**
 * Visual scale of the title. `"page"` is the default and matches the
 * pre-existing behavior — editorial Fraunces display H1 when `editorial`
 * is true, otherwise the default chrome H1.
 *
 * `"section"` is the smaller, section-level treatment used by child
 * headers under a layout-owned H1 (e.g. `/settings/messages` lives
 * under the `/settings` layout H1 `Configurações`; its PageHeader
 * renders as H2 with this scale so it reads as a sub-section, not a
 * competing page title). The heading tag (`as`) and description
 * behavior are independent of `scale` — semantics and copy stay
 * intact; only the typographic weight changes.
 */
type PageHeaderScale = "page" | "section"

type PageHeaderProps = {
  title?: React.ReactNode
  description?: React.ReactNode
  primaryAction?: React.ReactNode
  secondaryAction?: React.ReactNode
  meta?: React.ReactNode
  hidePrimaryAction?: boolean
  editorial?: boolean
  /**
   * Heading tag for the title. Defaults to `"h1"`. Pass `"h2"` when the
   * page already has an H1 owned by its parent layout (e.g. the
   * `/settings` layout owns the `Configurações` H1, so a sub-page
   * section like Mensagens renders its PageHeader as H2).
   *
   * The visual class list (editorial vs chrome vs section) is
   * independent of the level — when `editorial` is true, the
   * Fraunces `text-5xl` weight is preserved regardless of `as`.
   */
  as?: HeadingTag
  /**
   * Visual scale of the title. Defaults to `"page"` (editorial or
   * chrome H1). Pass `"section"` when the title sits under a
   * layout-owned H1 and should read as a sub-section header — the
   * child title becomes a smaller Manrope weight while the heading
   * tag (`as`) still controls the H2/H3 semantics.
   */
  scale?: PageHeaderScale
}

export function PageHeader({
  title,
  description,
  primaryAction,
  secondaryAction,
  meta,
  hidePrimaryAction = false,
  editorial = false,
  as = "h1",
  scale = "page",
}: PageHeaderProps) {
  const showPrimaryAction = !hidePrimaryAction && primaryAction !== undefined
  const hasActions = showPrimaryAction || secondaryAction !== undefined

  const titleClassName =
    scale === "section"
      ? "text-base font-semibold tracking-tight"
      : editorial
        ? "font-display text-5xl font-normal tracking-tight"
        : "text-2xl font-semibold tracking-tight"
  const TitleTag = as

  return (
    <header className="flex flex-wrap items-start justify-between gap-3 md:gap-4">
      <div className="min-w-0 flex-1">
        <TitleTag className={titleClassName}>{title}</TitleTag>
        {description !== undefined && (
          // `<div>` (not `<p>`) so block-level children — e.g. the
          // CustomerNextActionBlock / InsightCallout on the /travelers/[id]
          // 360 — render as valid HTML. Earlier <p> wrapping produced
          // "<aside> cannot be a descendant of <p>" hydration errors
          // (dogfood 2026-07-16).
          <div className="mt-1 text-sm text-muted-foreground max-w-2xl">
            {description}
          </div>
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
