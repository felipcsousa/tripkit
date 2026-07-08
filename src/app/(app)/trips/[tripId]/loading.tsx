import { Skeleton } from "@/components/ui/skeleton"

/**
 * Trip detail loading skeleton.
 *
 * Mirrors only `trips/[tripId]/page.tsx` content — the three
 * `<section>` blocks of `<TripSummaryTab>`:
 *  1. Hero / ocupação block (eyebrow + large mono value + Fraunces
 *     italic context + side column with optional `InsightCallout`)
 *  2. Distribution block (section title + 5 row skeletons matching
 *     `LEAD_STAGES.length`)
 *  3. Actions + Status da viagem `Panel` block
 *
 * Per Next.js `loading.md`, the Suspense boundary wraps `page.tsx`
 * only — the sibling `layout.tsx` (which renders the editorial
 * header and the tab row) is OUTSIDE that boundary and renders
 * immediately. **No header / tab scaffolding appears in this file.**
 *
 * Every `Skeleton` carries `data-skeleton="block"` via the
 * primitive's default (see `src/components/ui/skeleton.tsx`).
 */
export default function Loading() {
  return (
    <>
      {/* 1. Hero / ocupação block */}
      <section className="grid grid-cols-1 gap-8 border-t border-border-hairline py-8 md:grid-cols-[1.3fr_1fr] md:gap-12 md:py-10">
        <div>
          <Skeleton className="h-3 w-20" />
          <div className="mt-2.5 flex items-baseline gap-4">
            <Skeleton className="h-20 w-48" />
            <Skeleton className="h-6 w-56" />
          </div>
          <div className="mt-3 max-w-md space-y-2">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/4" />
          </div>
        </div>
        {/* Optional InsightCallout column (always emitted; page renders
            it conditionally on `perdidosCount > 0` — the test tolerates
            ±1 block here.) */}
        <div className="space-y-3">
          <Skeleton className="h-3 w-32" />
          <Skeleton className="h-6 w-full" />
          <Skeleton className="h-4 w-full" />
        </div>
      </section>

      {/* 2. Distribution block */}
      <section className="border-t border-border-hairline py-8 md:py-10">
        <Skeleton className="mb-5 h-6 w-56" />
        <div>
          {Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className="border-t border-border-hairline py-3 first:border-t-0"
            >
              <Skeleton className="h-9 w-full" />
            </div>
          ))}
        </div>
      </section>

      {/* 3. Actions + Status da viagem Panel block */}
      <section className="grid grid-cols-1 gap-8 border-t border-border-hairline py-8 md:grid-cols-[1fr_320px] md:gap-12 md:py-10">
        <div>
          <div className="flex flex-wrap gap-2.5">
            {Array.from({ length: 2 }).map((_, i) => (
              <Skeleton key={i} className="h-11 w-44 rounded-lg" />
            ))}
          </div>
        </div>
        <Skeleton className="h-48 w-full rounded-2xl" />
      </section>
    </>
  )
}
