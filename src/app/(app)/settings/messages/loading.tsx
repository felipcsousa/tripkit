import { Skeleton } from "@/components/ui/skeleton"

export default function Loading() {
  // Mirrors the editorial list hierarchy (PageHeader + hairline sections),
  // not a cardwall. The authenticated layout already owns page padding.
  return (
    <div className="space-y-6 md:space-y-8">
      <div className="space-y-2">
        <Skeleton className="h-12 w-56 md:w-72" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>

      <section className="border-t border-border-hairline pt-6 md:pt-8">
        <Skeleton className="mb-4 h-4 w-28" />
        <div className="divide-y divide-border-hairline">
          {[0, 1].map((i) => (
            <div key={i} className="flex items-center justify-between py-4">
              <div className="space-y-1.5">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-3 w-28" />
              </div>
              <div className="flex gap-1">
                <Skeleton className="h-7 w-14" />
                <Skeleton className="h-7 w-16" />
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="border-t border-border-hairline pt-6 md:pt-8">
        <Skeleton className="mb-4 h-4 w-36" />
        <div className="divide-y divide-border-hairline">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex items-center justify-between py-4">
              <div className="space-y-1.5">
                <Skeleton className="h-4 w-44" />
                <Skeleton className="h-3 w-24" />
              </div>
              <Skeleton className="h-7 w-36" />
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
