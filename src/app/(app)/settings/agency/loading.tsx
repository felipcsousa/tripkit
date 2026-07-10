import { Skeleton } from "@/components/ui/skeleton"

export default function Loading() {
  // The authenticated `app/(app)/layout.tsx` already wraps every
  // route child in `mx-auto max-w-[1280px] px-4 pb-6 pt-14
  // md:px-8 md:py-8`, so this loading state MUST NOT add a second
  // `px-4 py-8 md:py-12 pb-24` page-padding wrapper around its
  // content. Page-level spacing is owned by the layout.
  // Structure mirrors the hairline editorial form (not Panel cards).
  return (
    <div className="space-y-6 md:space-y-8">
      <div className="space-y-2">
        <Skeleton className="h-12 w-72 md:w-96" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>

      <div className="grid gap-8 md:grid-cols-3 md:gap-10">
        <div className="md:col-span-2 space-y-0">
          <section className="py-8 md:py-10">
            <Skeleton className="mb-5 h-7 w-40" />
            <div className="space-y-6 max-w-2xl">
              <div className="space-y-2">
                <Skeleton className="h-4 w-12" />
                <Skeleton className="h-32 w-full sm:w-40 rounded-xl" />
              </div>
              <div className="space-y-2">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-11 w-40 rounded-lg" />
              </div>
            </div>
          </section>

          <section className="border-t border-border-hairline py-8 md:py-10">
            <Skeleton className="mb-5 h-7 w-48" />
            <div className="space-y-5 max-w-2xl">
              {[0, 1, 2].map((i) => (
                <div key={i} className="space-y-2">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-3 w-64 max-w-full" />
                  <Skeleton className="h-24 w-full rounded-lg" />
                  <Skeleton className="h-3 w-12 ml-auto" />
                </div>
              ))}
            </div>
          </section>

          <div className="mt-8 flex justify-end gap-3 pb-4 max-w-2xl">
            <Skeleton className="h-11 w-28 rounded-lg" />
            <Skeleton className="h-11 w-40 rounded-lg" />
          </div>
        </div>

        <div className="space-y-4">
          <Skeleton className="h-4 w-16" />
          <div className="flex flex-wrap gap-1">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-9 w-20 rounded-lg" />
            ))}
          </div>
          <Skeleton className="h-[560px] w-full max-w-[280px] rounded-xl" />
        </div>
      </div>
    </div>
  )
}
