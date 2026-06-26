import { Skeleton } from "@/components/ui/skeleton"

export function CustomerDetailSkeleton() {
  return (
    <div
      className="space-y-6 pb-24 md:space-y-7 md:pb-0"
      aria-busy="true"
      aria-live="polite"
      data-testid="customer-detail-skeleton"
    >
      <div
        className="flex flex-wrap items-start justify-between gap-3 md:gap-4"
        data-testid="skeleton-header"
      >
        <div className="space-y-2">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-4 w-72" />
        </div>
        <div className="hidden items-center gap-2 md:flex">
          <Skeleton className="h-10 w-28 rounded-lg" />
          <Skeleton className="h-10 w-24 rounded-lg" />
          <Skeleton className="h-10 w-24 rounded-lg" />
        </div>
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5" data-testid="skeleton-grid">
        <div className="lg:col-span-2">
          <div className="rounded-2xl bg-card p-5">
            <div className="flex items-center gap-4">
              <Skeleton className="size-12 rounded-xl" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-3 w-48" />
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Skeleton className="h-11 w-24 rounded-md" />
              <Skeleton className="h-11 w-24 rounded-md" />
              <Skeleton className="h-11 w-28 rounded-md" />
            </div>
          </div>
        </div>
        <div className="space-y-6 lg:col-span-3" data-testid="skeleton-panels">
          {[0, 1, 2].map((i) => (
            <div key={i} className="rounded-2xl bg-card" data-testid="skeleton-panel">
              <div className="flex items-baseline justify-between border-b border-border-subtle px-5 py-3">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-3 w-12" />
              </div>
              <div className="space-y-3 p-5">
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-16 w-full" />
              </div>
            </div>
          ))}
        </div>
      </div>
      {/* Sticky WhatsApp bar. The real page renders this conditionally
          (waHref && phone). The skeleton cannot know whether the customer
          has a phone, so it renders unconditionally — the overwhelming
          majority of customers have one, and the rare disappearance on
          hydration is an acceptable trade-off vs. layout shift in the
          common case. */}
      <div
        className="fixed inset-x-0 bottom-16 z-10 border-t border-border bg-background/95 p-3 backdrop-blur md:hidden"
        data-testid="skeleton-mobile-sticky"
      >
        <Skeleton className="h-11 w-full rounded-md" />
      </div>
    </div>
  )
}
