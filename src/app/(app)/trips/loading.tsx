import { Skeleton } from "@/components/ui/skeleton"

/**
 * Trips list loading skeleton.
 *
 * Mirrors `trips/page.tsx` + `views/trips/list/TripsList.tsx`
 * block-by-block:
 *  1. `PageHeader` (title + description + primary action)
 *  2. Mobile card stack — `space-y-3 md:hidden` wrapping 3
 *     mobile-card-shaped rows (avatar + name + destination/date),
 *     matching `TripSummary variant="mobile-card"`.
 *  3. Desktop list container — `hidden ... md:block` wrapping:
 *     - a column-header skeleton row (Nome · Destino · Datas ·
 *       Status · Vagas · Valor)
 *     - 3 list-row-shaped trip rows, hairline-separated
 *
 * The rounded-full skeletons in each desktop row are per-row
 * status-badge placeholders, not a filter chip row.
 *
 * Every `Skeleton` carries `data-skeleton="block"` via the
 * primitive's default (see `src/components/ui/skeleton.tsx`).
 */
export default function TripsLoading() {
  return (
    <div className="space-y-6">
      {/* PageHeader */}
      <div className="flex flex-wrap items-start justify-between gap-3 md:gap-4">
        <div className="min-w-0 flex-1 space-y-2">
          <Skeleton className="h-7 w-28" />
          <Skeleton className="h-4 w-64" />
        </div>
        <Skeleton className="h-11 w-36 rounded-lg" />
      </div>

      {/* Mobile card stack — mirrors TripsList's
          `<div className="space-y-3 md:hidden">` outer wrapper
          holding 3 `TripSummary variant="mobile-card"` rows. Each
          mobile card is a flat rounded-xl/border/bg-card surface
          (no shadow) with an avatar, a title line, and a destination
          + dates sub-block. */}
      <div className="space-y-3 md:hidden">
        {Array.from({ length: 3 }).map((_, i) => (
          <div
            key={i}
            className="flex items-center gap-3 rounded-xl border border-border bg-card p-4"
          >
            <Skeleton className="size-10 shrink-0 rounded-lg" />
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3 w-2/3" />
            </div>
          </div>
        ))}
      </div>

      {/* Desktop list container — mirrors TripsList's actual
          `hidden ... md:block` outer wrapper. Wraps a column-header
          row + 3 list-row-shaped rows, hairline-separated. */}
      <div className="hidden overflow-hidden rounded-lg border border-border bg-card md:block">
        {/* Column-header skeleton row (Nome / Destino / Datas /
            Status / Vagas / Valor), matching the live header grid
            template. */}
        <div className="grid grid-cols-[1.5fr_1fr_1fr_auto_auto_auto] items-center gap-3 border-b border-border-subtle px-4 py-2">
          <Skeleton className="h-3 w-12" />
          <Skeleton className="h-3 w-16" />
          <Skeleton className="h-3 w-12" />
          <Skeleton className="h-3 w-14" />
          <Skeleton className="h-3 w-10" />
          <Skeleton className="h-3 w-10" />
        </div>

        {/* 3 list-row-shaped trip skeletons, hairline-separated. */}
        {Array.from({ length: 3 }).map((_, i) => (
          <div
            key={i}
            className="grid grid-cols-[1.5fr_1fr_1fr_auto_auto_auto] items-center gap-3 border-t border-border-hairline px-4 py-3 first:border-t-0"
          >
            <div className="flex items-center gap-3">
              <Skeleton className="size-10 shrink-0 rounded-lg" />
              <div className="min-w-0 flex-1 space-y-2">
                <Skeleton className="h-4 w-44" />
                <Skeleton className="h-3 w-56" />
              </div>
            </div>
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-5 w-20 rounded-full" />
            <Skeleton className="h-4 w-12" />
            <Skeleton className="h-4 w-20" />
          </div>
        ))}
      </div>
    </div>
  )
}
