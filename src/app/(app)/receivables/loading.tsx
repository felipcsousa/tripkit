import { Skeleton } from "@/components/ui/skeleton"
import { ReceivablesSkeleton } from "./_components/receivables-skeleton"

/**
 * Receivables loading skeleton.
 *
 * Mirrors `receivables/page.tsx` + `ReceivablesSkeleton`:
 *  1. `PageHeader` (title + description)
 *  2. `ReceivablesHero` — three tiles (label + value + helper)
 *  3. Mobile cards — four placeholders matching `ReceivablesCards`
 *     inside the breakpoint-hidden block
 *  4. Desktop rows — five skeletons matching `ReceivablesTable` rows
 *     inside the breakpoint-shown block
 *
 * Every `Skeleton` in this file and in `_components/receivables-
 * skeleton.tsx` carries `data-skeleton="block"` via the primitive's
 * default (see `src/components/ui/skeleton.tsx`).
 */
export default function ReceivablesLoading() {
  return (
    <div className="space-y-6 md:space-y-7">
      <div className="space-y-2">
        {/* Editorial title (font-display text-5xl ≈ 48px). Mirrors
            the live `PageHeader editorial` H1 height. */}
        <Skeleton className="h-12 w-40" />
        <Skeleton className="h-4 w-72" />
      </div>
      <ReceivablesSkeleton />
    </div>
  )
}
