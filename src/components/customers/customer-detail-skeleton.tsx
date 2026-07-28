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
          <Skeleton className="h-12 w-64 md:h-14" />
          {/* Soft next-action line (PageHeader description). Collect callouts
              render full-width below the header; this bar is a cheap stand-in. */}
          <Skeleton className="h-4 w-72" />
        </div>
        <div className="hidden items-center gap-2 md:flex">
          <Skeleton className="h-10 w-28 rounded-lg" />
        </div>
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5" data-testid="skeleton-grid">
        <div className="lg:col-span-2">
          <div
            data-testid="skeleton-identity"
            className="border-t border-border-hairline pt-6 md:pt-8"
          >
            <Skeleton className="h-4 w-32" />
            <div className="mt-4 flex items-center gap-4">
              <Skeleton className="size-12 rounded-xl" />
              {/* Contact-only: email + phone. PageHeader owns the name. */}
              <div className="flex-1 space-y-2">
                <Skeleton className="h-3 w-48" />
                <Skeleton className="h-3 w-32" />
              </div>
            </div>
            {/* Recebido + Ativo only (Inscrições metric removed). */}
            <div className="mt-5 grid grid-cols-1 gap-2 border-t border-border-subtle pt-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Skeleton className="h-3 w-16" />
                <Skeleton className="h-4 w-24" />
              </div>
              <div className="space-y-1.5">
                <Skeleton className="h-3 w-12" />
                <Skeleton className="h-4 w-20" />
              </div>
            </div>
          </div>
        </div>
        <div className="space-y-6 lg:col-span-3" data-testid="skeleton-panels">
          {/* Two panels: Viagens de interesse + Pagamentos. */}
          {[0, 1].map((i) => (
            <div
              key={i}
              className="border-t border-border-hairline pt-6 md:pt-8"
              data-testid="skeleton-panel"
            >
              <div className="flex items-baseline justify-between">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-3 w-12" />
              </div>
              <div className="mt-5 space-y-3">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-9 w-full" />
                <Skeleton className="h-9 w-full" />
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
