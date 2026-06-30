import { Skeleton } from "@/components/ui/skeleton"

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

      {/* Trip list rows (desktop table + mobile cards share this skeleton shape) */}
      <div className="overflow-hidden rounded-xl border border-border bg-card">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="flex items-center gap-3 border-b border-border-subtle px-4 py-3 last:border-b-0 md:px-5"
          >
            <Skeleton className="size-10 rounded-lg" />
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-4 w-44" />
              <Skeleton className="h-3 w-32" />
            </div>
            <Skeleton className="hidden h-5 w-20 rounded-full sm:block" />
            <Skeleton className="hidden h-4 w-24 md:block" />
            <Skeleton className="size-4 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  )
}
