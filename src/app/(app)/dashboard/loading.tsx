import { Skeleton } from "@/components/ui/skeleton"

/**
 * Dashboard loading skeleton.
 *
 * Mirrors `dashboard/page.tsx` + `_components/dashboard-active-content.tsx`
 * block-by-block:
 *  1. `PageHeader` (title + description + actions)
 *  2. `InsightCallout` — always emitted (page renders it conditionally
 *     on `wonWithoutPlanCount > 0`; the test tolerates ±1 block.)
 *  3. `DashboardHeroMetric` — HeroMetric value + italic context +
 *     dark/link actions + 2 supporting stats
 *  4. `DashboardChecklist` — section title + counter + N step rows
 *  5. `DashboardTripsPipeline` — "Suas viagens" heading + N trip rows
 *     + "Pipeline" heading + N bar rows
 *
 * Every `Skeleton` carries `data-skeleton="block"` via the primitive's
 * default (see `src/components/ui/skeleton.tsx`).
 */
export default function DashboardLoading() {
  return (
    <div className="space-y-6 md:space-y-8">
      {/* PageHeader */}
      <div className="flex flex-wrap items-start justify-between gap-3 md:gap-4">
        <div className="min-w-0 flex-1 space-y-2">
          {/* Editorial title (font-display text-5xl ≈ 48px). Mirrors
              the live `PageHeader editorial` H1 height. */}
          <Skeleton className="h-12 w-40" />
          <Skeleton className="h-4 w-72" />
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-11 w-11 rounded-lg md:h-9 md:w-9" />
          <Skeleton className="h-11 w-40 rounded-lg" />
        </div>
      </div>

      {/* InsightCallout (always emitted; page renders it conditionally) */}
      <div className="border-t border-border-hairline py-6 md:py-8">
        <div className="space-y-3">
          <Skeleton className="h-3 w-40" />
          <Skeleton className="h-6 w-full max-w-md" />
          <Skeleton className="h-4 w-full max-w-2xl" />
        </div>
      </div>

      {/* Hero metric block: HeroMetric + 2 supporting stats + actions */}
      <div className="grid grid-cols-1 gap-8 py-8 md:grid-cols-[1.4fr_1fr] md:gap-12 md:py-10">
        <div>
          <Skeleton className="h-3 w-32" />
          <div className="mt-3 flex items-baseline gap-4">
            <Skeleton className="h-20 w-56" />
            <Skeleton className="h-6 w-48" />
          </div>
          <Skeleton className="mt-3 h-12 w-full max-w-md" />
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Skeleton className="h-11 w-36 rounded-lg" />
            <Skeleton className="h-11 w-44 rounded-lg" />
          </div>
        </div>
        <div className="flex flex-col gap-6 pt-2">
          {[0, 1].map((i) => (
            <div key={i}>
              <Skeleton className="h-3 w-28" />
              <Skeleton className="mt-2 h-8 w-32" />
              <Skeleton className="mt-2 h-3 w-40" />
            </div>
          ))}
        </div>
      </div>

      {/* DashboardChecklist (Passos pra fechar o mês) */}
      <section className="border-t border-border-hairline py-8 md:py-10">
        <div className="mb-4 flex items-baseline justify-between">
          <Skeleton className="h-6 w-56" />
          <Skeleton className="h-3 w-32" />
        </div>
        <div>
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="flex items-center gap-4 border-t border-border-hairline py-3.5 first:border-t-0"
            >
              <Skeleton className="h-4 w-8" />
              <Skeleton className="h-4 flex-1" />
              <Skeleton className="h-4 w-20" />
            </div>
          ))}
        </div>
      </section>

      {/* OperationalOnboardingPanel — slice E.1 parity (single next-action
          affordance; mirrors the panel rendered between the checklist and
          the trips pipeline in `dashboard-active-content.tsx`). Renders
          `null` when every milestone is complete — the panel itself has
          no skeleton in that branch, but the slot is reserved. */}
      <section className="border-t border-border-hairline py-6 md:py-8">
        <div className="rounded-2xl bg-card md:px-6">
          <div className="flex items-baseline justify-between border-b border-border-subtle px-5 py-3 md:px-0">
            <Skeleton className="h-4 w-48" />
            <Skeleton className="h-3 w-20 rounded-full" />
          </div>
          <div className="space-y-2 px-5 py-4 md:px-0">
            <Skeleton className="h-4 w-full max-w-md" />
            <Skeleton className="h-4 w-full max-w-sm" />
          </div>
        </div>
      </section>

      {/* DashboardTripsPipeline (Suas viagens + Pipeline) */}
      <section className="grid grid-cols-1 gap-8 border-t border-border-hairline py-8 md:grid-cols-[1.5fr_1fr] md:gap-12 md:py-10">
        <div>
          <div className="mb-4 flex items-baseline justify-between">
            <Skeleton className="h-6 w-40" />
            <Skeleton className="h-3 w-20" />
          </div>
          <div>
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="flex items-center justify-between border-t border-border-hairline py-4 first:border-t-0"
              >
                <div className="flex gap-3.5">
                  <Skeleton className="h-4 w-6" />
                  <div className="space-y-2">
                    <Skeleton className="h-4 w-44" />
                    <Skeleton className="h-3 w-56" />
                  </div>
                </div>
                <div className="space-y-2 text-right">
                  <Skeleton className="ml-auto h-4 w-24" />
                  <Skeleton className="ml-auto h-3 w-16" />
                </div>
              </div>
            ))}
          </div>
        </div>
        <div>
          <Skeleton className="mb-4 h-7 w-32" />
          <div className="flex flex-col gap-3.5">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i}>
                <div className="flex justify-between">
                  <Skeleton className="h-3 w-32" />
                  <Skeleton className="h-3 w-20" />
                </div>
                <Skeleton className="mt-1.5 h-1.5 w-full" />
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
